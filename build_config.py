"""Build native Home Assistant configuration. No credentials or cloud secrets."""
import json
from pathlib import Path

ROOT = Path(__file__).parent
OUT = ROOT / "config"
OUT.mkdir(exist_ok=True)
SAT = "assist_satellite.vaca_samsung_smt515_4928"
P = "vaca_samsung_smt515_4928"
MOTION = "binary_sensor." + P + "_motion"
SCREEN = "switch." + P + "_screen"
AUTO_BRIGHT = "switch." + P + "_auto_brightness"
ALWAYS_ON = "switch." + P + "_screen_always_on"
SCREEN_TIMEOUT = "select." + P + "_screen_timeout"
BRIGHT = "number." + P + "_screen_brightness"
VOLUME = "number." + P + "_voice_volume"
MUTE = "switch." + P + "_mute"
MOTION_MODE = "select." + P + "_motion_detection"
ORIENTATION = "select." + P + "_screen_orientation"
NOISE_SUPP = "select." + P + "_noise_suppression_level"
GESTURE = "event." + P + "_gesture"
# VACA restores an event entity's last timestamp when the device reconnects.
FRESH_GESTURE = (
    "trigger.to_state is not none and trigger.from_state is not none "
    "and trigger.from_state.state != 'unavailable' "
    "and trigger.from_state.state != trigger.to_state.state "
    "and 0 <= as_timestamp(now()) - as_timestamp(trigger.to_state.state, 0) <= 10"
)
WAKE_BTN = "button." + P + "_wake"
BATTERY = "sensor." + P + "_battery"
CHARGING = "binary_sensor." + P + "_battery_charging"
IA = "input_select.ia_activa_tablet"
CONNECT = "binary_sensor." + P + "_connected"
HOUSE_MODE = "input_select.stark_modo_casa"
HOUSE_RHYTHM = "input_select.stark_ritmo_casa"
PRIVACY = "input_boolean.stark_modo_privacidad"
PRIVACY_TIMER = "timer.stark_privacidad"
PRIVACY_PREVIOUS = "input_text.stark_privacidad_previa"
MIC_PAUSE = "input_boolean.stark_pausa_microfono"
MIC_TIMER = "timer.stark_microfono"
MIC_PREVIOUS = "input_text.stark_pausa_mute_previo"
PRIVACY_SAVED = f"states('{PRIVACY_PREVIOUS}') not in ['', 'unknown', 'unavailable']"
PRIVACY_LOCKED = f"(is_state('{PRIVACY}', 'on') or {PRIVACY_SAVED})"
MIC_READY = f"(is_state('{CONNECT}', 'on') and states('{MUTE}') in ['on', 'off'])"
PANEL_CAN_SPEAK = f"{{{{ {MIC_READY} and is_state('{MUTE}', 'off') and not {PRIVACY_LOCKED} }}}}"
VACA_ENTRY = "01M8M638ZBF8C581W1SPFFSJ7D"
TABLET_URL = "/hogar-tablet/inicio"


def dump(name, data):
    (OUT / (name + ".json")).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def service(action, entity=None, data=None, **extra):
    value = {"action": action, **extra}
    if entity:
        value["target"] = {"entity_id": entity}
    if data:
        value["data"] = data
    return value


def condition(template):
    return {"condition": "template", "value_template": template}


def iff(template, actions, otherwise=None):
    result = {"if": [condition(template)], "then": actions}
    if otherwise:
        result["else"] = otherwise
    return result


def helper_number(name, minimum, maximum, step=1, unit=None):
    result = {"name": name, "min": minimum, "max": maximum, "step": step, "mode": "box"}
    if unit:
        result["unit_of_measurement"] = unit
    return result


def stable_for_90s(*entities):
    """Require the whole recovery condition to have been stable for 90 seconds."""
    checks = [
        "states[" + repr(entity) + "] is not none and (as_timestamp(now()) - as_timestamp(states[" + repr(entity) + "].last_changed)) >= 90"
        for entity in entities
    ]
    return " and ".join("(" + check + ")" for check in checks)


PACKAGE = {
    "input_select": {
        "stark_modo_pantalla": {"name": "Modo de pantalla", "options": ["Automático", "Siempre encendida", "Noche", "Apagada"], "icon": "mdi:monitor-dashboard"},
        # No initial value: a manual choice survives reloads and restarts.
        "stark_modo_casa": {"name": "Modo de casa", "options": ["Casa", "Fuera", "Visitas"], "icon": "mdi:home-outline"},
        "stark_ritmo_casa": {"name": "Ritmo de casa", "options": ["Automático", "Día", "Noche"], "icon": "mdi:theme-light-dark"},
    },
    "input_boolean": {
        "stark_horario_nocturno": {"name": "Usar horario nocturno", "icon": "mdi:weather-night"},
        "stark_forzar_local": {"name": "Usar sólo el asistente local", "icon": "mdi:home-lightning-bolt"},
        "stark_pausa_microfono": {"name": "Pausa temporal del micrófono", "icon": "mdi:microphone-off"},
        "stark_hud_manual": {"name": "Mostrar holograma", "icon": "mdi:atom"},
        "stark_modo_privacidad": {"name": "Modo privacidad activo", "icon": "mdi:shield-lock-outline"},
        "stark_briefing_matinal": {"name": "Briefing matinal automático", "icon": "mdi:weather-sunset-up"},
    },
    "input_number": {
        "stark_brillo_dia": helper_number("Brillo de día", 1, 100, unit="%"),
        "stark_brillo_noche": helper_number("Brillo de noche", 1, 30, unit="%"),
        "stark_brillo_reposo": helper_number("Brillo en reposo", 1, 30, unit="%"),
        "stark_volumen_dia": helper_number("Volumen de voz de día", 0, 15),
        "stark_volumen_noche": helper_number("Volumen de voz de noche", 0, 15),
        "stark_inactividad": helper_number("Espera antes del reposo", 15, 600, unit="s"),
        "stark_apagado_pantalla": helper_number("Apagado LCD tras reposo", 0, 1800, step=30, unit="s"),
        "stark_tiempo_maximo_ia": helper_number("Tiempo máximo de Gemini", 5, 60, unit="s"),
        "stark_latencia_voz": helper_number("Tiempo hasta comenzar la respuesta", 0, 180, .01, "s"),
    },
    "input_datetime": {
        **{key: {"name": name, "has_date": True, "has_time": True} for key, name in {
            "stark_ultima_actividad": "Última actividad de la tablet",
            "stark_inicio_voz": "Inicio de la última petición",
            "stark_recuperacion_vaca": "Última recuperación de VACA",
            "stark_ultima_copia_externa": "Última copia verificada en el PC",
            "stark_ultimo_briefing": "Último briefing matinal",
        }.items()},
        "stark_noche_inicio": {"name": "Inicio del horario nocturno", "has_date": False, "has_time": True},
        "stark_noche_fin": {"name": "Fin del horario nocturno", "has_date": False, "has_time": True},
    },
    "input_text": {
        "stark_estado_copia_externa": {"name": "Estado de la copia del PC", "max": 255},
        "stark_nota_hogar": {"name": "Nota del hogar", "max": 255, "icon": "mdi:note-text-outline"},
        "stark_wifi_invitados": {"name": "Wi-Fi invitados (Red|Clave)", "max": 255, "icon": "mdi:wifi-lock"},
        "stark_privacidad_previa": {"name": "Ajustes previos de privacidad", "max": 32},
        "stark_pausa_mute_previo": {"name": "Micrófono antes de la pausa", "max": 3},
    },
    "timer": {key: {"name": name, "restore": True} for key, name in {
        "stark_inactividad": "Espera para reposo",
        "stark_sueno_pantalla": "Apagado LCD tras reposo",
        "stark_pantalla_activa": "Mantener pantalla despierta",
        "stark_microfono": "Pausa del micrófono",
        "stark_privacidad": "Modo privacidad",
        "stark_cocina": "Temporizador rápido",
    }.items()},
    "template": [{"binary_sensor": [
        {
            "name": "Stark Horario noche",
            "unique_id": "stark_horario_noche",
            "state": "{% set start = states('input_datetime.stark_noche_inicio') %}{% set end = states('input_datetime.stark_noche_fin') %}{% set time = now().strftime('%H:%M:%S') %}{% set rhythm = states('input_select.stark_ritmo_casa') %}{{ rhythm == 'Noche' or (rhythm != 'Día' and (is_state('input_select.stark_modo_pantalla', 'Noche') or (is_state('input_boolean.stark_horario_nocturno', 'on') and start not in ['unknown','unavailable'] and end not in ['unknown','unavailable'] and ((start <= time < end) if start < end else (time >= start or time < end))))) }}",
            "icon": "mdi:weather-night",
        },
        {
            "name": "Stark Copia externa atrasada",
            "unique_id": "stark_copia_externa_atrasada",
            "state": "{{ (as_timestamp(now()) - as_timestamp(states('input_datetime.stark_ultima_copia_externa'), 0)) > 172800 }}",
            "device_class": "problem",
        },
    ]}],
}
dump("package_stark", PACKAGE)

SCRIPTS = {}
SCRIPTS["stark_reconciliar_tablet"] = {"alias": "Stark · Control central de la tablet", "mode": "restart", "sequence": [
    iff("{{ not is_state('" + CONNECT + "','on') }}", [
        {"stop": "Tablet desconectada; se mantiene el panel de control"},
    ]),
    service("script.stark_reconciliar_privacidad", continue_on_error=True),
    service("script.stark_revisar_pausa_microfono", continue_on_error=True),
    {"variables": {
        "voice": "{{ states('" + SAT + "') }}",
        "mode": "{{ states('input_select.stark_modo_pantalla') }}",
        "away": "{{ is_state('" + HOUSE_MODE + "','Fuera') }}",
        "held": "{{ is_state('timer.stark_pantalla_activa','active') }}",
        "night": "{{ is_state('binary_sensor.stark_horario_noche','on') }}",
        "motion": "{{ is_state('" + MOTION + "','on') }}",
        "manual_hud": "{{ is_state('input_boolean.stark_hud_manual','on') }}",
        "elapsed": "{{ as_timestamp(now()) - as_timestamp(states('input_datetime.stark_ultima_actividad'), 0) }}",
        "idle_after": "{{ states('input_number.stark_inactividad') | int(20) }}",
        "sleep_after": "{{ states('input_number.stark_apagado_pantalla') | int(0) }}",
        "night_brightness": "{{ states('input_number.stark_brillo_noche') | int(18) }}",
        "idle_brightness": "{{ states('input_number.stark_brillo_reposo') | int(12) }}",
        "ai": "{{ states('" + IA + "') if states('" + IA + "') in ['jarvis','friday'] else 'jarvis' }}",
    }},
    {"variables": {
        "speaking": "{{ voice in ['listening','processing','responding'] }}",
        "desired_volume": "{{ states('input_number.stark_volumen_noche') | int(3) if night else states('input_number.stark_volumen_dia') | int(6) }}",
        "inactive": "{{ not motion and not held and elapsed >= idle_after }}",
    }},
    {"variables": {
        "deep_sleep": "{{ mode == 'Automático' and not manual_hud and inactive and 0 < sleep_after <= elapsed }}",
        "ambient": "{{ not speaking and not held and ((mode == 'Automático' and inactive) or mode == 'Noche') }}",
    }},
    {"variables": {
        "screen_on": "{{ speaking or held or (not away and mode != 'Apagada' and not deep_sleep and not (mode == 'Automático' and inactive and is_state('input_boolean.pantalla_apagada_tablet','on'))) }}",
        "hud_state": "{{ voice if speaking else 'idle' }}",
        "hud_visible": "{{ speaking or ((not away or held) and mode != 'Apagada' and not deep_sleep and (manual_hud or (ambient and (mode == 'Noche' or not is_state('input_boolean.pantalla_apagada_tablet','on'))))) }}",
        "desired_brightness": "{{ [idle_brightness, night_brightness, 2] | min if ambient and night else idle_brightness if ambient else night_brightness if night else states('input_number.stark_brillo_dia') | int(75) }}",
    }},
    {"variables": {
        "always_on": "{{ screen_on and (speaking or held or manual_hud or mode in ['Siempre encendida','Noche'] or sleep_after == 0) }}",
        # Android accepts discrete timeouts. Use the next usable option so it
        # can still sleep independently of Home Assistant if the socket is lost.
        "native_timeout": (
            "{% set options = state_attr('" + SCREEN_TIMEOUT + "', 'options') or [] %}"
            "{% set seconds = options | map('int') | sort | list %}"
            "{{ (seconds | select('ge', sleep_after) | first | default(seconds | last | default(0))) if sleep_after > 0 else 0 }}"
        ),
    }},
    iff("{{ not speaking and states('" + VOLUME + "') | int(-1) != desired_volume | int }}", [service("number.set_value", VOLUME, {"value": "{{ desired_volume }}"}, continue_on_error=True)]),
    iff("{{ is_state('" + AUTO_BRIGHT + "','on') }}", [service("switch.turn_off", AUTO_BRIGHT, continue_on_error=True)]),
    iff("{{ native_timeout > 0 and states('" + SCREEN_TIMEOUT + "') | int(0) != native_timeout }}", [
        service("select.select_option", SCREEN_TIMEOUT, {"option": "{{ native_timeout | string }}"}, continue_on_error=True),
    ]),
    iff("{{ states('" + ALWAYS_ON + "') in ['on','off'] and is_state('" + ALWAYS_ON + "','on') != always_on }}", [
        service("switch.turn_{{ 'on' if always_on else 'off' }}", ALWAYS_ON, continue_on_error=True),
    ]),
    {"choose": [{"conditions": [condition("{{ screen_on }}")], "sequence": [
        iff("{{ not is_state('" + SCREEN + "','on') }}", [service("switch.turn_on", SCREEN)]),
        iff("{{ states('" + BRIGHT + "') | int(-1) != desired_brightness | int }}", [service("number.set_value", BRIGHT, {"value": "{{ desired_brightness }}"})]),
    ]}], "default": [
        # Some devices leave the backlight on when receiving only screen_off.
        iff("{{ has_value('" + BRIGHT + "') and states('" + BRIGHT + "') | int(-1) != 0 }}", [
            service("number.set_value", BRIGHT, {"value": 0}, continue_on_error=True),
        ]),
        iff("{{ not is_state('" + SCREEN + "','off') }}", [service("switch.turn_off", SCREEN)]),
    ]},
]}

ACTIVITY = [
    service("input_datetime.set_datetime", "input_datetime.stark_ultima_actividad", {"timestamp": "{{ as_timestamp(now()) }}"}),
    service("timer.start", "timer.stark_inactividad", {"duration": "{{ states('input_number.stark_inactividad') | int(20) }}"}),
    iff("{{ (states('input_number.stark_apagado_pantalla') | int(0)) > 0 }}", [
        service("timer.start", "timer.stark_sueno_pantalla", {"duration": "{{ states('input_number.stark_apagado_pantalla') | int(300) }}"})
    ]),
]
SCRIPTS["stark_registrar_actividad"] = {
    "alias": "Stark · Actividad en el panel",
    "description": "Cierra el orbe latente, sube brillo al nivel activo y reinicia el tiempo de reposo (sin bloquear 2 min)",
    "icon": "mdi:hand-pointing-up",
    "mode": "restart",
    "sequence": [
        service("input_boolean.turn_off", "input_boolean.stark_hud_manual"),
        *ACTIVITY,
        service("script.stark_reconciliar_tablet"),
    ],
}
SCRIPTS["stark_despertar_tablet"] = {
    "alias": "Stark · Despertar durante dos minutos",
    "icon": "mdi:gesture-tap",
    "mode": "restart",
    "sequence": [
        service("input_boolean.turn_off", "input_boolean.stark_hud_manual"),
        service("timer.start", "timer.stark_pantalla_activa", {"duration": 120}),
        *ACTIVITY,
        service("script.stark_reconciliar_tablet"),
    ],
}
SCRIPTS["stark_mostrar_hud"] = {
    "alias": "Stark · Mostrar holograma",
    "icon": "mdi:atom",
    "mode": "restart",
    "sequence": [
        iff("{{ is_state('" + HOUSE_MODE + "','Fuera') }}", [service("timer.start", "timer.stark_pantalla_activa", {"duration": 120})]),
        service("input_boolean.turn_on", "input_boolean.stark_hud_manual"),
        service("script.stark_reconciliar_tablet"),
    ],
}
SCRIPTS["stark_activar_voz"] = {
    "alias": "Stark · Activar voz en la tablet",
    "description": "Muestra el holograma, reproduce un saludo pregrabado de la IA activa y queda escuchando una orden",
    "icon": "mdi:microphone",
    "mode": "single",
    "max_exceeded": "silent",
    "sequence": [
        condition(PANEL_CAN_SPEAK),
        condition("{{ states('" + SAT + "') not in ['listening','processing','responding'] }}"),
        {"variables": {
            "ai": "{{ states('" + IA + "') if states('" + IA + "') in ['jarvis','friday'] else 'jarvis' }}",
            "saludos": {
                "jarvis": [
                    "media-source://media_source/local/stark_saludos/jarvis_que_queria_senor.mp3",
                    "media-source://media_source/local/stark_saludos/jarvis_digame_senor.mp3",
                    "media-source://media_source/local/stark_saludos/jarvis_a_su_servicio.mp3",
                    "media-source://media_source/local/stark_saludos/jarvis_le_escucho.mp3",
                ],
                "friday": [
                    "media-source://media_source/local/stark_saludos/friday_que_necesitas.mp3",
                    "media-source://media_source/local/stark_saludos/friday_dime_pablo.mp3",
                    "media-source://media_source/local/stark_saludos/friday_aqui_estoy.mp3",
                    "media-source://media_source/local/stark_saludos/friday_en_que_te_ayudo.mp3",
                ],
            },
        }},
        iff("{{ is_state('" + HOUSE_MODE + "','Fuera') }}", [service("timer.start", "timer.stark_pantalla_activa", {"duration": 120})]),
        service("input_boolean.turn_on", "input_boolean.stark_hud_manual"),
        service("script.stark_reconciliar_tablet"),
        service("assist_satellite.start_conversation", SAT, {
            "start_media_id": "{{ saludos[ai] | random }}",
            "preannounce": False,
        }, continue_on_error=True),
        {"delay": {"seconds": 3}},
        iff("{{ is_state('" + SAT + "','idle') }}", [
            service("input_boolean.turn_off", "input_boolean.stark_hud_manual"),
            service("script.stark_reconciliar_tablet"),
        ]),
    ],
}
SCRIPTS["stark_cambiar_asistente"] = {
    "alias": "Stark · Cambiar asistente",
    "description": "Cambia entre Jarvis y Friday y, cuando el cambio llega por voz en la tablet, cede el paso con saludo y escucha activa",
    "icon": "mdi:account-switch-outline",
    "mode": "restart",
    "fields": {
        "asistente": {
            "name": "Asistente",
            "description": "Asistente de destino (jarvis o friday)",
            "required": True,
            "selector": {"select": {"options": ["jarvis", "friday"]}},
        },
        "abrir_conversacion": {
            "name": "Abrir escucha tras el cambio",
            "description": "Reproduce saludo del nuevo asistente y abre el micrófono en la tablet",
            "default": True,
            "selector": {"boolean": {}},
        },
        "esperar_turno": {
            "name": "Esperar fin del turno actual",
            "description": "Espera a que el asistente actual termine de hablar antes de cambiar el pipeline de VACA",
            "default": False,
            "selector": {"boolean": {}},
        },
    },
    "sequence": [
        {"variables": {
            "target": (
                "{% set raw = asistente | default('') | string | lower | trim %}"
                "{{ 'friday' if raw in ['friday', 'fraidei', 'fraydei'] else 'jarvis' if raw in ['jarvis', 'yarvis', 'jarbis'] else '' }}"
            ),
            "sat_busy": "{{ states('" + SAT + "') in ['listening','processing','responding'] }}",
            "wait_turn": "{{ esperar_turno | default(false) | bool }}",
            "open_mic": "{{ abrir_conversacion | default(true) | bool }}",
        }},
        condition("{{ target in ['jarvis','friday'] }}"),
        {"variables": {
            "expected_assistant": "{{ 'Asistente local completo' if is_state('input_boolean.stark_forzar_local','on') else ('Friday (ES)' if target == 'friday' else 'Jarvis (ES)') }}",
        }},
        iff("{{ wait_turn and sat_busy }}", [
            iff("{{ open_mic }}", [service("input_boolean.turn_on", "input_boolean.stark_hud_manual")]),
            {"wait_template": "{{ is_state('" + SAT + "','idle') }}", "timeout": {"seconds": 15}, "continue_on_timeout": True},
            {"delay": {"milliseconds": 400}},
        ]),
        iff("{{ states('" + IA + "') != target }}", [
            service("input_select.select_option", IA, {"option": "{{ target }}"}),
        ]),
        iff("{{ is_state('" + CONNECT + "','on') }}", [
            {"wait_template": "{{ states('select." + P + "_assistant') == expected_assistant }}", "timeout": {"seconds": 8}, "continue_on_timeout": True},
            {"delay": {"milliseconds": 350}},
        ]),
        iff(
            f"{{{{ open_mic and (sat_busy or not wait_turn) and {MIC_READY} and is_state('{MUTE}', 'off') and not {PRIVACY_LOCKED} and is_state('{SAT}', 'idle') }}}}",
            [service("script.stark_activar_voz")],
            [iff("{{ wait_turn and sat_busy and open_mic }}", [
                service("input_boolean.turn_off", "input_boolean.stark_hud_manual"),
                service("script.stark_reconciliar_tablet"),
            ])],
        ),
    ],
}
SCRIPTS["stark_pausar_microfono"] = {
    "alias": "Stark · Pausar micrófono quince minutos",
    "icon": "mdi:microphone-off",
    "mode": "restart",
    "sequence": [
        condition(f"{{{{ not {PRIVACY_LOCKED} }}}}"),
        service("timer.start", MIC_TIMER, {"duration": 900}),
        service("input_boolean.turn_on", MIC_PAUSE),
        service("script.stark_revisar_pausa_microfono"),
    ],
}
SCRIPTS["stark_reanudar_microfono"] = {
    "alias": "Stark · Reanudar micrófono",
    "icon": "mdi:microphone",
    "mode": "restart",
    "sequence": [
        # An idle timer records an explicit resume even while the device is offline.
        service("timer.cancel", MIC_TIMER),
        condition(f"{{{{ not {PRIVACY_LOCKED} and {MIC_READY} }}}}"),
        # An explicit resume outside a timed pause still unmutes a manual mute.
        {"variables": {"before_pause": f"{{{{ states('{MIC_PREVIOUS}') if is_state('{MIC_PAUSE}', 'on') else 'off' }}}}"}},
        iff(f"{{{{ before_pause in ['on', 'off'] and states('{MUTE}') != before_pause }}}}", [
            service("switch.turn_{{ before_pause }}", MUTE),
        ]),
        service("input_boolean.turn_off", MIC_PAUSE),
        service("input_text.set_value", MIC_PREVIOUS, {"value": ""}),
    ],
}
SCRIPTS["stark_revisar_pausa_microfono"] = {
    "alias": "Stark · Recuperar pausa del micrófono tras reinicio",
    "mode": "single",
    "max_exceeded": "silent",
    "sequence": [
        condition(f"{{{{ is_state('{MIC_PAUSE}', 'on') and {MIC_READY} and not {PRIVACY_LOCKED} }}}}"),
        iff(f"{{{{ is_state('{MIC_TIMER}', 'active') }}}}", [
            iff(f"{{{{ states('{MIC_PREVIOUS}') not in ['on', 'off'] }}}}", [
                service("input_text.set_value", MIC_PREVIOUS, {"value": f"{{{{ states('{MUTE}') }}}}"}),
            ]),
            iff(f"{{{{ is_state('{MUTE}', 'off') }}}}", [service("switch.turn_on", MUTE)]),
        ], [service("script.stark_reanudar_microfono")]),
    ],
}

SCRIPTS["stark_recuperar_vaca"] = {
    "alias": "Stark · Recuperar VACA",
    "mode": "single",
    "max_exceeded": "silent",
    "sequence": [
        condition("{{ states('" + SAT + "') not in ['listening','processing','responding'] }}"),
        condition("{{ (as_timestamp(now()) - as_timestamp(states('input_datetime.stark_recuperacion_vaca'), 0)) > 600 }}"),
        service("input_datetime.set_datetime", "input_datetime.stark_recuperacion_vaca", {"timestamp": "{{ as_timestamp(now()) }}"}),
        service("homeassistant.reload_config_entry", data={"entry_id": "{{ config_entry_id('" + SAT + "') or '" + VACA_ENTRY + "' }}"}, continue_on_error=True),
        {"delay": {"seconds": 2}},
        {"wait_template": "{{ is_state('" + CONNECT + "','on') }}", "timeout": {"seconds": 20}, "continue_on_timeout": True},
        iff("{{ wait.completed and states('sensor." + P + "_current_path') in ['/home/overview'] }}", [
            service("vaca.send_event", SAT, {"event_name": "navigate", "event_value": {"url": TABLET_URL}}, continue_on_error=True)
        ]),
        iff(
            "{{ not wait.completed }}",
            [service("persistent_notification.create", data={"notification_id": "stark_recuperacion_vaca", "title": "Tablet Stark: revisar conexión", "message": "La recuperación automática no ha restablecido la conexión. No se repetirán intentos durante diez minutos."})],
            [service("persistent_notification.dismiss", data={"notification_id": "stark_recuperacion_vaca"})],
        ),
        service("script.stark_reconciliar_tablet"),
    ],
}

# --- New practical household & wall-panel scripts ---
SCRIPTS["stark_modo_privacidad"] = {
    "alias": "Stark · Modo privacidad 30 minutos",
    "description": "Silencia micrófono y desactiva detección por cámara durante 30 minutos",
    "icon": "mdi:shield-lock-outline",
    "mode": "restart",
    "sequence": [
        service("timer.start", PRIVACY_TIMER, {"duration": 1800}),
        service("input_boolean.turn_on", PRIVACY),
        service("script.stark_reconciliar_privacidad"),
    ],
}

SCRIPTS["stark_salir_privacidad"] = {
    "alias": "Stark · Salir de modo privacidad",
    "description": "Recupera los ajustes previos de micrófono y detección cuando la tablet está disponible",
    "icon": "mdi:shield-check-outline",
    "mode": "restart",
    "sequence": [
        service("input_boolean.turn_off", PRIVACY),
        service("timer.cancel", PRIVACY_TIMER),
        service("script.stark_reconciliar_privacidad"),
        service("script.stark_revisar_pausa_microfono"),
    ],
}

SCRIPTS["stark_reconciliar_privacidad"] = {
    "alias": "Stark · Aplicar o restaurar privacidad del panel",
    "mode": "queued",
    "max": 6,
    "max_exceeded": "silent",
    "sequence": [
        condition(f"{{{{ {PRIVACY_LOCKED} and {MIC_READY} and has_value('{MOTION_MODE}') }}}}"),
        {"variables": {"saved": f"{{{{ states('{PRIVACY_PREVIOUS}') }}}}",
                       "choices": f"{{{{ state_attr('{MOTION_MODE}', 'options') or [] }}}}"}},
        {
            "choose": [{
                "conditions": [condition(f"{{{{ is_state('{PRIVACY}', 'on') and is_state('{PRIVACY_TIMER}', 'active') and 'none' in choices }}}}")],
                "sequence": [
                    iff(f"{{{{ not ({PRIVACY_SAVED}) }}}}", [
                        service("input_text.set_value", PRIVACY_PREVIOUS, {"value": (
                            f"{{{{ (states('{MIC_PREVIOUS}') if is_state('{MIC_PAUSE}', 'on') and states('{MIC_PREVIOUS}') in ['on', 'off'] "
                            f"else states('{MUTE}')) ~ '|' ~ states('{MOTION_MODE}') }}}}"
                        )}),
                    ]),
                    iff(f"{{{{ is_state('{PRIVACY}', 'on') and is_state('{MUTE}', 'off') }}}}", [service("switch.turn_on", MUTE, continue_on_error=True)]),
                    iff(f"{{{{ is_state('{PRIVACY}', 'on') and not is_state('{MOTION_MODE}', 'none') }}}}", [service("select.select_option", MOTION_MODE, {"option": "none"})]),
                ],
            }],
            "default": [
                condition(f"{{{{ is_state('{PRIVACY}', 'off') and '|' in saved }}}}"),
                {"variables": {"old_mute": "{{ saved.split('|', 1)[0] }}", "old_motion": "{{ saved.split('|', 1)[1] }}"}},
                condition("{{ old_mute in ['on', 'off'] and old_motion in choices }}"),
                iff(f"{{{{ states('{MOTION_MODE}') != old_motion }}}}", [service("select.select_option", MOTION_MODE, {"option": "{{ old_motion }}"})]),
                {"variables": {"restore_mute": f"{{{{ 'on' if is_state('{MIC_TIMER}', 'active') else old_mute }}}}"}},
                iff(f"{{{{ is_state('{PRIVACY}', 'off') and states('{MUTE}') != restore_mute }}}}", [service("switch.turn_{{ restore_mute }}", MUTE)]),
                condition(f"{{{{ is_state('{PRIVACY}', 'off') and is_state('{CONNECT}', 'on') and is_state('{MUTE}', restore_mute) and is_state('{MOTION_MODE}', old_motion) }}}}"),
                service("input_text.set_value", PRIVACY_PREVIOUS, {"value": ""}),
            ],
        },
    ],
}

SCRIPTS["stark_buenas_noches"] = {
    "alias": "Stark · Buenas noches",
    "description": "Activa ambiente nocturno y devuelve el apagado del panel al control de reposo",
    "icon": "mdi:weather-night",
    "mode": "restart",
    "sequence": [
        service("input_select.select_option", HOUSE_RHYTHM, {"option": "Noche"}),
        service("input_boolean.turn_off", "input_boolean.stark_hud_manual"),
        service("timer.cancel", "timer.stark_pantalla_activa"),
        service("script.stark_reconciliar_tablet"),
    ],
}

SCRIPTS["stark_buenos_dias"] = {
    "alias": "Stark · Buenos días",
    "description": "Selecciona el ambiente de día de forma explícita",
    "icon": "mdi:weather-sunny",
    "mode": "restart",
    "sequence": [service("input_select.select_option", HOUSE_RHYTHM, {"option": "Día"})],
}

SCRIPTS["stark_resumen_hogar"] = {
    "alias": "Stark · Resumen del día",
    "description": "Consulta el tiempo exterior, la compra y la nota sin cambiar el ambiente",
    "icon": "mdi:weather-sunset-up",
    "mode": "parallel",
    "max": 4,
    "max_exceeded": "silent",
    "fields": {
        "anunciar": {"name": "Leer en el panel", "default": False, "selector": {"boolean": {}}},
    },
    "sequence": [
        {"variables": {
            "temp": "{{ state_attr('weather.casa','temperature') }}",
            "cond_map": {"sunny": "soleado", "partlycloudy": "parcialmente nuboso", "cloudy": "nublado", "rainy": "lluvia", "pouring": "lluvia intensa", "clear-night": "despejado", "fog": "niebla", "windy": "ventoso", "lightning": "tormenta"},
            "cond_raw": "{{ states('weather.casa') }}",
            "shopping": "{{ states('todo.lista_de_la_compra') | int(-1) }}",
            "nota": "{{ states('input_text.stark_nota_hogar') | trim }}",
        }},
        {"variables": {
            "mensaje": (
                "{% if has_value('weather.casa') and temp is number %}"
                "En el exterior hay {{ temp }} grados{% if cond_raw in cond_map %} y está {{ cond_map[cond_raw] }}{% endif %}. "
                "{% else %}No hay datos del tiempo exterior. {% endif %}"
                "{% if shopping > 0 %}Hay {{ shopping }} {{ 'elemento pendiente' if shopping == 1 else 'elementos pendientes' }} en la lista de la compra. "
                "{% elif shopping == 0 %}La lista de la compra no tiene pendientes. {% endif %}"
                f"{{% if not is_state('{HOUSE_MODE}', 'Visitas') and nota not in ['', 'unknown', 'unavailable'] %}}Nota del hogar: {{{{ nota }}}}{{% endif %}}"
            ),
        }},
        iff(f"{{{{ anunciar | default(false) and {MIC_READY} and is_state('{MUTE}', 'off') and not {PRIVACY_LOCKED} }}}}", [
            service("assist_satellite.announce", SAT, {"message": "{{ mensaje }}", "preannounce": True}, continue_on_error=True),
        ]),
        {"variables": {"resultado": {"mensaje": "{{ mensaje | trim }}"}}},
        {"stop": "Resumen preparado", "response_variable": "resultado"},
    ],
}

SCRIPTS["stark_anuncio_hogar"] = {
    "alias": "Stark · Anuncio en el panel",
    "description": "Reproduce un anuncio hablado en la tablet del Salón / Entrada",
    "icon": "mdi:bullhorn-outline",
    "mode": "queued",
    "max": 3,
    "fields": {
        "mensaje": {
            "name": "Mensaje",
            "description": "Texto que anunciará la tablet del Salón / Entrada",
            "required": True,
            "example": "Llego en diez minutos.",
            "selector": {"text": {}},
        }
    },
    "sequence": [
        condition("{{ mensaje is defined and (mensaje | string | trim) != '' }}"),
        condition(PANEL_CAN_SPEAK),
        service("assist_satellite.announce", SAT, {"message": "{{ mensaje | string | trim }}", "preannounce": True}, continue_on_error=True),
    ],
}

SCRIPTS["stark_temporizador_rapido"] = {
    "alias": "Stark · Temporizador rápido",
    "description": "Inicia un temporizador visible en el panel y avisa al terminar",
    "icon": "mdi:timer-outline",
    "mode": "restart",
    "fields": {
        "minutos": {
            "name": "Minutos",
            "description": "Duración en minutos",
            "default": 10,
            "selector": {"number": {"min": 1, "max": 180, "unit_of_measurement": "min"}},
        }
    },
    "sequence": [
        service("timer.start", "timer.stark_cocina", {"duration": "{{ [[minutos | default(10) | int(10), 1] | max, 180] | min * 60 }}"}),
    ],
}

for name, data in SCRIPTS.items():
    dump("script_" + name, data)

AUTOMATIONS = []
AUTOMATIONS.append({
    "id": "1794825963003",
    "alias": "Stark · Actividad y tiempo de respuesta de voz",
    "mode": "restart",
    "triggers": [{"trigger": "state", "entity_id": SAT, "to": ["idle", "listening", "processing", "responding"]}],
    "actions": [
        *ACTIVITY,
        iff("{{ trigger.to_state.state == 'listening' }}", [service("input_datetime.set_datetime", "input_datetime.stark_inicio_voz", {"timestamp": "{{ as_timestamp(now()) }}"})]),
        iff("{{ trigger.to_state.state == 'responding' and has_value('input_datetime.stark_inicio_voz') }}", [service("input_number.set_value", "input_number.stark_latencia_voz", {"value": "{{ [[as_timestamp(now()) - as_timestamp(states('input_datetime.stark_inicio_voz'), as_timestamp(now())), 0] | max, 180] | min | round(2) }}"})]),
        service("script.stark_reconciliar_tablet"),
        iff("{{ trigger.to_state.state == 'idle' and trigger.from_state is not none and trigger.from_state.state in ['listening','processing','responding'] }}", [
            {"delay": {"seconds": 2}},
            service("input_boolean.turn_off", "input_boolean.stark_hud_manual"),
            service("script.stark_reconciliar_tablet"),
        ]),
    ],
    "trace": {"stored_traces": 10},
})

WATCHED = [
    IA, HOUSE_MODE, HOUSE_RHYTHM, "input_select.stark_modo_pantalla",
    "input_boolean.pantalla_apagada_tablet", "input_boolean.stark_hud_manual",
    "binary_sensor.stark_horario_noche", "input_number.stark_brillo_dia",
    "input_number.stark_brillo_noche", "input_number.stark_brillo_reposo",
    "input_number.stark_volumen_dia", "input_number.stark_volumen_noche",
    "input_number.stark_inactividad", "input_number.stark_apagado_pantalla",
]
AUTOMATIONS.append({
    "id": "1794837375366",
    "alias": "Stark · Pantalla, presencia y reposo",
    "mode": "restart",
    "triggers": [
        {"trigger": "state", "entity_id": MOTION, "from": ["on", "off"], "to": ["on", "off"], "id": "movimiento"},
        {"trigger": "state", "entity_id": GESTURE, "id": "gesto"},
        {"trigger": "state", "entity_id": WATCHED, "id": "preferencia"},
        {"trigger": "state", "entity_id": CONNECT, "to": ["on", "off", "unavailable"], "id": "conexion"},
        {"trigger": "state", "entity_id": MUTE, "from": ["unknown", "unavailable"], "to": ["on", "off"], "id": "microfono"},
        {"trigger": "event", "event_type": "timer.finished", "event_data": {"entity_id": "timer.stark_inactividad"}},
        {"trigger": "event", "event_type": "timer.finished", "event_data": {"entity_id": "timer.stark_sueno_pantalla"}},
        {"trigger": "event", "event_type": "timer.finished", "event_data": {"entity_id": "timer.stark_pantalla_activa"}},
        {"trigger": "time_pattern", "minutes": "/1", "id": "comprobacion"},
        {"trigger": "homeassistant", "event": "start", "id": "inicio"},
    ],
    "actions": [
        iff("{{ trigger.id | default('') == 'movimiento' or (trigger.id | default('') == 'gesto' and " + FRESH_GESTURE + ") }}", ACTIVITY),
        iff("{{ trigger.id | default('') == 'inicio' }}", [service("script.stark_revisar_pausa_microfono"), {"delay": {"seconds": 10}}]),
        service("script.stark_reconciliar_tablet"),
    ],
    "trace": {"stored_traces": 10},
})

assistant, word, sound = ["select." + P + suffix for suffix in ["_assistant", "_wake_word", "_wake_word_sound"]]
AUTOMATIONS.append({
    "id": "1794838145460",
    "alias": "Stark · Sincronizar asistente y saludo nativo",
    "mode": "restart",
    "triggers": [
        {"trigger": "state", "entity_id": IA, "to": ["jarvis", "friday"]},
        {"trigger": "state", "entity_id": "input_boolean.stark_forzar_local", "to": ["on", "off"]},
        {"trigger": "homeassistant", "event": "start"},
        {"trigger": "state", "entity_id": CONNECT, "to": "on"},
        {"trigger": "state", "entity_id": word, "attribute": "options"},
        {"trigger": "state", "entity_id": sound, "attribute": "options"},
    ],
    "conditions": [condition("{{ states('" + IA + "') in ['jarvis','friday'] }}")],
    "actions": [
        {"wait_template": "{{ has_value('" + assistant + "') and has_value('" + word + "') }}", "timeout": {"seconds": 30}, "continue_on_timeout": False},
        {"variables": {"ai": "{{ states('" + IA + "') }}", "assistant_map": {"jarvis": "Jarvis (ES)", "friday": "Friday (ES)"}}},
        {"variables": {
            "assistant_option": "{{ 'Asistente local completo' if is_state('input_boolean.stark_forzar_local','on') else assistant_map[ai] }}",
            "wake_word_option": "{% set ns = namespace(jarvis='', friday='') %}{% for option in state_attr('" + word + "','options') or [] %}{% set norm = option | lower | replace(' ','_') | replace('-','_') %}{% if norm == 'hey_jarvis' %}{% set ns.jarvis = option %}{% elif norm == 'hey_friday' %}{% set ns.friday = option %}{% endif %}{% endfor %}{{ ns.friday if ai == 'friday' and ns.friday != '' else ns.jarvis }}",
            "greeting_option": "{% set ns = namespace(jarvis='', friday='', fallback='') %}{% for option in state_attr('" + sound + "','options') or [] %}{% set norm = option | lower | replace(' ','_') | replace('-','_') %}{% if norm == 'jarvis_que_queria_senor' %}{% set ns.jarvis = option %}{% elif norm == 'friday_que_necesitas' %}{% set ns.friday = option %}{% elif norm == 'friday_dime_pablo' and ns.friday == '' %}{% set ns.friday = option %}{% elif norm == 'que_quiere_senor' %}{% set ns.fallback = option %}{% endif %}{% endfor %}{{ (ns.friday if ai == 'friday' else ns.jarvis) or ns.fallback }}",
        }},
        condition("{{ assistant_option in (state_attr('" + assistant + "','options') or []) }}"),
        iff("{{ states('" + assistant + "') != assistant_option }}", [service("select.select_option", assistant, {"option": "{{ assistant_option }}"})]),
        {"wait_template": "{{ states('" + assistant + "') == assistant_option }}", "timeout": {"seconds": 5}, "continue_on_timeout": False},
        iff("{{ wake_word_option != '' and states('" + word + "') != wake_word_option }}", [service("select.select_option", word, {"option": "{{ wake_word_option }}"})]),
        iff("{{ greeting_option != '' and states('" + sound + "') != greeting_option }}", [service("select.select_option", sound, {"option": "{{ greeting_option }}"})]),
        iff("{{ is_state('" + AUTO_BRIGHT + "','on') }}", [service("switch.turn_off", AUTO_BRIGHT, continue_on_error=True)]),
        iff("{{ states('" + NOISE_SUPP + "') == 'off' and 'medium' in (state_attr('" + NOISE_SUPP + "','options') or []) }}", [service("select.select_option", NOISE_SUPP, {"option": "medium"}, continue_on_error=True)]),
        iff("{{ states('sensor." + P + "_current_path') in ['/home/overview'] }}", [
            service("vaca.send_event", SAT, {"event_name": "navigate", "event_value": {"url": TABLET_URL}}, continue_on_error=True)
        ]),
        service("script.stark_reconciliar_tablet"),
    ],
    "trace": {"stored_traces": 10},
})

AUTOMATIONS.extend([
    {"id": "stark_global_theme", "alias": "Stark · Tema azul global al arrancar", "triggers": [{"trigger": "homeassistant", "event": "start"}], "actions": [service("frontend.set_theme", data={"name": "Stark", "name_dark": "Stark"})], "mode": "single"},
    {"id": "stark_mic_pause_finished", "alias": "Stark · Fin de pausa temporal del micrófono", "triggers": [{"trigger": "event", "event_type": "timer.finished", "event_data": {"entity_id": "timer.stark_microfono"}}], "conditions": [condition("{{ is_state('input_boolean.stark_pausa_microfono','on') }}")], "actions": [service("script.stark_reanudar_microfono")], "mode": "single"},
    {"id": "stark_vaca_recovery", "alias": "Stark · Recuperar VACA desconectado", "triggers": [{"trigger": "state", "entity_id": CONNECT, "to": "off", "for": {"seconds": 90}}], "actions": [service("script.stark_recuperar_vaca")], "mode": "single"},
    {"id": "stark_backup_failure", "alias": "Stark · Avisar si falla una copia", "triggers": [{"trigger": "state", "entity_id": "event.backup_automatic_backup"}], "conditions": [condition("{{ state_attr('event.backup_automatic_backup','event_type') == 'failed' }}")], "actions": [service("persistent_notification.create", data={"notification_id": "stark_backup_failed", "title": "Copia de seguridad pendiente de revisar", "message": "La última copia automática no se ha completado. Revisa Administración y el panel de copias."})], "mode": "single"},
    {"id": "stark_external_backup_stale", "alias": "Stark · Avisar si no hay copia reciente en el PC", "triggers": [{"trigger": "state", "entity_id": "binary_sensor.stark_copia_externa_atrasada", "to": "on", "for": {"minutes": 30}}], "actions": [service("persistent_notification.create", data={"notification_id": "stark_external_backup_stale", "title": "La copia del PC no está actualizada", "message": "No hay una copia externa verificada en las últimas 48 horas. La sincronización se ejecutará cuando el PC esté disponible."})], "mode": "single"},
    {
        "id": "stark_health_guardian",
        "alias": "Stark · Revisar conexiones tras arranque y periódicamente",
        "triggers": [{"trigger": "homeassistant", "event": "start", "id": "inicio"}, {"trigger": "time_pattern", "minutes": "/5", "id": "revision"}],
        "actions": [
            iff("{{ trigger.id | default('') == 'inicio' }}", [{"delay": {"seconds": 90}}]),
            iff("{{ states('" + CONNECT + "') in ['off','unavailable'] and " + stable_for_90s(CONNECT) + " }}", [service("script.stark_recuperar_vaca")]),
        ],
        "mode": "single",
        "max_exceeded": "silent",
    },
    {
        "id": "stark_resolved_alerts",
        "alias": "Stark · Retirar avisos resueltos",
        "triggers": [
            {"trigger": "state", "entity_id": CONNECT, "to": "on", "id": "vaca"},
            {"trigger": "state", "entity_id": "binary_sensor.stark_copia_externa_atrasada", "to": "off", "id": "external"},
            {"trigger": "state", "entity_id": "sensor.backup_last_successful_automatic_backup", "id": "backup"},
        ],
        "actions": [
            iff("{{ trigger.id == 'vaca' }}", [service("persistent_notification.dismiss", data={"notification_id": "stark_recuperacion_vaca"})]),
            iff("{{ trigger.id == 'external' }}", [service("persistent_notification.dismiss", data={"notification_id": "stark_external_backup_stale"})]),
            iff("{{ trigger.id == 'backup' and trigger.from_state is not none and as_timestamp(trigger.from_state.state, 0) > 0 and as_timestamp(trigger.to_state.state, 0) > as_timestamp(trigger.from_state.state, 0) }}", [service("persistent_notification.dismiss", data={"notification_id": "stark_backup_failed"})]),
        ],
        "mode": "queued",
        "max": 5,
    },
    # --- New smart wall-panel & household automations ---
    {
        "id": "stark_gestos_tablet",
        "alias": "Stark · Gestos táctiles en la tablet",
        "triggers": [{"trigger": "state", "entity_id": GESTURE}],
        "conditions": [condition("{{ " + FRESH_GESTURE + " and trigger.to_state.attributes.event_type | default('') in ['up_2','down_2','left_2','right_2'] }}")],
        "actions": [
            {"choose": [
                {"conditions": [condition("{{ state_attr('" + GESTURE + "','event_type') == 'up_2' }}")], "sequence": [service("button.press", WAKE_BTN, continue_on_error=True)]},
                {"conditions": [condition("{{ state_attr('" + GESTURE + "','event_type') == 'down_2' }}")], "sequence": [
                    iff("{{ is_state('input_boolean.stark_hud_manual','on') }}", [service("script.stark_despertar_tablet")], [service("script.stark_mostrar_hud")])
                ]},
                {"conditions": [condition("{{ state_attr('" + GESTURE + "','event_type') == 'right_2' }}")], "sequence": [service("input_select.select_next", IA, {"cycle": True})]},
                {"conditions": [condition("{{ state_attr('" + GESTURE + "','event_type') == 'left_2' }}")], "sequence": [service("input_select.select_previous", IA, {"cycle": True})]},
            ]}
        ],
        "mode": "single",
        "max_exceeded": "silent",
    },
    {
        "id": "stark_fin_privacidad",
        "alias": "Stark · Fin automático del modo privacidad",
        "triggers": [
            {"trigger": "event", "event_type": "timer.finished", "event_data": {"entity_id": PRIVACY_TIMER}},
            {"trigger": "homeassistant", "event": "start"},
            {"trigger": "state", "entity_id": CONNECT, "to": "on"},
            {"trigger": "state", "entity_id": [MUTE, MOTION_MODE], "from": ["unknown", "unavailable"], "not_to": ["unknown", "unavailable"]},
        ],
        "conditions": [condition(f"{{{{ {PRIVACY_LOCKED} }}}}")],
        "actions": [iff(f"{{{{ is_state('{PRIVACY}', 'on') and is_state('{PRIVACY_TIMER}', 'idle') }}}}",
            [service("script.stark_salir_privacidad")],
            [service("script.stark_reconciliar_privacidad"), service("script.stark_revisar_pausa_microfono")],
        )],
        "mode": "queued",
        "max": 5,
        "max_exceeded": "silent",
    },
    {
        "id": "stark_fin_temporizador_rapido",
        "alias": "Stark · Aviso al terminar temporizador rápido",
        "triggers": [{"trigger": "event", "event_type": "timer.finished", "event_data": {"entity_id": "timer.stark_cocina"}}],
        "actions": [
            iff(PANEL_CAN_SPEAK, [
                service("assist_satellite.announce", SAT, {"message": "Señor, el temporizador ha terminado.", "preannounce": True}, continue_on_error=True),
            ]),
            service("notify.mobile_app_iphone_de_pablo", data={"title": "Temporizador completado", "message": "El temporizador rápido del hogar ha terminado."}, continue_on_error=True),
        ],
        "mode": "single",
    },
    {
        "id": "stark_presencia_pablo",
        "alias": "Stark · Propuesta inteligente de salidas y llegadas (Pablo)",
        "triggers": [
            {"trigger": "state", "entity_id": "person.pablo", "from": "home", "to": "not_home", "for": {"minutes": 10}, "id": "salida"},
            {"trigger": "state", "entity_id": "person.pablo", "from": "not_home", "to": "home", "id": "llegada"},
            {"trigger": "event", "event_type": "mobile_app_notification_action", "id": "respuesta"},
        ],
        "actions": [
            {"choose": [
                {
                    "conditions": [condition("{{ trigger.id == 'salida' and is_state('person.pablo','not_home') and is_state('" + HOUSE_MODE + "','Casa') }}")],
                    "sequence": [service("notify.mobile_app_iphone_de_pablo", data={
                        "title": "Has salido de casa",
                        "message": "¿Quieres pasar el hogar a modo Fuera o hay alguien en casa?",
                        "data": {"tag": "stark-salida", "actions": [
                            {"action": "STARK_FUERA_{{ as_timestamp(trigger.to_state.last_changed) | int }}", "title": "Activar modo Fuera"},
                            {"action": "STARK_VISITAS_{{ as_timestamp(trigger.to_state.last_changed) | int }}", "title": "Hay visitas"},
                        ]},
                    }, continue_on_error=True)],
                },
                {
                    "conditions": [condition("{{ trigger.id == 'llegada' and is_state('" + HOUSE_MODE + "','Fuera') }}")],
                    "sequence": [
                        service("input_select.select_option", HOUSE_MODE, {"option": "Casa"}),
                        service("script.stark_despertar_tablet"),
                    ],
                },
                {
                    "conditions": [condition("{{ trigger.id == 'respuesta' and is_state('person.pablo','not_home') and is_state('" + HOUSE_MODE + "','Casa') }}")],
                    "sequence": [
                        {"variables": {
                            "salida": "{{ as_timestamp(states.person.pablo.last_changed, 0) | int }}",
                            "respuesta": "{{ trigger.event.data.action | default('') }}",
                        }},
                        condition("{{ 0 <= as_timestamp(now()) - salida <= 1800 and respuesta in ['STARK_FUERA_' ~ salida, 'STARK_VISITAS_' ~ salida] }}"),
                        service("input_select.select_option", HOUSE_MODE, {"option": "{{ 'Fuera' if respuesta.startswith('STARK_FUERA_') else 'Visitas' }}"}),
                    ],
                },
            ]}
        ],
        "mode": "queued",
        "max": 4,
    },
    {
        "id": "stark_briefing_matinal",
        "alias": "Stark · Briefing matinal al detectar presencia",
        "triggers": [{"trigger": "state", "entity_id": MOTION, "to": "on"}],
        "conditions": [
            condition("{{ is_state('input_boolean.stark_briefing_matinal','on') }}"),
            condition("{{ is_state('" + HOUSE_MODE + "','Casa') }}"),
            condition("{{ not is_state('input_boolean.stark_modo_privacidad','on') }}"),
            condition(PANEL_CAN_SPEAK),
            condition("{{ 7 <= now().hour < 12 }}"),
            condition("{{ states('input_datetime.stark_ultimo_briefing')[:10] != now().strftime('%Y-%m-%d') }}"),
        ],
        "actions": [
            service("input_datetime.set_datetime", "input_datetime.stark_ultimo_briefing", {"timestamp": "{{ as_timestamp(now()) }}"}),
            service("script.stark_resumen_hogar", data={"anunciar": True}),
        ],
        "mode": "single",
        "max_exceeded": "silent",
    },
    {
        "id": "stark_bateria_tablet",
        "alias": "Stark · Aviso de batería baja en la tablet",
        "triggers": [{"trigger": "template", "value_template": "{{ (states('" + BATTERY + "') | int(0)) > 0 and (states('" + BATTERY + "') | int(100)) <= 15 and not is_state('" + CHARGING + "','on') }}", "for": {"minutes": 5}}],
        "actions": [
            service("persistent_notification.create", data={"notification_id": "stark_bateria_tablet", "title": "Batería baja en la tablet del Salón / Entrada", "message": "La tablet del panel está por debajo del 15% sin cargar. Comprueba el cable de alimentación."}),
            service("notify.mobile_app_iphone_de_pablo", data={"title": "Tablet del Salón: batería baja", "message": "La tablet del panel está por debajo del 15% sin cargar."}, continue_on_error=True),
        ],
        "mode": "single",
    },
])

AUTOMATIONS.append({
    "id": "stark_rutinas_por_voz",
    "alias": "Stark · Rutinas por voz",
    "mode": "parallel",
    "max": 4,
    "triggers": [
        {"trigger": "conversation", "command": ["buenos días", "activa ambiente de día"], "id": "dia"},
        {"trigger": "conversation", "command": ["buenas noches", "activa ambiente nocturno"], "id": "noche"},
        {"trigger": "conversation", "command": ["resumen del hogar", "dame el resumen del día"], "id": "resumen"},
        {"trigger": "conversation", "command": ["pon diez minutos", "pon un temporizador de diez minutos", "activa el temporizador rápido"], "id": "reloj"},
        {"trigger": "conversation", "command": ["qué queda en la lista de la compra", "qué me falta comprar"], "id": "compra"},
        {
            "trigger": "conversation",
            "command": [
                "[por favor] (pásame|pasame|ponme|conéctame|conectame) con (friday|fraidei|fraydei)",
                "[por favor] (cambia|cambiar|cámbiame|cambiame|pasa|pasar|pon|poner|activa|activar|llama|llamar) (a|con) (friday|fraidei|fraydei)",
                "quiero hablar con (friday|fraidei|fraydei)",
                "hablar con (friday|fraidei|fraydei)",
                "(hey|hola|oye) (friday|fraidei|fraydei)",
            ],
            "id": "cambiar_friday",
        },
        {
            "trigger": "conversation",
            "command": [
                "[por favor] (pásame|pasame|ponme|conéctame|conectame) con (jarvis|yarvis|jarbis)",
                "[por favor] (cambia|cambiar|cámbiame|cambiame|pasa|pasar|pon|poner|activa|activar|llama|llamar) (a|con) (jarvis|yarvis|jarbis)",
                "quiero hablar con (jarvis|yarvis|jarbis)",
                "hablar con (jarvis|yarvis|jarbis)",
                "(hey|hola|oye) (jarvis|yarvis|jarbis)",
            ],
            "id": "cambiar_jarvis",
        },
    ],
    "actions": [{"choose": [
        {"conditions": [condition("{{ trigger.id == 'dia' }}")], "sequence": [
            service("script.stark_buenos_dias"), {"set_conversation_response": "He activado el ambiente de día."},
        ]},
        {"conditions": [condition("{{ trigger.id == 'noche' }}")], "sequence": [
            service("script.stark_buenas_noches"), {"set_conversation_response": "He activado el ambiente nocturno."},
        ]},
        {"conditions": [condition("{{ trigger.id == 'resumen' }}")], "sequence": [
            service("script.stark_resumen_hogar", response_variable="resumen"),
            {"set_conversation_response": "{{ resumen.mensaje }}"},
        ]},
        {"conditions": [condition("{{ trigger.id == 'reloj' }}")], "sequence": [
            service("script.stark_temporizador_rapido", data={"minutos": 10}),
            {"set_conversation_response": "Temporizador de diez minutos iniciado."},
        ]},
        {"conditions": [condition("{{ trigger.id == 'compra' }}")], "sequence": [
            service("todo.get_items", "todo.lista_de_la_compra", {"status": ["needs_action"]}, response_variable="compra", continue_on_error=True),
            {"set_conversation_response": (
                "{% set pendientes = compra.get('todo.lista_de_la_compra', {}).get('items', []) if compra is defined else [] %}"
                "{% if compra is not defined %}La lista de la compra no está disponible."
                "{% elif pendientes %}Queda: {{ pendientes[:5] | map(attribute='summary') | join(', ') }}"
                "{% if pendientes | count > 5 %} y {{ pendientes | count - 5 }} más{% endif %}."
                "{% else %}No hay nada pendiente en la lista de la compra.{% endif %}"
            )},
        ]},
        {"conditions": [condition("{{ trigger.id == 'cambiar_friday' }}")], "sequence": [
            iff("{{ is_state('" + IA + "','friday') }}", [
                {"set_conversation_response": "Ya estoy aquí, dime."},
            ], [
                service("script.turn_on", "script.stark_cambiar_asistente", {
                    "variables": {"asistente": "friday", "abrir_conversacion": True, "esperar_turno": True},
                }),
                {"set_conversation_response": "Por supuesto, señor. Le paso con Friday."},
            ]),
        ]},
        {"conditions": [condition("{{ trigger.id == 'cambiar_jarvis' }}")], "sequence": [
            iff("{{ is_state('" + IA + "','jarvis') }}", [
                {"set_conversation_response": "Ya estoy aquí, señor. Dígame."},
            ], [
                service("script.turn_on", "script.stark_cambiar_asistente", {
                    "variables": {"asistente": "jarvis", "abrir_conversacion": True, "esperar_turno": True},
                }),
                {"set_conversation_response": "Hecho, te paso con Jarvis."},
            ]),
        ]},
    ]}],
})

for automation in AUTOMATIONS:
    dump("automation_" + automation["id"], automation)

SEED_VALUES = {"stark_brillo_dia": 75, "stark_brillo_noche": 18, "stark_brillo_reposo": 1, "stark_volumen_dia": 6, "stark_volumen_noche": 3, "stark_inactividad": 30, "stark_tiempo_maximo_ia": 25}
dump("initial_values", SEED_VALUES)
print("Built package,", len(SCRIPTS), "scripts and", len(AUTOMATIONS), "automations")
