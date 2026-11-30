"""Resilient voice routing without credentials or patches to HA/Gemini internals."""
import asyncio
from datetime import timedelta
from homeassistant.components import conversation as ha_conversation
from homeassistant.const import Platform
from homeassistant.core import SupportsResponse, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.service import async_register_admin_service
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util
from .const import DOMAIN, PROVIDERS, SIGNAL
from .policy import EngineState, PROFILES, classify, spoken_failure

PLATFORMS = [Platform.CONVERSATION, Platform.SENSOR, Platform.BINARY_SENSOR]


class StarkCoordinator:
    def __init__(self, hass):
        self.hass = hass
        self.engines = {profile: EngineState() for profile in PROVIDERS}
        self.store = Store(hass, 1, DOMAIN + ".health")
        self.semaphore = asyncio.Semaphore(2)
        self.probing = False

    async def load(self):
        saved = await self.store.async_load() or {}
        for profile, data in saved.items():
            if profile in self.engines:
                self.engines[profile] = EngineState(**{k: v for k, v in data.items() if k in EngineState.__dataclass_fields__})

    @callback
    def changed(self):
        async_dispatcher_send(self.hass, SIGNAL)
        self.store.async_delay_save(lambda: {k: v.as_dict() for k, v in self.engines.items()}, 2)

    def failed(self, profile, error):
        code = classify(error)
        state = self.engines[profile]
        previous = state.code
        state.fail(code, dt_util.utcnow().isoformat())
        self.changed()
        self.hass.bus.async_fire("stark_assist_engine", {"profile": profile, "status": state.status, "code": code, "success": False})
        if previous != code:
            self.hass.async_create_task(self.hass.services.async_call("persistent_notification", "create", {
                "notification_id": "stark_assist_" + profile,
                "title": PROFILES[profile][0] + ": servicio de IA",
                "message": spoken_failure(profile, code) + " Detalle y comprobación en el panel Sistema Stark.",
            }))
        return code

    def succeeded(self, profile, latency):
        had_error = self.engines[profile].code is not None
        self.engines[profile].succeed(latency, dt_util.utcnow().isoformat())
        self.changed()
        if had_error:
            self.hass.async_create_task(self.hass.services.async_call("persistent_notification", "dismiss", {"notification_id": "stark_assist_" + profile}))
        self.hass.bus.async_fire("stark_assist_engine", {"profile": profile, "status": "operativo", "success": True})

    async def check(self, profiles=None):
        """Read model metadata, never run tools or paid text-generation probes."""
        results = {}
        model_checks = {}
        for profile in profiles or PROVIDERS:
            provider = ha_conversation.async_get_agent(self.hass, PROVIDERS[profile])
            if provider is None:
                self.failed(profile, 404)
                results[profile] = {"accessible": False, "reason": "Agente no disponible"}
                continue
            try:
                model = provider.subentry.data.get("chat_model")
                if not model:
                    from homeassistant.components.google_generative_ai_conversation.const import RECOMMENDED_CHAT_MODEL
                    model = RECOMMENDED_CHAT_MODEL
                cache_key = (provider.entry.entry_id, model)
                if cache_key not in model_checks:
                    async with asyncio.timeout(8):
                        await provider.entry.runtime_data.aio.models.get(model=model)
                    model_checks[cache_key] = True
                state = self.engines[profile]
                state.retry_at = 0
                state.checked_at = dt_util.utcnow().isoformat()
                if state.status != "operativo":
                    state.status = "pendiente_prueba"
                results[profile] = {"accessible": True, "model": model, "generation_verified": state.status == "operativo"}
            except Exception as error:
                code = self.failed(profile, error)
                results[profile] = {"accessible": False, "code": code, "reason": self.engines[profile].status}
        self.changed()
        return results

    async def periodic_check(self, _now):
        if self.probing:
            return
        due = [k for k, v in self.engines.items() if v.code is not None and v.status != "pendiente_prueba" and not v.blocked()]
        if not due:
            return
        self.probing = True
        try:
            await self.check(due)
        finally:
            self.probing = False


async def async_setup_entry(hass, entry):
    coordinator = StarkCoordinator(hass)
    await coordinator.load()
    hass.data[DOMAIN] = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    async def check_service(call):
        return {"engines": await coordinator.check()}

    async def reset_service(call):
        for state in coordinator.engines.values():
            state.retry_at = 0
            state.status = "pendiente_prueba"
        coordinator.changed()

    async def self_test_service(call):
        from .policy import classify, spoken_failure
        return {"checks": [{"code": code, "classified": classify(code), "speech": spoken_failure("jarvis", code)} for code in [400, 401, 403, 404, 408, 429, 500, 502, 503, 504, 0]], "providers": {p: ha_conversation.async_get_agent(hass, entity) is not None for p, entity in PROVIDERS.items()}}

    async_register_admin_service(hass, DOMAIN, "check_engine", check_service, supports_response=SupportsResponse.OPTIONAL)
    async_register_admin_service(hass, DOMAIN, "reset_engine", reset_service)
    async_register_admin_service(hass, DOMAIN, "self_test", self_test_service, supports_response=SupportsResponse.ONLY)
    entry.async_on_unload(async_track_time_interval(hass, coordinator.periodic_check, timedelta(seconds=60)))
    return True


async def async_unload_entry(hass, entry):
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    for service in ("check_engine", "reset_engine", "self_test"):
        hass.services.async_remove(DOMAIN, service)
    hass.data.pop(DOMAIN, None)
    return True
