"""List or assign existing human accounts to household presentation profiles.

No users, passwords, native groups or native preferences are created/changed.
With no arguments this lists accounts. Assignment is a preview unless --apply.
"""
import argparse
from datetime import datetime, timezone
import json
import re
import sys
import unicodedata
import uuid

from deploy_experiences import ROOT, compile_manifest, merge, require_ok
from ha_client import HA


PLAN = ROOT / "access" / "profiles.json"
MANIFEST = ROOT / "household-experiences.json"
REMOTE = "/homeassistant/www/stark/household-experiences.json"
ID_PATTERN = re.compile(r"[a-f0-9]{32}")
KEY_PATTERN = re.compile(r"[a-z][a-z0-9_]*")


def encode(value):
    return json.dumps(value, ensure_ascii=False, indent=2) + "\n"


def inventory(ha):
    rows = require_ok(ha.ws("config/auth/list"), "Inventario de cuentas")
    if not isinstance(rows, list):
        raise RuntimeError("Home Assistant no devolvió un inventario válido.")
    return {u["id"]: u for u in rows if not u.get("system_generated")}


def native_kind(user):
    if user.get("is_owner"):
        return "propietario / administrador"
    groups = user.get("group_ids", [])
    if "system-admin" in groups:
        return "administrador"
    if "system-users" in groups:
        return "usuario normal"
    return "otro grupo nativo"


def validate_assignment(user, profile, configuration):
    groups = user.get("group_ids", [])
    admin = user.get("is_owner", False) or "system-admin" in groups
    expected_admin = profile["native_access"] == "administrator"
    if admin != expected_admin or (not expected_admin and "system-users" not in groups):
        raise ValueError("El perfil no coincide con los permisos nativos. No se cambiarán permisos ni el propietario.")
    if configuration.get("experience") == "admin" and not admin:
        raise ValueError("Un usuario normal no puede recibir la experiencia administrativa.")
    if configuration.get("experience") not in ("tablet", "mobile", "admin"):
        raise ValueError("La experiencia efectiva del perfil no es válida.")
    visible = configuration.get("sidebar_visible") or []
    hidden = configuration.get("sidebar_hidden") or []
    order = configuration.get("sidebar_order") or []
    if set(visible) & set(hidden) or len(order) != len(set(order)) or set(order) != set(visible):
        raise ValueError("El perfil tiene listas de navegación incompatibles.")


def account_key(user, used):
    text = unicodedata.normalize("NFKD", user.get("username") or user.get("name") or "usuario")
    stem = re.sub(r"[^a-z0-9_]+", "_", text.encode("ascii", "ignore").decode().lower()).strip("_") or "usuario"
    if not stem[0].isalpha():
        stem = "usuario_" + stem
    key, index = stem, 2
    while key in used:
        key, index = stem + "_" + str(index), index + 1
    return key


def update_plan(plan, user, profile_key, requested_key=None):
    candidate = json.loads(json.dumps(plan))
    by_id = [entry for entry in candidate["users"] if entry.get("existing_user_id") == user["id"]]
    by_key = [entry for entry in candidate["users"] if entry["account_key"] == requested_key] if requested_key else []
    if len(by_id) > 1 or len(by_key) > 1:
        raise ValueError("Hay asignaciones duplicadas en el plan.")
    if by_id and requested_key and by_id[0]["account_key"] != requested_key:
        raise ValueError("Ese ID ya tiene otra clave. Usa la clave existente o no indiques --account-key.")
    if by_key and by_key[0].get("existing_user_id") not in (None, user["id"]):
        raise ValueError("La clave ya pertenece a otra cuenta; no se reasignará por nombre.")
    entry = (by_id or by_key or [None])[0]
    if entry is None:
        entry = {"account_key": requested_key or account_key(user, {u["account_key"] for u in candidate["users"]}), "overrides": {}}
        candidate["users"].append(entry)
    was_pending = entry.get("assignment_status") == "pending_creation"
    entry.update(display_name=user.get("name") or user.get("username") or entry["account_key"], profile=profile_key,
                 existing_user_id=user["id"], assignment_status="confirmed")
    entry.pop("desired_username", None)
    if was_pending or "notes" not in entry:
        entry["notes"] = "Asignación explícita por ID verificado. Los permisos nativos y el propietario se conservan."
    configuration = merge(candidate["profiles"][profile_key]["configuration"], entry.get("overrides", {}))
    validate_assignment(user, candidate["profiles"][profile_key], configuration)
    return candidate, entry, configuration


def read_remote(ha):
    result = ha.read_file(REMOTE)
    if isinstance(result, str):
        try:
            result = json.loads(result)
        except ValueError:
            raise RuntimeError("El manifiesto remoto no existe o no es JSON. Despliega primero las experiencias.") from None
    if not isinstance(result, dict) or "accounts" not in result or "experiences" not in result:
        raise RuntimeError("El manifiesto remoto no tiene el formato esperado.")
    return result


def save_remote(ha, value):
    require_ok(ha.editor("POST", "/api/save", {"filename": REMOTE, "text": encode(value)}, form=True), "Guardado del manifiesto")
    if read_remote(ha) != value:
        raise RuntimeError("La lectura posterior del manifiesto no coincide.")


def atomic_write(path, text):
    temporary = path.with_name(path.name + "." + uuid.uuid4().hex + ".tmp")
    try:
        temporary.write_text(text, encoding="utf-8")
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true", help="Listar cuentas humanas; opción predeterminada")
    parser.add_argument("--user-id", help="ID real de la cuenta existente")
    parser.add_argument("--profile", choices=["wall_tablet", "resident_mobile", "admin_desktop", "admin_mobile"])
    parser.add_argument("--account-key", help="Clave explícita; hogar completa el alta pendiente sin buscar por nombre")
    parser.add_argument("--apply", action="store_true", help="Guardar plan y manifiesto; nunca modificar usuarios nativos")
    args = parser.parse_args()
    listing = args.list or not any((args.user_id, args.profile, args.account_key, args.apply))
    if listing and any((args.user_id, args.profile, args.account_key, args.apply)):
        parser.error("--list no se combina con una asignación.")
    if not listing and (not args.user_id or not args.profile):
        parser.error("La asignación requiere --user-id y --profile.")
    if args.user_id and not ID_PATTERN.fullmatch(args.user_id):
        parser.error("--user-id debe ser un ID de 32 caracteres hexadecimales en minúsculas.")
    if args.account_key and not KEY_PATTERN.fullmatch(args.account_key):
        parser.error("--account-key debe comenzar por letra y usar letras minúsculas, números o guion bajo.")
    original_plan = PLAN.read_text(encoding="utf-8")
    plan = json.loads(original_plan)
    with HA() as ha:
        users = inventory(ha)
        if listing:
            assigned = {u["existing_user_id"]: u["profile"] for u in plan["users"] if u.get("existing_user_id")}
            print(encode([{"id": u["id"], "nombre": u.get("name"), "username": u.get("username"),
                           "tipo": native_kind(u), "perfil": assigned.get(u["id"])} for u in users.values()]), end="")
            return
        if args.user_id not in users:
            raise ValueError("El ID no corresponde a una cuenta humana existente.")
        user = users[args.user_id]
        if user.get("is_active") is False:
            raise ValueError("La cuenta está desactivada; no se activará mediante este comando.")
        candidate, entry, configuration = update_plan(plan, user, args.profile, args.account_key)
        manifest = compile_manifest(candidate)
        for identity, assignment in manifest["accounts"].items():
            if identity not in users:
                raise ValueError("El plan referencia otra cuenta inexistente o del sistema.")
            validate_assignment(users[identity], candidate["profiles"][assignment["profile"]], assignment["configuration"])
        preview = {"applied": False, "user_id": user["id"], "nombre": user.get("name"), "username": user.get("username"),
                   "account_key": entry["account_key"], "profile": args.profile, "experience": configuration["experience"],
                   "default_dashboard": configuration["default_dashboard"], "native_type": native_kind(user), "native_permissions_modified": False}
        if not args.apply:
            print(encode(preview), end="")
            return
        previous_remote = read_remote(ha)
        if previous_remote != compile_manifest(plan):
            raise RuntimeError("El manifiesto remoto difiere del plan local. Revisa y sincroniza las experiencias antes de asignar.")
        previous_manifest = MANIFEST.read_text(encoding="utf-8") if MANIFEST.exists() else None
        new_plan, new_manifest = encode(candidate), encode(manifest)
        if candidate == plan and previous_remote == manifest and previous_manifest == new_manifest:
            print(encode({**preview, "unchanged": True}), end="")
            return
        snapshot = ROOT / ".backups" / ("household-profile-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:8])
        snapshot.mkdir(parents=True)
        (snapshot / "profiles.json").write_text(original_plan, encoding="utf-8")
        (snapshot / "remote-household-experiences.json").write_text(encode(previous_remote), encoding="utf-8")
        if previous_manifest is not None:
            (snapshot / "household-experiences.json").write_text(previous_manifest, encoding="utf-8")
        if PLAN.read_text(encoding="utf-8") != original_plan or (MANIFEST.read_text(encoding="utf-8") if MANIFEST.exists() else None) != previous_manifest:
            raise RuntimeError("Los archivos locales cambiaron durante la revisión; no se ha aplicado nada.")
        if read_remote(ha) != previous_remote:
            raise RuntimeError("El manifiesto remoto cambió durante la revisión; no se ha aplicado nada.")
        try:
            save_remote(ha, manifest)
            atomic_write(PLAN, new_plan)
            atomic_write(MANIFEST, new_manifest)
        except Exception:
            failed = []
            for path, old in ((PLAN, original_plan), (MANIFEST, previous_manifest)):
                try:
                    atomic_write(path, old) if old is not None else path.unlink(missing_ok=True)
                except Exception:
                    failed.append(path.name)
            try:
                save_remote(ha, previous_remote)
            except Exception:
                failed.append("manifiesto remoto")
            if failed:
                raise RuntimeError("Falló la operación y falta restaurar " + ", ".join(failed) + ". Copia anterior en " + str(snapshot)) from None
            raise RuntimeError("Falló la operación; se han restaurado el plan y el manifiesto anteriores.") from None
        print(encode({**preview, "applied": True, "backup_directory": str(snapshot), "reload": "Recarga el navegador de la cuenta para cargar su perfil."}), end="")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        main()
    except Exception as error:
        print(encode({"error": str(error), "native_permissions_modified": False}), file=sys.stderr, end="")
        raise SystemExit(1) from None
