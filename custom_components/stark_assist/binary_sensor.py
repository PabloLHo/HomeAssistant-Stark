from homeassistant.components.binary_sensor import BinarySensorEntity, BinarySensorDeviceClass
from homeassistant.core import callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_state_change_event
from .const import DOMAIN, SIGNAL


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([StarkEngineConnectivity(hass.data[DOMAIN])])


class StarkEngineConnectivity(BinarySensorEntity):
    _attr_name = "Stark Gemini disponible"
    _attr_unique_id = "stark_gemini_disponible"
    _attr_device_class = BinarySensorDeviceClass.CONNECTIVITY
    _attr_should_poll = False

    def __init__(self, coordinator):
        self.coordinator = coordinator
        self.entity_id = "binary_sensor.stark_gemini_disponible"

    @callback
    def _handle_state_change(self, _event=None):
        self.async_write_ha_state()

    async def async_added_to_hass(self):
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL, self._handle_state_change))
        self.async_on_remove(async_track_state_change_event(self.hass, ["input_select.ia_activa_tablet"], self._handle_state_change))

    @property
    def is_on(self):
        active = self.hass.states.get("input_select.ia_activa_tablet")
        profile = active.state if active and active.state in self.coordinator.engines else "jarvis"
        state = self.coordinator.engines[profile]
        if state.status in ("sin_comprobar", "pendiente_prueba"):
            return None
        return state.status == "operativo"
