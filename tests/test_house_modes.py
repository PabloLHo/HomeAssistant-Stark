"""Exercise house-mode decisions using generated native Home Assistant templates."""
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from types import SimpleNamespace
import unittest

from jinja2 import StrictUndefined
from jinja2.nativetypes import NativeEnvironment


CONFIG = Path(__file__).parents[1] / "config"
TABLET = "vaca_samsung_smt515_4928"
HOUSE = "input_select.stark_modo_casa"
RHYTHM = "input_select.stark_ritmo_casa"
HOLD = "timer.stark_pantalla_activa"


def load(name):
    return json.loads((CONFIG / (name + ".json")).read_text(encoding="utf-8"))


class Decisions:
    def __init__(self):
        self.now = datetime(2026, 11, 29, 12, tzinfo=timezone(timedelta(hours=1)))
        self.values = {
            HOUSE: "Casa", RHYTHM: "Automático", HOLD: "idle",
            "input_select.stark_modo_pantalla": "Automático",
            "input_boolean.stark_horario_nocturno": "on",
            "input_datetime.stark_noche_inicio": "23:00:00",
            "input_datetime.stark_noche_fin": "06:30:00",
            "input_boolean.pantalla_apagada_tablet": "off",
            "input_boolean.stark_hud_manual": "off",
            "input_datetime.stark_ultima_actividad": "2026-11-29T00:00:00+01:00",
            "input_select.ia_activa_tablet": "jarvis",
            "input_number.stark_inactividad": "20",
            "input_number.stark_brillo_dia": "75",
            "input_number.stark_brillo_noche": "5",
            "input_number.stark_brillo_reposo": "1",
            "input_number.stark_volumen_dia": "6",
            "input_number.stark_volumen_noche": "3",
            f"assist_satellite.{TABLET}": "idle",
            f"binary_sensor.{TABLET}_motion": "off",
        }
        self.attributes = {
            f"select.{TABLET}_screen_timeout": {"options": ["15", "30", "60", "120", "300", "600", "1800"]},
        }
        self.env = NativeEnvironment(undefined=StrictUndefined)

    @staticmethod
    def timestamp(value, default=None):
        try:
            return (datetime.fromisoformat(value) if isinstance(value, str) else value).timestamp()
        except (AttributeError, ValueError, TypeError):
            return default

    def render(self, template, **variables):
        return self.env.from_string(template).render(
            states=lambda key: self.values.get(key, "unknown"),
            state_attr=lambda key, attr: self.attributes.get(key, {}).get(attr),
            is_state=lambda key, value: self.values.get(key, "unknown") == value,
            now=lambda: self.now,
            as_timestamp=self.timestamp,
            **variables,
        )

    def night(self):
        template = load("package_stark")["template"][0]["binary_sensor"][0]["state"]
        return self.render(template)

    def tablet(self):
        self.values["binary_sensor.stark_horario_noche"] = "on" if self.night() else "off"
        variables = {}
        for step in load("script_stark_reconciliar_tablet")["sequence"]:
            for key, template in step.get("variables", {}).items():
                variables[key] = self.render(template, **variables)
        return variables


class HouseModeTests(unittest.TestCase):
    def setUp(self):
        self.d = Decisions()

    def test_modes_restore_instead_of_resetting_user_choices(self):
        helpers = load("package_stark")["input_select"]
        for key in ("stark_modo_casa", "stark_ritmo_casa"):
            self.assertNotIn("initial", helpers[key])
        self.assertEqual(helpers["stark_modo_casa"]["options"][0], "Casa")
        self.assertEqual(helpers["stark_ritmo_casa"]["options"][0], "Automático")

    def test_automatic_uses_existing_schedule_and_boundaries(self):
        for hour, minute, expected in [(22, 59, False), (23, 0, True), (0, 30, True), (6, 29, True), (6, 30, False)]:
            with self.subTest(hour=hour, minute=minute):
                self.d.now = self.d.now.replace(hour=hour, minute=minute)
                self.assertEqual(self.d.night(), expected)
        self.d.now = self.d.now.replace(hour=23)
        self.d.values["input_boolean.stark_horario_nocturno"] = "off"
        self.assertFalse(self.d.night())

    def test_missing_rhythm_keeps_previous_automatic_schedule(self):
        del self.d.values[RHYTHM]
        self.d.now = self.d.now.replace(hour=23)
        self.assertTrue(self.d.night())

    def test_manual_day_and_night_do_not_depend_on_schedule(self):
        self.d.now = self.d.now.replace(hour=23)
        self.d.values[RHYTHM] = "Día"
        self.assertFalse(self.d.night())
        self.d.now = self.d.now.replace(hour=12)
        self.d.values["input_boolean.stark_horario_nocturno"] = "off"
        self.d.values[RHYTHM] = "Noche"
        self.assertTrue(self.d.night())

    def test_explicit_day_overrides_old_screen_night_and_auto_restores_it(self):
        self.d.values[RHYTHM] = "Día"
        self.d.values["input_select.stark_modo_pantalla"] = "Noche"
        self.assertFalse(self.d.night())
        self.d.values[RHYTHM] = "Automático"
        self.assertTrue(self.d.night())

    def test_away_sleeps_screen_and_hud_without_overwriting_preferences(self):
        self.d.values[HOUSE] = "Fuera"
        self.d.values["input_select.stark_modo_pantalla"] = "Siempre encendida"
        self.d.values["input_boolean.stark_hud_manual"] = "on"
        before = dict(self.d.values)
        result = self.d.tablet()
        self.assertFalse(result["screen_on"])
        self.assertFalse(result["hud_visible"])
        self.assertEqual(self.d.values["input_select.stark_modo_pantalla"], before["input_select.stark_modo_pantalla"])
        self.assertEqual(result["desired_volume"], 6)

    def test_away_does_not_interrupt_conversations(self):
        self.d.values[HOUSE] = "Fuera"
        self.d.values["input_select.stark_modo_pantalla"] = "Apagada"
        for voice in ("listening", "processing", "responding"):
            with self.subTest(voice=voice):
                self.d.values[f"assist_satellite.{TABLET}"] = voice
                result = self.d.tablet()
                self.assertTrue(result["screen_on"])
                self.assertTrue(result["hud_visible"])

    def test_explicit_wake_can_temporarily_override_away(self):
        self.d.values[HOUSE] = "Fuera"
        self.d.values[HOLD] = "active"
        self.d.values["input_boolean.stark_hud_manual"] = "on"
        result = self.d.tablet()
        self.assertTrue(result["screen_on"])
        self.assertTrue(result["hud_visible"])
        self.d.values[HOLD] = "idle"
        self.assertFalse(self.d.tablet()["screen_on"])

    def test_visitors_keeps_manual_controls_and_existing_levels(self):
        self.d.values[HOUSE] = "Casa"
        at_home = self.d.tablet()
        self.d.values[HOUSE] = "Visitas"
        visiting = self.d.tablet()
        for key in ("screen_on", "hud_visible", "desired_volume", "desired_brightness"):
            self.assertEqual(visiting[key], at_home[key])

    def test_hologram_request_in_away_creates_bounded_override(self):
        first = load("script_stark_mostrar_hud")["sequence"][0]
        self.d.values[HOUSE] = "Casa"
        self.assertFalse(self.d.render(first["if"][0]["value_template"]))
        self.d.values[HOUSE] = "Fuera"
        self.assertTrue(self.d.render(first["if"][0]["value_template"]))
        timer = first["then"][0]
        self.assertEqual(timer["target"]["entity_id"], HOLD)
        self.assertEqual(timer["data"]["duration"], 120)

    def test_deep_sleep_dims_even_if_the_screen_switch_already_says_off(self):
        last_activity = "input_datetime.stark_ultima_actividad"
        brightness = f"number.{TABLET}_screen_brightness"
        self.d.values.update({
            last_activity: (self.d.now - timedelta(seconds=20)).isoformat(),
            "input_number.stark_apagado_pantalla": "300",
            "input_number.stark_brillo_reposo": "12",
            f"switch.{TABLET}_screen": "off",
            brightness: "12",
        })
        ambient = self.d.tablet()
        self.assertTrue(ambient["screen_on"])
        self.assertEqual(ambient["desired_brightness"], 12)
        self.d.now += timedelta(seconds=280)
        self.assertFalse(self.d.tablet()["screen_on"])
        off_steps = load("script_stark_reconciliar_tablet")["sequence"][-1]["default"]
        condition = off_steps[0]["if"][0]["value_template"]
        dim = off_steps[0]["then"][0]
        self.assertTrue(self.d.render(condition, has_value=lambda key: key in self.d.values))
        self.assertEqual((dim["target"]["entity_id"], dim["data"]["value"]), (brightness, 0))
        self.d.values[last_activity] = self.d.now.isoformat()
        self.assertEqual(self.d.tablet()["desired_brightness"], 75)

    def test_night_dims_after_twenty_seconds_and_shuts_off_at_five_minutes(self):
        started = self.d.now
        self.d.values.update({
            RHYTHM: "Noche",
            "input_number.stark_brillo_noche": "18",
            "input_number.stark_apagado_pantalla": "300",
            "input_number.stark_brillo_reposo": "12",
            "input_datetime.stark_ultima_actividad": started.isoformat(),
        })
        for elapsed, screen_on, brightness in ((19, True, 18), (20, True, 2), (299, True, 2), (300, False, 2)):
            with self.subTest(elapsed=elapsed):
                self.d.now = started + timedelta(seconds=elapsed)
                result = self.d.tablet()
                self.assertEqual(result["screen_on"], screen_on)
                self.assertEqual(result["desired_brightness"], brightness)
                self.assertEqual(result["native_timeout"], 300)
                self.assertFalse(result["always_on"])
        self.d.values[f"assist_satellite.{TABLET}"] = "responding"
        self.assertTrue(self.d.tablet()["always_on"])
        self.d.values[f"assist_satellite.{TABLET}"] = "idle"
        self.d.values["input_datetime.stark_ultima_actividad"] = self.d.now.isoformat()
        self.assertEqual(self.d.tablet()["desired_brightness"], 18)

    def test_reconnecting_does_not_count_an_old_gesture_as_new_activity(self):
        resume = load("automation_1794837375366")["actions"][0]["if"][0]["value_template"]
        previous = SimpleNamespace(state=(self.d.now - timedelta(seconds=40)).isoformat())
        current = SimpleNamespace(state=self.d.now.isoformat())
        for before, after, expected in (
            (SimpleNamespace(state="unavailable"), previous, False),
            (previous, previous, False),
            (previous, current, True),
        ):
            with self.subTest(before=before.state, after=after.state):
                trigger = SimpleNamespace(id="gesto", from_state=before, to_state=after)
                self.assertEqual(self.d.render(resume, trigger=trigger), expected)

    def test_mic_button_uses_prerecorded_greetings_per_active_ai(self):
        seq = load("script_stark_activar_voz")["sequence"]
        var_step = next(step["variables"] for step in seq if "variables" in step)
        conv_step = next(step for step in seq if step.get("action") == "assist_satellite.start_conversation")
        self.assertIn("start_media_id", conv_step["data"])
        self.assertNotIn("start_message", conv_step["data"])
        for ai, prefix in (("jarvis", "jarvis_"), ("friday", "friday_"), ("unknown", "jarvis_")):
            self.d.values["input_select.ia_activa_tablet"] = ai
            resolved_ai = self.d.render(var_step["ai"])
            clips = var_step["saludos"][resolved_ai]
            self.assertGreaterEqual(len(clips), 4)
            chosen = self.d.render(conv_step["data"]["start_media_id"], ai=resolved_ai, saludos=var_step["saludos"])
            self.assertIn(chosen, clips)
            self.assertTrue(chosen.startswith("media-source://media_source/local/stark_saludos/" + prefix))

    def test_wake_word_sound_syncs_per_active_ai_with_fallback(self):
        sound_entity = f"select.{TABLET}_wake_word_sound"
        tpl = load("automation_1794838145460")["actions"][2]["variables"]["greeting_option"]
        self.d.attributes[sound_entity] = {"options": ["None", "Que Quiere Senor", "Jarvis Que Queria Senor", "Friday Que Necesitas", "Friday Dime Pablo"]}
        self.assertEqual(self.d.render(tpl, ai="jarvis"), "Jarvis Que Queria Senor")
        self.assertEqual(self.d.render(tpl, ai="friday"), "Friday Que Necesitas")
        self.d.attributes[sound_entity] = {"options": ["None", "Que Quiere Senor"]}
        self.assertEqual(self.d.render(tpl, ai="jarvis"), "Que Quiere Senor")
        self.assertEqual(self.d.render(tpl, ai="friday"), "Que Quiere Senor")

    def test_assistant_handoff_script_resolves_targets_and_guards_mic(self):
        seq = load("script_stark_cambiar_asistente")["sequence"]
        vars_step = seq[0]["variables"]
        expected_step = seq[2]["variables"]
        open_cond = seq[6]["if"][0]["value_template"]
        self.assertEqual(self.d.render(vars_step["target"], asistente="Friday"), "friday")
        self.assertEqual(self.d.render(vars_step["target"], asistente="fraidei"), "friday")
        self.assertEqual(self.d.render(vars_step["target"], asistente="Jarvis"), "jarvis")
        self.assertEqual(self.d.render(vars_step["target"], asistente="otro"), "")
        self.d.values["input_boolean.stark_forzar_local"] = "off"
        self.assertEqual(self.d.render(expected_step["expected_assistant"], target="friday"), "Friday (ES)")
        self.assertEqual(self.d.render(expected_step["expected_assistant"], target="jarvis"), "Jarvis (ES)")
        self.d.values["input_boolean.stark_forzar_local"] = "on"
        self.assertEqual(self.d.render(expected_step["expected_assistant"], target="friday"), "Asistente local completo")
        # Voice request from tablet opens mic once idle; remote text request while tablet is idle does not wake tablet mic.
        self.d.values.update({
            f"binary_sensor.{TABLET}_connected": "on",
            f"switch.{TABLET}_mute": "off",
            "input_boolean.stark_modo_privacidad": "off",
            "input_text.stark_privacidad_previa": "",
            f"assist_satellite.{TABLET}": "idle",
        })
        self.assertTrue(self.d.render(open_cond, open_mic=True, sat_busy=True, wait_turn=True))
        self.assertFalse(self.d.render(open_cond, open_mic=True, sat_busy=False, wait_turn=True))
        self.assertTrue(self.d.render(open_cond, open_mic=True, sat_busy=False, wait_turn=False))
        self.assertFalse(self.d.render(open_cond, open_mic=False, sat_busy=True, wait_turn=True))


if __name__ == "__main__":
    unittest.main()
