"""Copy the newest HA backup to this PC and verify its SHA-256 before retention."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import shlex
import shutil
import sys
import tarfile
import urllib.parse
import urllib.request
from ha_client import HA, BASE, http

DEFAULT_DESTINATION = Path(__file__).resolve().parents[1] / ".backups" / "homeassistant"


def write_json(path, data):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def digest_file(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def resolve_origin(ha, backup):
    """Supervisor IDs and the filenames of automatic backups are different."""
    listing = ha.editor("GET", "/api/listdir?path=/backup").get("content", [])
    files = [item for item in listing if item.get("type") == "file" and item["name"].endswith(".tar") and not any(char in item["name"] for char in ("/", "\\", "\0"))]
    direct = backup["slug"] + ".tar"
    if any(item["name"] == direct for item in files):
        return "/backup/" + direct
    candidates = [item for item in files if not backup.get("size_bytes") or item.get("size") == backup["size_bytes"]]
    expected_date = datetime.fromisoformat(backup["date"]).timestamp()
    for item in candidates:
        origin = "/backup/" + item["name"]
        for member in ("./backup.json", "backup.json"):
            response = ha.editor("POST", "/api/exec_command", {"command": "tar -xOf " + shlex.quote(origin) + " " + member, "timeout": "120"}, form=True)
            if response.get("returncode") != 0:
                continue
            metadata = json.loads(response["stdout"])
            if metadata.get("name") == backup["name"] and abs(datetime.fromisoformat(metadata["date"]).timestamp() - expected_date) < 2:
                return origin
    raise RuntimeError("No se ha identificado el archivo de la copia seleccionada")


def sync(destination, retain):
    destination = destination.resolve()
    destination.mkdir(parents=True, exist_ok=True)
    with HA() as ha:
        backups = ha.ws("supervisor/api", endpoint="/backups", method="get").get("backups", [])
        if not backups:
            raise RuntimeError("No hay copias disponibles en Home Assistant")
        backup = max(backups, key=lambda item: item["date"])
        slug = backup["slug"]
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", slug):
            raise RuntimeError("Identificador de copia no válido")
        filename = "stark-backup-" + slug + ".tar"
        target = destination / filename
        partial = destination / (filename + ".part")
        expected_size = backup.get("size_bytes", 0)
        if not target.exists() and shutil.disk_usage(destination).free < expected_size + 1024**3:
            raise RuntimeError("No hay espacio suficiente para una copia verificada")
        origin = resolve_origin(ha, backup)
        # Only hash the archive identified by its ID or matching name/date metadata.
        remote = ha.editor("POST", "/api/exec_command", {"command": "sha256sum " + shlex.quote(origin), "timeout": "120"}, form=True)
        if remote.get("returncode") != 0:
            raise RuntimeError("No se pudo calcular la suma de la copia de origen")
        checksum = remote.get("stdout", "").split()[0]
        if not re.fullmatch(r"[a-f0-9]{64}", checksum):
            raise RuntimeError("Suma de comprobación de origen no válida")
        if not target.exists() or digest_file(target) != checksum:
            # Native binary download endpoint; credentials stay in memory and headers.
            ingress, session = ha._ingress
            url = BASE + ingress + "/api/download?" + urllib.parse.urlencode({"filename": origin})
            request = urllib.request.Request(url, headers={"Authorization": "Bearer " + ha.token, "Cookie": "ingress_session=" + session})
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
            digest = hashlib.sha256()
            count = 0
            try:
                with opener.open(request, timeout=180) as response, partial.open("wb") as output:
                    if "attachment" not in response.headers.get("Content-Disposition", ""):
                        raise RuntimeError("El servidor no ha devuelto un archivo de copia")
                    while chunk := response.read(1024 * 1024):
                        output.write(chunk)
                        digest.update(chunk)
                        count += len(chunk)
                if digest.hexdigest() != checksum or expected_size and count != expected_size:
                    raise RuntimeError("La copia descargada no coincide con el origen")
                with tarfile.open(partial, "r:") as archive:
                    if not any(name in ("backup.json", "./backup.json") for name in archive.getnames()):
                        raise RuntimeError("El archivo no contiene los metadatos de una copia de HA")
                partial.replace(target)
            finally:
                if partial.exists():
                    partial.unlink()
        verified_at = datetime.now(timezone.utc).isoformat()
        manifest_path = destination / "verified.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"backups": {}}
        manifest["backups"][slug] = {"name": backup["name"], "date": backup["date"], "file": filename, "sha256": checksum, "size": target.stat().st_size, "verified_at": verified_at}
        manifest["last_success"] = verified_at
        # Retention applies only to this task's validated filenames inside its chosen directory.
        ordered = sorted(manifest["backups"].items(), key=lambda pair: pair[1]["date"], reverse=True)
        for old_slug, old in ordered[retain:]:
            if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", old_slug):
                continue
            old_path = destination / ("stark-backup-" + old_slug + ".tar")
            if old_path.resolve().parent == destination and old_path.exists():
                old_path.unlink()
            manifest["backups"].pop(old_slug, None)
        write_json(manifest_path, manifest)
        http("POST", "/api/services/input_datetime/set_datetime", {"entity_id": "input_datetime.stark_ultima_copia_externa", "timestamp": datetime.now(timezone.utc).timestamp()}, ha.token)
        http("POST", "/api/services/input_text/set_value", {"entity_id": "input_text.stark_estado_copia_externa", "value": "Copiada y verificada (SHA-256)"}, ha.token)
        http("POST", "/api/services/persistent_notification/dismiss", {"notification_id": "stark_external_backup_stale"}, ha.token)
        result = {"success": True, "slug": slug, "path": str(target), "size": target.stat().st_size, "sha256_verified": True, "verified_at": verified_at}
        write_json(destination / "last_run.json", result)
        return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--destination", type=Path, default=DEFAULT_DESTINATION)
    parser.add_argument("--retain", type=int, default=7)
    args = parser.parse_args()
    try:
        result = sync(args.destination, max(1, args.retain))
        print(json.dumps(result, ensure_ascii=True))
    except Exception as error:
        # Avoid URLs, cookies, keys and credentials in scheduler logs.
        result = {"success": False, "error_type": type(error).__name__, "time": datetime.now(timezone.utc).isoformat()}
        if isinstance(error, RuntimeError):
            result["reason"] = str(error)
        args.destination.mkdir(parents=True, exist_ok=True)
        write_json(args.destination / "last_run.json", result)
        try:
            with HA() as ha:
                http("POST", "/api/services/input_text/set_value", {"entity_id": "input_text.stark_estado_copia_externa", "value": "No se ha completado; revisar tarea del PC"}, ha.token)
        except Exception:
            pass
        print(json.dumps(result))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
