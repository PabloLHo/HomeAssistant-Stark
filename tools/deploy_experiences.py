"""Prepare or deploy household presentation without creating/changing HA users."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re

from ha_client import HA, http

ROOT = Path(__file__).resolve().parents[1]
FLOORPLAN_RESOURCE = "/local/stark/floorplan-viewer-2.12.4.js"
FLOORPLAN_MODEL = "/local/stark/plano-ejemplo.glb"
FLOORPLAN_THREE = "/local/stark/floorplan-three-2.12.4.min.js"

DASHBOARDS = [
    ("hogar-tablet", "tablet", "Hogar · Tablet", [
        ("inicio", "Hogar", "tablet-dashboard"),
        ("clima", "Clima", "thermometer"),
        ("energia", "Energía", "lightning-bolt-outline"),
        ("rutinas", "Rutinas", "gesture-tap-button"),
    ]),
    ("hogar-movil", "mobile", "Hogar · Móvil", [
        ("inicio", "Casa", "home-outline"),
        ("plano", "Plano 3D", "cube-outline"),
        ("clima", "Clima", "thermometer"),
        ("energia", "Energía", "lightning-bolt-outline"),
        ("diario", "Diario", "clipboard-text-outline"),
        ("rutinas", "Rutinas", "gesture-tap-button"),
    ]),
    ("hogar-admin", "admin", "Administración", [
        ("inicio", "Resumen", "server-network"),
        ("automatizaciones", "Automatizaciones", "robot-outline"),
        ("dispositivos", "Dispositivos", "devices"),
        ("voz-panel", "Voz y panel", "waveform"),
        ("mantenimiento", "Mantenimiento", "shield-check-outline"),
    ]),
]


def household_dashboard(path, experience, title, sections, floorplan=False):
    views = []
    for section, label, icon in sections:
        card = {"type": "custom:household-panel", "experience": experience, "screen": section}
        if floorplan and ((experience == "tablet" and section == "inicio") or (experience == "mobile" and section == "plano")):
            card.update(
                floorplan_model=FLOORPLAN_MODEL,
                floorplan_three_bundle=FLOORPLAN_THREE,
            )
        view = {
            "title": label, "path": section, "icon": "mdi:" + icon, "type": "panel", "theme": "Stark",
            "cards": [card],
        }
        if section != "inicio":
            view.update(subview=True, back_path=f"/{path}/inicio")
        views.append(view)
    return {"title": title, "views": views}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def merge(base, override):
    result = dict(base)
    for key, value in override.items():
        if value is None:
            continue
        result[key] = merge(result.get(key, {}), value) if isinstance(value, dict) else value
    return result


def compile_manifest(plan):
    result = {"schema_version": 1, "accounts": {}, "experiences": {}, "pending_accounts": [], "native_permissions_modified": False}
    for key in ("wall_tablet", "resident_mobile", "admin_desktop"):
        configuration = plan["profiles"][key]["configuration"]
        result["experiences"][configuration["experience"]] = configuration
    seen = set()
    for user in plan["users"]:
        configuration = merge(plan["profiles"][user["profile"]]["configuration"], user["overrides"])
        identity = user["existing_user_id"]
        if identity is None:
            result["pending_accounts"].append({"account_key": user["account_key"], "profile": user["profile"], "experience": configuration["experience"]})
            continue
        if identity in seen or not re.fullmatch(r"[a-f0-9]{32}", identity):
            raise ValueError("Invalid or duplicate account ID")
        seen.add(identity)
        result["accounts"][identity] = {"profile": user["profile"], "experience": configuration["experience"], "configuration": configuration}
    return result


def require_ok(response, description):
    if isinstance(response, dict) and (response.get("http_error") or response.get("ws_error") or response.get("error")):
        raise RuntimeError(description + " failed")
    return response


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Apply reviewed configuration; otherwise only compare")
    args = parser.parse_args()
    plan = read_json(ROOT / "access/profiles.json")
    manifest = compile_manifest(plan)
    manifest_source = json.dumps(manifest, ensure_ascii=False, indent=2) + "\n"
    (ROOT / "household-experiences.json").write_text(manifest_source, encoding="utf-8")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    backup = ROOT / ".backups" / ("household-roles-" + stamp)
    receipt = {"captured_at": datetime.now(timezone.utc).isoformat(), "applied": args.apply, "changes": [], "native_users_modified": False, "pending_accounts": manifest["pending_accounts"]}
    native_changes = []
    file_changes = []
    dashboard_changes = []
    with HA() as ha:
        users = {user["id"]: user for user in ha.ws("config/auth/list")}
        for identity, assignment in manifest["accounts"].items():
            if identity not in users or users[identity]["system_generated"]:
                raise RuntimeError("Assigned account does not exist or is a system account")
            expected = plan["profiles"][assignment["profile"]]["native_access"]
            admin = "system-admin" in users[identity]["group_ids"]
            if admin != (expected == "administrator") or (expected == "user" and "system-users" not in users[identity]["group_ids"]):
                raise RuntimeError("Native account type differs from the reviewed profile; no permissions will be changed")
        before_dashboards = ha.ws("lovelace/dashboards/list")
        by_path = {entry["url_path"]: entry for entry in before_dashboards}
        before_resources = ha.ws("lovelace/resources")
        floorplan = any(item["url"].split("?")[0] == FLOORPLAN_RESOURCE and item.get("type") == "module" for item in before_resources)
        original_core = ha.read_file("/homeassistant/configuration.yaml")
        shell_source = (ROOT / "household-shell.mjs").read_text(encoding="utf-8")
        shell_hash = hashlib.sha256(shell_source.encode()).hexdigest()[:12]
        shell_url = "/local/stark/household-shell.mjs?v=" + shell_hash
        new_core = re.sub(r"(?m)^browser_mod:\s*\r?\n?", "", original_core)
        if "/local/stark/household-shell.mjs" in new_core:
            new_core = re.sub(r"/local/stark/household-shell\.mjs(?:\?v=[^\s]+)?", shell_url, new_core)
        elif "  extra_module_url:" in new_core:
            raise RuntimeError("Review the existing extra_module_url list before adding this module")
        elif new_core.count("frontend:\n") == 1:
            new_core = new_core.replace("frontend:\n", "frontend:\n  extra_module_url:\n    - " + shell_url + "\n", 1)
        else:
            raise RuntimeError("Unexpected frontend configuration structure")
        sources = {
            "/homeassistant/configuration.yaml": new_core,
            "/homeassistant/packages/stark.json": json.dumps(read_json(ROOT / "config/package_stark.json"), ensure_ascii=False, indent=2),
            "/homeassistant/www/stark/household-panel.js": (ROOT / "household-panel.js").read_text(encoding="utf-8"),
            "/homeassistant/www/stark/household-shell.mjs": shell_source,
            "/homeassistant/www/stark/household-experiences.json": manifest_source,
            "/homeassistant/www/ias-orb.html": (ROOT / "ias-orb.html").read_text(encoding="utf-8"),
        }
        for remote, after in sources.items():
            before = ha.read_file(remote)
            if isinstance(before, (dict, list)) and remote.endswith('.json'):
                if before == json.loads(after):
                    continue
                before = json.dumps(before, ensure_ascii=False, indent=2)
            if not isinstance(before, str):
                raise RuntimeError("Cannot read expected deployment target")
            if before != after:
                file_changes.append((remote, before, after))
        native_targets = [
            ("script", ["stark_reconciliar_tablet", "stark_mostrar_hud", "stark_activar_voz", "stark_cambiar_asistente", "stark_recuperar_vaca"]),
            ("automation", ["1794825963003", "1794837375366", "1794838145460", "stark_health_guardian", "stark_resolved_alerts", "stark_rutinas_por_voz"]),
        ]
        for kind, keys in native_targets:
            for key in keys:
                path = f"/api/config/{kind}/config/{key}"
                before = ha.get(path)
                after = read_json(ROOT / "config" / f"{kind}_{key}.json")
                if before != after:
                    native_changes.append((kind, key, path, before, after))
        for path, experience, title, sections in DASHBOARDS:
            configuration = household_dashboard(path, experience, title, sections, floorplan)
            entry = by_path.get(path)
            before = ha.ws("lovelace/config", url_path=path) if entry else None
            metadata = {"url_path": path, "title": title, "icon": "mdi:" + sections[0][2], "require_admin": experience == "admin", "show_in_sidebar": True, "mode": "storage"}
            dashboard_changes.append((path, entry, before, configuration, metadata))
        receipt["changes"] = [remote for remote, _, _ in file_changes] + [kind + "." + key for kind, key, *_ in native_changes]
        receipt["dashboard_paths"] = [path for path, *_ in dashboard_changes]
        receipt["restart_required"] = original_core != new_core
        if not args.apply:
            print(json.dumps(receipt, ensure_ascii=False, indent=2))
            return
        backup.mkdir(parents=True)
        (backup / "dashboards-metadata.json").write_text(json.dumps(before_dashboards, ensure_ascii=False, indent=2), encoding="utf-8")
        (backup / "resources.json").write_text(json.dumps(before_resources, ensure_ascii=False, indent=2), encoding="utf-8")
        for path, _, before, _, _ in dashboard_changes:
            (backup / (path + ".json")).write_text(json.dumps(before, ensure_ascii=False, indent=2), encoding="utf-8")
        for remote, before, after in file_changes:
            name = remote.removeprefix("/homeassistant/").replace("/", "__")
            (backup / name).write_text(before, encoding="utf-8")
            require_ok(ha.editor("POST", "/api/save", {"filename": remote, "text": after}, form=True), "File save")
            readback = ha.read_file(remote)
            matches = readback == (json.loads(after) if remote.endswith('.json') else after)
            if not matches:
                raise RuntimeError("Saved file differs from source")
        for kind, key, path, before, after in native_changes:
            (backup / f"{kind}_{key}.json").write_text(json.dumps(before, ensure_ascii=False, indent=2), encoding="utf-8")
            require_ok(http("POST", path, after, ha.token), "Native configuration save")
            if ha.get(path) != after:
                raise RuntimeError("Native configuration readback differs")
        panel_hash = hashlib.sha256((ROOT / "household-panel.js").read_bytes()).hexdigest()[:12]
        panel_url = "/local/stark/household-panel.js?v=" + panel_hash
        resource = next((item for item in before_resources if item["url"].split("?")[0] == "/local/stark/household-panel.js"), None)
        if not resource:
            require_ok(ha.ws("lovelace/resources/create", res_type="module", url=panel_url), "Resource creation")
        elif resource["url"] != panel_url:
            require_ok(ha.ws("lovelace/resources/update", resource_id=resource["id"], res_type="module", url=panel_url), "Resource update")
        for path, entry, before, after, metadata in dashboard_changes:
            if not entry:
                entry = require_ok(ha.ws("lovelace/dashboards/create", **{**metadata, "show_in_sidebar": False}), "Dashboard creation")
            elif any(entry.get(key) != value for key, value in metadata.items() if key != "url_path"):
                updates = {key: value for key, value in metadata.items() if key not in {"url_path", "mode"}}
                require_ok(ha.ws("lovelace/dashboards/update", dashboard_id=entry["id"], **updates), "Dashboard metadata")
            if before != after:
                require_ok(ha.ws("lovelace/config/save", url_path=path, config=after), "Dashboard save")
            if ha.ws("lovelace/config", url_path=path) != after:
                raise RuntimeError("Dashboard readback differs")
            if entry.get("show_in_sidebar") != metadata["show_in_sidebar"]:
                require_ok(ha.ws("lovelace/dashboards/update", dashboard_id=entry["id"], show_in_sidebar=metadata["show_in_sidebar"]), "Dashboard visibility")
        receipt["config_check"] = http("POST", "/api/config/core/check_config", {}, ha.token)
        if receipt["config_check"].get("result") != "valid":
            raise RuntimeError("Native configuration check failed; do not restart")
        receipt["backup_directory"] = str(backup)
        receipt["panel_resource"] = panel_url
        receipt["shell_module"] = shell_url
        receipt["users_before"] = [{key: value for key, value in user.items() if key in {"id", "name", "is_owner", "group_ids", "local_only"}} for user in users.values()]
        users_after = {user["id"]: user for user in ha.ws("config/auth/list")}
        if users_after != users:
            raise RuntimeError("Account inventory changed during deployment")
        (ROOT / "artifacts/role-deployment.json").write_text(json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(receipt, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
