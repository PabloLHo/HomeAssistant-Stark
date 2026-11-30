from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.core import callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_state_change_event
from .const import DOMAIN, SIGNAL
from .policy import PROFILES


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([StarkSensor(hass.data[DOMAIN], kind) for kind in ["estado", "latencia", "fallos", "ultimo_fallo"]])


class StarkSensor(SensorEntity):
    _attr_should_poll = False
    _attr_icon = "mdi:brain"

    def __init__(self, coordinator, kind):
        self.coordinator, self.kind = coordinator, kind
        names = {"estado": "Stark Estado Gemini", "latencia": "Stark Latencia Gemini", "fallos": "Stark Fallos Gemini", "ultimo_fallo": "Stark Ultimo fallo IA"}
        self._attr_name = names[kind]
        self._attr_unique_id = "stark_" + kind
        self.entity_id = {"estado": "sensor.stark_estado_gemini", "latencia": "sensor.stark_latencia_gemini", "fallos": "sensor.stark_fallos_gemini", "ultimo_fallo": "sensor.stark_ultimo_fallo_ia"}[kind]
        if kind == "latencia":
            self._attr_native_unit_of_measurement = "s"
            self._attr_state_class = SensorStateClass.MEASUREMENT
        elif kind == "fallos":
            self._attr_state_class = SensorStateClass.TOTAL_INCREASING

    @callback
    def _handle_state_change(self, _event=None):
        self.async_write_ha_state()

    async def async_added_to_hass(self):
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL, self._handle_state_change))
        self.async_on_remove(async_track_state_change_event(self.hass, ["input_select.ia_activa_tablet"], self._handle_state_change))

    def selected(self):
        active = self.hass.states.get("input_select.ia_activa_tablet")
        profile = active.state if active and active.state in PROFILES else "jarvis"
        return self.coordinator.engines[profile]

    @property
    def native_value(self):
        selected = self.selected()
        if self.kind == "estado":
            return selected.status
        if self.kind == "latencia":
            return selected.latency
        if self.kind == "fallos":
            return sum(s.failures for s in self.coordinator.engines.values())
        errors = [s for s in self.coordinator.engines.values() if s.last_error_at]
        latest = max(errors, key=lambda s: s.last_error_at) if errors else None
        return str(latest.last_error_code) if latest else "Sin fallos"

    @property
    def extra_state_attributes(self):
        return {"profiles": {key: state.as_dict() for key, state in self.coordinator.engines.items()}, "metric_scope": "Sólo consultas al motor Gemini, sin STT ni reproducción de voz"}
