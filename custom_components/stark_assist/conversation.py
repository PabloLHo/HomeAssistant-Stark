"""Keep provider exceptions intact so their actual HTTP codes can be handled."""
import asyncio
from dataclasses import replace
from time import monotonic
from homeassistant.components import conversation
from homeassistant.helpers import intent
from .const import DOMAIN, PROVIDERS
from .policy import PROFILES, spoken_failure


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([StarkConversation(profile, hass.data[DOMAIN]) for profile in PROVIDERS])


class StarkConversation(conversation.ConversationEntity):
    _attr_should_poll = False
    _attr_supported_features = conversation.ConversationEntityFeature.CONTROL
    _attr_supports_streaming = False

    def __init__(self, profile, coordinator):
        self.profile = profile
        self.coordinator = coordinator
        self.entity_id = "conversation.stark_" + profile
        self._attr_unique_id = "stark_assist_" + profile
        self._attr_name = PROFILES[profile][0] + " fiable"

    @property
    def supported_languages(self):
        return "*"

    async def async_process(self, user_input):
        """Delegate exactly once; never replay a command after a provider failure."""
        state = self.coordinator.engines[self.profile]
        if self.hass.states.is_state("input_boolean.stark_forzar_local", "on"):
            return await self._blocked_response(user_input, -2)
        if state.blocked():
            return await self._blocked_response(user_input, state.code or -1)
        provider = conversation.async_get_agent(self.hass, PROVIDERS[self.profile])
        if provider is None:
            code = self.coordinator.failed(self.profile, 404)
            return self._failure(user_input, code)
        timeout_state = self.hass.states.get("input_number.stark_tiempo_maximo_ia")
        try:
            timeout = min(60, max(5, float(timeout_state.state))) if timeout_state else 25
        except (ValueError, TypeError):
            timeout = 25
        try:
            async with asyncio.timeout(timeout):
                async with self.coordinator.semaphore:
                    if state.blocked():
                        return await self._blocked_response(user_input, state.code or -1)
                    started = monotonic()
                    provider.async_set_context(user_input.context)
                    result = await provider.internal_async_process(replace(user_input, agent_id=PROVIDERS[self.profile]))
                    if result.response.response_type == intent.IntentResponseType.ERROR:
                        # Provider-defined intent errors can contain useful service text,
                        # but never assume that an action did not already run.
                        raw = result.response.as_dict()
                        from .policy import classify
                        error = RuntimeError(str(raw))
                        if classify(error) == -1:
                            self.coordinator.succeeded(self.profile, monotonic() - started)
                            return result
                        code = self.coordinator.failed(self.profile, error)
                        return self._failure(user_input, code)
                    self.coordinator.succeeded(self.profile, monotonic() - started)
                    return result
        except Exception as error:
            code = self.coordinator.failed(self.profile, error)
            return self._failure(user_input, code)

    async def _blocked_response(self, user_input, code):
        # No cloud call has run in this turn, so trying a local command is safe.
        local = conversation.async_get_agent(self.hass)
        if local is not None:
            try:
                async with asyncio.timeout(5):
                    result = await local.async_process(replace(user_input, agent_id=conversation.HOME_ASSISTANT_AGENT))
                if result.response.response_type != intent.IntentResponseType.ERROR:
                    return result
            except Exception:
                pass
        return self._failure(user_input, code, blocked=True)

    def _failure(self, user_input, code, blocked=False):
        response = intent.IntentResponse(language=user_input.language)
        response.response_type = intent.IntentResponseType.QUERY_ANSWER
        response.async_set_speech(spoken_failure(self.profile, code, blocked))
        # Start a clean turn after a failed provider request. Never claim an action succeeded.
        return conversation.ConversationResult(response=response, conversation_id=None, continue_conversation=False)
