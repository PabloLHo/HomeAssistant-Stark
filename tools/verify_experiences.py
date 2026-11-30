"""Verify live presentation without triggering home modes, audio or device actions."""
import json
from pathlib import Path
import subprocess

from ha_client import HA

ROOT = Path(__file__).resolve().parents[1]
COMMON = """function find(tag){const roots=[document];for(let i=0;i<roots.length;i++){const found=roots[i].querySelector(tag);if(found)return found;for(const e of roots[i].querySelectorAll('*'))if(e.shadowRoot)roots.push(e.shadowRoot);}return null;}const panel=find('household-panel');"""


def checks():
    views = [
        dict(name="tablet-landscape", route="/hogar-tablet/inicio", width=1280, height=800, mobile=False),
        dict(name="tablet-portrait", route="/hogar-tablet/inicio", width=800, height=1280, mobile=False),
        dict(name="tablet-clima", route="/hogar-tablet/clima", width=1280, height=800, mobile=False),
        dict(name="tablet-energia", route="/hogar-tablet/energia", width=1280, height=800, mobile=False),
        dict(name="home-mobile", route="/hogar-movil/inicio", width=390, height=844, mobile=True),
        dict(name="mobile-plan-3d", route="/hogar-movil/plano", width=390, height=844, mobile=True, inject_js="""(async()=>{COMMON let fp=null;for(let i=0;i<45;i++){fp=panel.shadowRoot.querySelector('household-floorplan');if(fp?.shadowRoot?.querySelector('canvas'))break;await new Promise(r=>setTimeout(r,150));}return {hasMobileCanvas:!!fp?.shadowRoot?.querySelector('canvas')};})()""".replace("COMMON", COMMON)),
        dict(name="mobile-energia", route="/hogar-movil/energia", width=390, height=844, mobile=True),
        dict(name="administration-desktop", route="/hogar-admin/inicio", width=1440, height=1100, mobile=False),
        dict(name="pablo-default-entry", route="/home", width=1440, height=1100, mobile=False),
    ]
    assist = """(async()=>{COMMON const btn=panel.shadowRoot.querySelector('button[data-action="assist"]');const orig=panel._hass.callService;const calls=[];panel._hass.callService=async(d,s,data)=>{calls.push([d,s,data||null]);};try{btn?.click();await new Promise(r=>setTimeout(r,200));}finally{panel._hass.callService=orig;}const dialog=find('ha-voice-command-dialog');const result={buttonEnabled:!!btn&&!btn.disabled,calledVoiceScript:calls.some(([d,s])=>d==='script'&&s==='stark_activar_voz'),noAssistDialog:!dialog};dialog?.closeDialog?.();return result;})()"""
    calm3d = """(async()=>{COMMON let fp=null;for(let i=0;i<45;i++){fp=panel.shadowRoot.querySelector('household-floorplan');if(fp?.shadowRoot?.querySelector('canvas'))break;await new Promise(r=>setTimeout(r,150));}const hasCanvas=!!fp?.shadowRoot?.querySelector('canvas');const kpiCount=panel.shadowRoot.querySelectorAll('.kpi-strip .kpi-cell').length===4;const noDownloads=panel.shadowRoot.querySelectorAll('a[download]').length===0;const no3DRoomButtons=panel.shadowRoot.querySelectorAll('.plan-3d-frame .plan-room-pill').length===0;const noRoomChipNearExpand=!panel.shadowRoot.querySelector('.plan-active-tag');const forecastEl=panel.shadowRoot.querySelector('.right-column .forecast-strip-card');const planEl=panel.shadowRoot.querySelector('.right-column .plan-3d-frame');const pageEl=panel.shadowRoot.querySelector('.page');const forecastAbove3D=!!(forecastEl&&planEl&&pageEl&&forecastEl.getBoundingClientRect().bottom<=planEl.getBoundingClientRect().top+2&&forecastEl.getBoundingClientRect().width<pageEl.getBoundingClientRect().width*0.6);const panelRow=panel.shadowRoot.querySelector('.panel-inline-row');const hasSalonPanelBattery=!!panelRow&&/Panel de pared/i.test(panelRow.textContent||'')&&!/Holograma/i.test(panelRow.textContent||'');const ctrlEl=panel.shadowRoot.querySelector('.left-column .control-surface');const pulseEl=panel.shadowRoot.querySelector('.left-column .home-pulse-card');const hasHomePulse=!!(ctrlEl&&pulseEl&&ctrlEl.getBoundingClientRect().bottom<=pulseEl.getBoundingClientRect().top+2);const forecast12=panel.shadowRoot.querySelectorAll('.forecast-strip-card .hour-cell-12').length===12;const hasSleepBtn=!!panel.shadowRoot.querySelector('.tablet-action-bar button[data-value="stark_mostrar_hud"]');const hasModeCycle=!!panel.shadowRoot.querySelector('.tablet-action-bar button[data-action="cycle-house-mode"]');const roomBtn=panel.shadowRoot.querySelector('button[data-action="select-room"][data-value="cocina"]');roomBtn?.click();await new Promise(r=>setTimeout(r,120));const roomSelected=panel.shadowRoot.querySelector('.room-stage-head h2')?.textContent?.trim()==='Cocina';const original=panel.hass;const id='sensor.stark_fallos_gemini';panel.hass={...original,states:{...original.states,[id]:{...original.states[id],state:String(Number(original.states[id]?.state||0)+1)}}};const sameFloorplanNode=fp===panel.shadowRoot.querySelector('household-floorplan');panel.hass=original;panel.shadowRoot.querySelector('button[data-action="select-room"][data-value="salon"]')?.click();await new Promise(r=>setTimeout(r,150));return {hasCanvas,kpiCount,noDownloads,no3DRoomButtons,noRoomChipNearExpand,forecastAbove3D,hasSalonPanelBattery,hasHomePulse,forecast12,hasSleepBtn,hasModeCycle,roomSelected,sameFloorplanNode};})()"""
    normal = """(()=>{COMMON const original=panel.hass;panel.hass={...original,user:{...original.user,id:'5259686e331c4f3b8b9ff916a411d277',name:'Panel',is_admin:false,is_owner:false},panels:Object.fromEntries(Object.entries(original.panels).filter(([,p])=>!p.require_admin))};const result={simulatedPresentationOnly:true,adminLinksAbsent:panel.shadowRoot.querySelectorAll('.nav-tile').length===0,guardVisible:!!panel.shadowRoot.querySelector('.restricted'),adminRouteRejected:!panel.routeAllowed('/config/users')};panel.hass=original;return result;})()"""
    voice_modal = """(async()=>{COMMON panel.shadowRoot.querySelector('button[data-action="open-modal"][data-value="voice"]')?.click();await new Promise(r=>setTimeout(r,150));const j=panel.shadowRoot.querySelector('.ai-profile-card.ai-jarvis');const f=panel.shadowRoot.querySelector('.ai-profile-card.ai-friday');const headerSvg=!!panel.shadowRoot.querySelector('.ai-header-pill svg');const noWakeWordPicker=!panel.shadowRoot.querySelector('button[data-action="wake-word"]');return {modalOpen:!!panel.shadowRoot.querySelector('.modal-sheet'),hasJarvisIdentity:!!j&&!!j.querySelector('svg'),hasFridayIdentity:!!f&&!!f.querySelector('svg'),headerSvg,noWakeWordPicker};})()"""
    interactions = [
        dict(name="voice-hologram-button", route="/hogar-tablet/inicio", width=1280, height=800, mobile=False, inject_js=assist.replace("COMMON", COMMON)),
        dict(name="voice-identity-modal", route="/hogar-tablet/inicio", width=1280, height=800, mobile=False, inject_js=voice_modal.replace("COMMON", COMMON)),
        dict(name="tablet-minimal-3d-calm", route="/hogar-tablet/inicio", width=1280, height=800, mobile=False, inject_js=calm3d.replace("COMMON", COMMON)),
        dict(name="normal-role-guard", route="/hogar-admin/inicio", width=1440, height=1100, mobile=False, inject_js=normal.replace("COMMON", COMMON)),
    ]
    for check in views + interactions:
        check["settle_ms"] = 4500 if ("tablet-landscape" in check["name"] or "tablet-portrait" in check["name"] or "3d" in check["name"]) else 1800
    return [("roles-native-final", views), ("roles-interactions-final", interactions)]


def main():
    failures = []
    count = 0
    with HA() as ha:
        for name, cases in checks():
            output = ROOT / "artifacts" / name
            result = subprocess.run(
                ["node", str(ROOT / "tools/role_browser_qa.mjs")],
                input=json.dumps({"base": "http://192.168.1.43", "tokens": ha.tokens, "output": str(output), "checks": cases}),
                capture_output=True, text=True, encoding="utf-8", timeout=240,
            )
            if result.returncode and not (output / "role-browser-qa.json").exists():
                raise RuntimeError("Browser QA did not produce a report: " + result.stderr)
            rows = json.loads((output / "role-browser-qa.json").read_text(encoding="utf-8"))
            for row in rows:
                count += 1
                valid = row["ready"] and not row.get("error") and not row["jsErrors"] and not row["bodyOverflow"] and not row["cardOverflow"]
                if name == "roles-native-final":
                    valid = valid and any(item["href"].startswith("/hogar-") for item in row["sidebar"]["links"])
                if row["name"] == "pablo-default-entry":
                    valid = valid and row["actualPath"] == "/hogar-movil/inicio"
                if row.get("injected"):
                    valid = valid and all(row["injected"].values())
                if not valid:
                    failures.append(row["name"])
                print(json.dumps({"screen": row["name"], "passed": bool(valid), "path": row.get("actualPath"), "interaction": row.get("injected"), "error": row.get("error"), "jsErrors": row.get("jsErrors"), "overflow": [row.get("bodyOverflow"), row.get("cardOverflow")]}, ensure_ascii=False), flush=True)
        states = {state["entity_id"]: state["state"] for state in ha.get("/api/states")}
        users = ha.ws("config/auth/list")
        report = {
            "browser_checks": count, "failures": failures,
            "house_mode": states.get("input_select.stark_modo_casa"), "rhythm": states.get("input_select.stark_ritmo_casa"),
            "idle_seconds": states.get("input_number.stark_inactividad"), "night_end": states.get("input_datetime.stark_noche_fin"),
            "native_accounts": [{key: user[key] for key in ("id", "name", "is_owner", "group_ids", "local_only")} for user in users],
        }
        (ROOT / "artifacts/role-verification.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    if failures:
        raise RuntimeError("Browser checks failed: " + ", ".join(failures))


if __name__ == "__main__":
    main()
