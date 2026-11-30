# HomeAssistant-Stark

Configuración versionada, paneles multi-dispositivo (wallpanel 3D, móvil y administración), enrutador de asistentes (`stark_assist`), holograma HUD (`ias-orb.html`) y herramientas de despliegue/QA para Home Assistant OS.

## Estructura

- `build_config.py` / `config/` — Generador y artefactos nativos de Home Assistant (package, 17 scripts `stark_*` y 17 automatizaciones).
- `household-panel.js` — Panel Lovelace unificado para `/hogar-tablet`, `/hogar-movil` y `/hogar-admin` con visor 3D WebGL persistente (`<household-floorplan>`).
- `household-shell.mjs` — Enrutado por rol nativo, modo quiosco en tablet y overlay del holograma.
- `ias-orb.html` — Interfaz del holograma/orbe reactivo a los estados del asistente (`idle`, `listening`, `processing`, `responding`).
- `custom_components/stark_assist/` — Integración de conversación con *circuit breaker*, clasificación de errores y respaldo local.
- `floorplan/` — Visor 3D pineado (`2.12.4`) y modelo `.glb` de referencia.
- `tools/` — Despliegue (`deploy_experiences.py`, `deploy_floorplan_assets.py`, `deploy_voices.py`), QA en Chromium (`verify_experiences.py`), auditoría (`audit_home.py`) y copias verificadas SHA-256 (`sync_backups.py`, `run_backup.ps1`).
- `tests/` — Pruebas unitarias en Python (`unittest`) y Node (`node --test`).

## Primer uso

1. Copiar `.env.example` a `.env` con las credenciales locales de administrador de Home Assistant.
2. Ejecutar comprobaciones:

```bash
python build_config.py
python -m unittest discover -s tests -v
node --check household-panel.js household-shell.mjs
node --test tests/test_household_navigation.mjs
```

3. Desplegar y verificar sobre Home Assistant (`192.168.1.43`):

```bash
python tools/deploy_experiences.py            # Revisar diferencias (dry-run)
python tools/deploy_experiences.py --apply    # Aplicar cambios
python tools/verify_experiences.py            # QA visual y funcional en Chromium
```

4. Sincronizar modelos de voz entrenados desde el repositorio hermano `VoicesCreator`:

```bash
python tools/deploy_voices.py                 # Ver qué voces .onnx han cambiado
python tools/deploy_voices.py --apply         # Subir a /share/piper y /share/openwakeword
```
