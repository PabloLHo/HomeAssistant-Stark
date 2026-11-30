"""Sync trained Piper TTS voices (.onnx + .onnx.json) and openWakeWord models to Home Assistant.

Usage:
    python tools/deploy_voices.py                 # Dry-run diff against /share/piper & /share/openwakeword
    python tools/deploy_voices.py --apply         # Upload new/changed models and restart affected add-ons
    python tools/deploy_voices.py --apply --force # Force re-upload even when file sizes match
    python tools/deploy_voices.py --apply --set-pipeline "Friday (ES)=es_ES-friday-medium"
"""
import argparse
import hashlib
import json
import os
import pathlib
import sys
import urllib.request

from ha_client import BASE, HA

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = REPO_ROOT.parent / "VoicesCreator" / "Ficheros para voces"
PIPER_DIR = "/share/piper"
WAKEWORD_DIR = "/share/openwakeword"


def discover_assets(source_dir: pathlib.Path):
    """Classify local voice files into Piper TTS pairs and openWakeWord models."""
    if not source_dir.exists():
        raise FileNotFoundError(f"Source directory not found: {source_dir}")

    piper_files = []
    wakeword_files = []
    warnings = []

    files = sorted(p for p in source_dir.iterdir() if p.is_file())
    names = {p.name for p in files}

    for path in files:
        if path.suffix == ".onnx":
            cfg_name = path.name + ".json"
            if cfg_name in names:
                cfg_path = source_dir / cfg_name
                try:
                    meta = json.loads(cfg_path.read_text(encoding="utf-8"))
                except Exception as exc:
                    warnings.append(f"Skipping {path.name}: invalid JSON sidecar ({exc})")
                    continue
                if not isinstance(meta, dict) or "audio" not in meta:
                    warnings.append(f"Skipping {path.name}: sidecar missing Piper 'audio' metadata")
                    continue
                piper_files.extend([path, cfg_path])
            else:
                wakeword_files.append(path)
        elif path.suffix == ".tflite":
            wakeword_files.append(path)
        elif path.name.endswith(".onnx.json"):
            onnx_name = path.name[:-5]
            if onnx_name not in names:
                warnings.append(f"Orphan Piper JSON without matching .onnx: {path.name}")

    return piper_files, wakeword_files, warnings


def remote_index(ha: HA, remote_dir: str) -> dict[str, int]:
    listing = ha.editor("GET", f"/api/listdir?path={remote_dir}") or {}
    return {
        item["name"]: int(item.get("size") or 0)
        for item in listing.get("content", [])
        if item.get("type") == "file"
    }


def upload_large(ha: HA, remote_dir: str, filename: str, payload: bytes, overwrite: bool) -> dict:
    if overwrite:
        ha.editor("POST", "/api/delete", {"path": f"{remote_dir}/{filename}"})
    entry, session = ha._editor_credentials()
    boundary = os.urandom(16).hex()
    body = (
        f'--{boundary}\r\nContent-Disposition: form-data; name="path"\r\n\r\n{remote_dir}\r\n'
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        "Content-Type: application/octet-stream\r\n\r\n"
    ).encode() + payload + f"\r\n--{boundary}--\r\n".encode()
    request = urllib.request.Request(
        BASE + entry + "/api/upload",
        body,
        headers={
            "Authorization": "Bearer " + ha.token,
            "Cookie": "ingress_session=" + session,
            "Content-Type": "multipart/form-data; boundary=" + boundary,
        },
    )
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request, timeout=180) as resp:
        return json.load(resp)


def update_pipelines(ha: HA, assignments: list[str], apply: bool) -> list[dict]:
    if not assignments:
        return []
    listed = ha.ws("assist_pipeline/pipeline/list")
    by_name = {p["name"]: p for p in listed.get("pipelines", [])}
    changes = []
    for item in assignments:
        if "=" not in item:
            raise ValueError(f"Expected 'Pipeline Name=voice_id', got: {item}")
        pipe_name, voice_id = [part.strip() for part in item.split("=", 1)]
        pipe = by_name.get(pipe_name)
        if not pipe:
            raise ValueError(f"Pipeline not found in Home Assistant: {pipe_name}")
        plan = {
            "pipeline": pipe_name,
            "id": pipe["id"],
            "from": {"tts_engine": pipe.get("tts_engine"), "tts_voice": pipe.get("tts_voice")},
            "to": {"tts_engine": "tts.piper", "tts_language": "es_ES", "tts_voice": voice_id},
        }
        if apply:
            payload = {
                "pipeline_id": pipe["id"],
                "conversation_engine": pipe["conversation_engine"],
                "conversation_language": pipe["conversation_language"],
                "language": pipe["language"],
                "name": pipe["name"],
                "stt_engine": pipe["stt_engine"],
                "stt_language": pipe["stt_language"],
                "tts_engine": "tts.piper",
                "tts_language": "es_ES",
                "tts_voice": voice_id,
                "wake_word_entity": pipe.get("wake_word_entity"),
                "wake_word_id": pipe.get("wake_word_id"),
                "prefer_local_intents": pipe.get("prefer_local_intents", True),
            }
            ha.ws("assist_pipeline/pipeline/update", **payload)
        changes.append(plan)
    return changes


def main():
    parser = argparse.ArgumentParser(description="Deploy Piper & openWakeWord models to Home Assistant.")
    parser.add_argument("--source", type=pathlib.Path, default=DEFAULT_SOURCE, help="Local folder with .onnx/.tflite models")
    parser.add_argument("--apply", action="store_true", help="Upload changed files and restart affected add-ons")
    parser.add_argument("--force", action="store_true", help="Re-upload files even if remote size matches")
    parser.add_argument("--set-pipeline", action="append", default=[], help="Assign Piper voice to a pipeline: 'Name=voice_stem'")
    args = parser.parse_args()

    piper_files, wakeword_files, warnings = discover_assets(args.source)
    summary = {
        "source": str(args.source),
        "applied": bool(args.apply),
        "warnings": warnings,
        "piper": [],
        "openwakeword": [],
        "restarted_addons": [],
        "pipeline_updates": [],
    }

    with HA() as ha:
        remote_piper = remote_index(ha, PIPER_DIR)
        remote_oww = remote_index(ha, WAKEWORD_DIR)

        piper_changed = False
        for path in piper_files:
            local_size = path.stat().st_size
            exists = path.name in remote_piper
            same_size = exists and remote_piper[path.name] == local_size
            needs_upload = args.force or not same_size
            entry = {
                "file": path.name,
                "size_mb": round(local_size / 1048576, 2),
                "action": "upload" if needs_upload else "up_to_date",
            }
            if needs_upload and args.apply:
                payload = path.read_bytes()
                entry["sha256"] = hashlib.sha256(payload).hexdigest()[:12]
                res = upload_large(ha, PIPER_DIR, path.name, payload, overwrite=exists)
                if not res or res.get("error"):
                    raise RuntimeError(f"Failed uploading {path.name}: {res}")
                piper_changed = True
            summary["piper"].append(entry)

        oww_changed = False
        for path in wakeword_files:
            local_size = path.stat().st_size
            exists = path.name in remote_oww
            same_size = exists and remote_oww[path.name] == local_size
            needs_upload = args.force or not same_size
            entry = {
                "file": path.name,
                "size_mb": round(local_size / 1048576, 2),
                "action": "upload" if needs_upload else "up_to_date",
            }
            if needs_upload and args.apply:
                payload = path.read_bytes()
                entry["sha256"] = hashlib.sha256(payload).hexdigest()[:12]
                res = upload_large(ha, WAKEWORD_DIR, path.name, payload, overwrite=exists)
                if not res or res.get("error"):
                    raise RuntimeError(f"Failed uploading {path.name}: {res}")
                oww_changed = True
            summary["openwakeword"].append(entry)

        if args.apply and piper_changed:
            ha.ws("supervisor/api", endpoint="/addons/core_piper/restart", method="post")
            summary["restarted_addons"].append("core_piper")
        if args.apply and oww_changed:
            ha.ws("supervisor/api", endpoint="/addons/core_openwakeword/restart", method="post")
            summary["restarted_addons"].append("core_openwakeword")

        summary["pipeline_updates"] = update_pipelines(ha, args.set_pipeline, args.apply)

    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
