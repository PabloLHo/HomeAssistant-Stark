"""Exercise generated recovery decisions without calling Home Assistant services."""
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from types import SimpleNamespace
import unittest

from jinja2 import Environment, StrictUndefined


CONFIG = Path(__file__).parents[1] / "config"
CONNECT = "binary_sensor.vaca_samsung_smt515_4928_connected"
MUTE = "switch.vaca_samsung_smt515_4928_mute"
PAUSE = "input_boolean.stark_pausa_microfono"
TIMER = "timer.stark_microfono"


def load(name):
    return json.loads((CONFIG / (name + ".json")).read_text(encoding="utf-8"))


class States(dict):
    def __missing__(self, entity_id):
        return None

    def __call__(self, entity_id):
        state = self[entity_id]
        return state.state if state else "unknown"


class Harness:
    """Small interpreter for native if/condition/service sequence primitives."""

    def __init__(self):
        self.now = datetime(2026, 11, 29, 15, 0, tzinfo=timezone.utc)
        self.states = States()
        self.calls = []
        self.fail_service = None
        self.environment = Environment(undefined=StrictUndefined)

    def set(self, entity_id, state, age=120):
        self.states[entity_id] = SimpleNamespace(
            state=state, last_changed=self.now - timedelta(seconds=age)
        )

    @staticmethod
    def timestamp(value, default=None):
        try:
            if isinstance(value, (int, float)):
                return value
            if isinstance(value, str):
                value = datetime.fromisoformat(value)
            return value.timestamp()
        except (AttributeError, ValueError, TypeError):
            return default

    def render(self, expression, **context):
        return self.environment.from_string(expression).render(
            states=self.states,
            is_state=lambda entity_id, state: self.states(entity_id) == state,
            has_value=lambda entity_id: self.states(entity_id) not in ("unknown", "unavailable"),
            now=lambda: self.now,
            as_timestamp=self.timestamp,
            **context,
        ).strip()

    def evaluate(self, expression, **context):
        return self.render(expression, **context).lower() == "true"

    def run(self, sequence, **context):
        for step in sequence:
            if "condition" in step:
                if not self.evaluate(step["value_template"], **context):
                    return
            elif "if" in step:
                passed = all(self.evaluate(item["value_template"], **context) for item in step["if"])
                self.run(step.get("then" if passed else "else", []), **context)
            elif "variables" in step:
                for key, expression in step["variables"].items():
                    context[key] = self.render(expression, **context)
            else:
                action = self.render(step["action"], **context)
                if action == self.fail_service:
                    raise RuntimeError("Simulated unavailable device")
                self.calls.append(action)
                if action.startswith("script."):
                    self.run(load("script_" + action.split(".", 1)[1])["sequence"], **context)
                elif action == "input_text.set_value":
                    entity_id = step["target"]["entity_id"]
                    self.set(entity_id, self.render(step["data"]["value"], **context), age=0)
                elif action.startswith(("switch.", "input_boolean.", "timer.")):
                    entity_id = step["target"]["entity_id"]
                    if action.startswith("switch.") and self.states(entity_id) == "unavailable":
                        raise AssertionError("Attempted to control unavailable microphone")
                    state = {"turn_on": "on", "turn_off": "off", "start": "active", "cancel": "idle"}[action.split(".")[1]]
                    self.set(entity_id, state, age=0)

    def script(self, name):
        self.run(load("script_stark_" + name)["sequence"])


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.h = Harness()
        for entity_id, state in [(CONNECT, "on"), (MUTE, "off"), (PAUSE, "off"), (TIMER, "idle")]:
            self.h.set(entity_id, state)

    def test_pause_survives_offline_and_reapplies_on_reconnect(self):
        self.h.set(CONNECT, "off")
        self.h.set(MUTE, "unavailable")
        self.h.script("pausar_microfono")
        self.assertEqual(self.h.states(PAUSE), "on")
        self.assertEqual(self.h.states(TIMER), "active")
        self.assertNotIn("switch.turn_on", self.h.calls)
        self.h.set(CONNECT, "on")
        self.h.set(MUTE, "off")
        self.h.script("revisar_pausa_microfono")
        self.assertEqual(self.h.states(MUTE), "on")
        self.assertEqual(self.h.states(TIMER), "active")

    def test_expired_pause_is_resumed_after_offline_period(self):
        self.h.script("pausar_microfono")
        self.h.set(TIMER, "idle")
        self.h.set(CONNECT, "off")
        self.h.set(MUTE, "unavailable")
        self.h.script("reanudar_microfono")
        self.assertEqual(self.h.states(PAUSE), "on")
        self.h.set(CONNECT, "on")
        self.h.set(MUTE, "on")
        self.h.script("revisar_pausa_microfono")
        self.assertEqual(self.h.states(PAUSE), "off")
        self.assertEqual(self.h.states(MUTE), "off")

    def test_reconciliation_preserves_manual_mute(self):
        self.h.set(MUTE, "on")
        self.h.script("revisar_pausa_microfono")
        self.assertEqual(self.h.states(MUTE), "on")
        self.assertEqual(self.h.calls, [])

    def test_explicit_resume_while_offline_does_not_restore_active_pause(self):
        self.h.script("pausar_microfono")
        self.h.set(CONNECT, "off")
        self.h.set(MUTE, "unavailable")
        self.h.script("reanudar_microfono")
        self.assertEqual(self.h.states(TIMER), "idle")
        self.assertEqual(self.h.states(PAUSE), "on")
        self.h.set(CONNECT, "on")
        self.h.set(MUTE, "on")
        self.h.script("revisar_pausa_microfono")
        self.assertEqual(self.h.states(MUTE), "off")
        self.assertEqual(self.h.states(PAUSE), "off")

    def test_unmute_failure_does_not_discard_pending_pause(self):
        self.h.script("pausar_microfono")
        self.h.fail_service = "switch.turn_off"
        with self.assertRaises(RuntimeError):
            self.h.script("reanudar_microfono")
        self.assertEqual(self.h.states(PAUSE), "on")
        self.assertEqual(self.h.states(TIMER), "idle")

    def test_guardian_waits_for_sustained_connection_failure(self):
        expression = load("automation_stark_health_guardian")["actions"][1]["if"][0]["value_template"]
        self.h.set(CONNECT, "off", age=89)
        self.assertFalse(self.h.evaluate(expression))
        self.h.set(CONNECT, "unavailable", age=90)
        self.assertTrue(self.h.evaluate(expression))
        self.h.set(CONNECT, "on", age=120)
        self.assertFalse(self.h.evaluate(expression))

    def test_guardian_missing_entities_do_not_trigger_recovery(self):
        guardian = load("automation_stark_health_guardian")
        self.h.states.clear()
        self.assertFalse(self.h.evaluate(guardian["actions"][1]["if"][0]["value_template"]))

    def test_backup_warning_clears_only_for_a_new_successful_backup(self):
        expression = load("automation_stark_resolved_alerts")["actions"][2]["if"][0]["value_template"]
        def trigger(old, new):
            return SimpleNamespace(id="backup", from_state=SimpleNamespace(state=old), to_state=SimpleNamespace(state=new))
        old, new = "2026-11-16T02:00:00+00:00", "2026-11-29T02:00:00+00:00"
        self.assertFalse(self.h.evaluate(expression, trigger=trigger("unavailable", old)))
        self.assertFalse(self.h.evaluate(expression, trigger=trigger(old, old)))
        self.assertTrue(self.h.evaluate(expression, trigger=trigger(old, new)))


if __name__ == "__main__":
    unittest.main()
