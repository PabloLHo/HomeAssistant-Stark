import importlib.util
from pathlib import Path
import sys
import unittest

path = Path(__file__).parents[1] / "custom_components/stark_assist/policy.py"
spec = importlib.util.spec_from_file_location("stark_policy", path)
policy = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = policy
spec.loader.exec_module(policy)


class PolicyTests(unittest.TestCase):
    def test_sdk_error_cause_is_not_lost(self):
        class APIError(Exception):
            code = 503
        wrapped = RuntimeError("Error talking to Google Generative AI")
        wrapped.__cause__ = APIError("Service unavailable")
        self.assertEqual(policy.classify(wrapped), 503)

    def test_distinct_status_codes(self):
        for code in [400, 401, 403, 404, 408, 429, 500, 502, 503, 504]:
            with self.subTest(code=code):
                self.assertEqual(policy.classify(RuntimeError(f"HTTP {code}: redacted")), code)

    def test_model_and_timeout_messages(self):
        self.assertEqual(policy.classify(TimeoutError()), 408)
        self.assertEqual(policy.classify(ConnectionError()), 0)
        self.assertIn("modelo", policy.spoken_failure("friday", 404).lower())
        self.assertIn("saturado", policy.spoken_failure("jarvis", 503).lower())
        self.assertNotIn("404", policy.spoken_failure("friday", 404))

    def test_device_not_found_is_not_a_model_outage(self):
        self.assertEqual(policy.classify(RuntimeError("entity not_found")), -1)

    def test_circuit_expires_without_replaying_a_request(self):
        state = policy.EngineState()
        state.fail(503, "2026-11-16T16:00:00Z", now=100)
        self.assertTrue(state.blocked(now=129))
        self.assertFalse(state.blocked(now=130))
        self.assertEqual(state.failures, 1)
        state.succeed(1.2319, "2026-11-16T16:01:00Z")
        self.assertEqual(state.status, "operativo")
        self.assertEqual(state.last_error_code, 503)
        self.assertEqual(state.latency, 1.232)


if __name__ == "__main__":
    unittest.main()
