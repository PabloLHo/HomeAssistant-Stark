"""Exercise routing and duplicate-action prevention with a controlled provider."""
import asyncio
from dataclasses import dataclass
from enum import Enum
import importlib
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace
import unittest

components = ModuleType("homeassistant.components")
conversation = ModuleType("homeassistant.components.conversation")
intent = ModuleType("homeassistant.helpers.intent")
providers = {}

class ResponseType(Enum):
    ERROR = "error"
    QUERY_ANSWER = "query_answer"
    ACTION_DONE = "action_done"

class Response:
    def __init__(self, language="es"):
        self.response_type = ResponseType.QUERY_ANSWER
        self.speech = ""
    def async_set_speech(self, text):
        self.speech = text
    def as_dict(self):
        return {"response_type": self.response_type.value, "speech": self.speech}

@dataclass
class Result:
    response: Response
    conversation_id: str | None = None
    continue_conversation: bool = False

@dataclass
class Input:
    text: str = "Cuéntame algo"
    agent_id: str = "conversation.stark_jarvis"
    language: str = "es"
    context: object = None
    conversation_id: str | None = "session-1"

conversation.ConversationEntity = type("ConversationEntity", (), {})
conversation.ConversationEntityFeature = SimpleNamespace(CONTROL=1)
conversation.ConversationResult = Result
conversation.HOME_ASSISTANT_AGENT = "home_assistant"
conversation.async_get_agent = lambda hass, agent_id=None: providers.get(agent_id or "home_assistant")
components.conversation = conversation
intent.IntentResponse = Response
intent.IntentResponseType = ResponseType
helpers = ModuleType("homeassistant.helpers")
helpers.intent = intent
homeassistant = ModuleType("homeassistant")
homeassistant.components = components
homeassistant.helpers = helpers
for module in [homeassistant, components, conversation, helpers, intent]:
    sys.modules[module.__name__] = module
package = ModuleType("stark_router_test")
package.__path__ = [str(Path(__file__).parents[1] / "custom_components/stark_assist")]
sys.modules[package.__name__] = package
router = importlib.import_module("stark_router_test.conversation")
policy = importlib.import_module("stark_router_test.policy")

class Coordinator:
    def __init__(self):
        self.engines = {"jarvis": policy.EngineState(), "friday": policy.EngineState()}
        self.semaphore = asyncio.Semaphore(2)
    def failed(self, profile, error):
        code = policy.classify(error)
        self.engines[profile].fail(code, "test")
        return code
    def succeeded(self, profile, latency):
        self.engines[profile].succeed(latency, "test")

class Provider:
    def __init__(self, error=None, response=None):
        self.error, self.response, self.calls, self.last_input = error, response, 0, None
    def async_set_context(self, context):
        pass
    async def internal_async_process(self, user_input):
        self.calls += 1
        self.last_input = user_input
        if self.error:
            raise self.error
        return self.response or Result(Response(), "kept-session")

class RouterTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        providers.clear()
        self.coordinator = Coordinator()
        self.agent = router.StarkConversation("jarvis", self.coordinator)
        self.agent.hass = SimpleNamespace(states=SimpleNamespace(get=lambda key: None, is_state=lambda *args: False))

    async def test_real_exception_chain_and_no_replay(self):
        class SDKError(Exception):
            code = 503
        error = RuntimeError("Generic HA provider failure")
        error.__cause__ = SDKError("unavailable")
        provider = providers["conversation.google_ai_conversation"] = Provider(error)
        response = await self.agent.async_process(Input())
        self.assertIn("saturado", response.response.speech)
        self.assertEqual(provider.calls, 1)
        await self.agent.async_process(Input())
        self.assertEqual(provider.calls, 1)

    async def test_missing_model_has_its_own_response(self):
        class SDKError(Exception):
            code = 404
        providers["conversation.google_ai_conversation"] = Provider(SDKError())
        result = await self.agent.async_process(Input())
        self.assertIn("modelo", result.response.speech)
        self.assertIsNone(result.conversation_id)

    async def test_success_preserves_provider_session_and_original_input(self):
        provider = providers["conversation.google_ai_conversation"] = Provider()
        original = Input()
        result = await self.agent.async_process(original)
        self.assertEqual(result.conversation_id, "kept-session")
        self.assertEqual(original.agent_id, "conversation.stark_jarvis")
        self.assertEqual(provider.last_input.agent_id, "conversation.google_ai_conversation")

    async def test_device_error_is_not_treated_as_gemini_outage(self):
        response = Response()
        response.response_type = ResponseType.ERROR
        response.speech = "No existe ese dispositivo"
        providers["conversation.google_ai_conversation"] = Provider(response=Result(response))
        result = await self.agent.async_process(Input())
        self.assertIs(result.response, response)
        self.assertEqual(self.coordinator.engines["jarvis"].status, "operativo")

    async def test_cancellation_is_not_swallowed_or_retried(self):
        provider = providers["conversation.google_ai_conversation"] = Provider(asyncio.CancelledError())
        with self.assertRaises(asyncio.CancelledError):
            await self.agent.async_process(Input())
        self.assertEqual(provider.calls, 1)
        self.assertEqual(self.coordinator.engines["jarvis"].failures, 0)

    async def test_pure_handoff_switches_assistant_without_calling_gemini(self):
        calls = []
        async def async_call(domain, service, data):
            calls.append((domain, service, data))
        self.agent.hass = SimpleNamespace(
            states=SimpleNamespace(get=lambda key: None, is_state=lambda *args: False),
            services=SimpleNamespace(async_call=async_call),
            async_create_task=lambda coro: asyncio.create_task(coro),
        )
        jarvis_provider = providers["conversation.google_ai_conversation"] = Provider()
        result = await self.agent.async_process(Input(text="¿Me puedes pasar con Friday por favor?"))
        await asyncio.sleep(0)
        self.assertIn("Friday", result.response.speech)
        self.assertEqual(jarvis_provider.calls, 0)
        self.assertEqual(calls, [("script", "turn_on", {
            "entity_id": "script.stark_cambiar_asistente",
            "variables": {"asistente": "friday", "abrir_conversacion": True, "esperar_turno": True},
        })])

    async def test_inline_delegation_routes_to_target_and_schedules_switch(self):
        calls = []
        async def async_call(domain, service, data):
            calls.append((domain, service, data))
        self.agent.hass = SimpleNamespace(
            states=SimpleNamespace(get=lambda key: None, is_state=lambda *args: False),
            services=SimpleNamespace(async_call=async_call),
            async_create_task=lambda coro: asyncio.create_task(coro),
        )
        jarvis_provider = providers["conversation.google_ai_conversation"] = Provider()
        friday_provider = providers["conversation.gemini_friday"] = Provider()
        await self.agent.async_process(Input(text="Friday, cuéntame un chiste"))
        await asyncio.sleep(0)
        self.assertEqual(jarvis_provider.calls, 0)
        self.assertEqual(friday_provider.calls, 1)
        self.assertEqual(friday_provider.last_input.text, "cuéntame un chiste")
        self.assertEqual(friday_provider.last_input.agent_id, "conversation.gemini_friday")
        self.assertEqual(calls, [("script", "turn_on", {
            "entity_id": "script.stark_cambiar_asistente",
            "variables": {"asistente": "friday", "abrir_conversacion": False, "esperar_turno": True},
        })])

if __name__ == "__main__":
    unittest.main()
