/* Minimalist architectural multi-device Lovelace panel: Wall Panel (with calm 3D plan), Mobile & Admin. */
const HOUSE_TABLET = 'vaca_samsung_smt515_4928';
const HOUSE_UNKNOWN = new Set(['unknown', 'unavailable', 'none', 'None', '']);
const houseEscape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const capFirst = value => value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
const HOUSE_PROFILES = {jarvis:'Jarvis',friday:'Friday'};
const HOUSE_AI_META = {
  jarvis: {
    code: 'J.A.R.V.I.S.',
    role: 'Matriz dorada',
    tone: 'Formal · Sereno',
  },
  friday: {
    code: 'F.R.I.D.A.Y.',
    role: 'Interfaz táctica',
    tone: 'Ágil · Directa',
  },
};
function houseAiSvg(id, size = 24) {
  if (id === 'friday') {
    return `<svg class="ai-svg ai-svg-friday" width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M9 5H5v4M27 5h4v4M31 27v4h-4M9 31H5v-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".82"/>
      <polygon points="18,6.5 29.5,18 18,29.5 6.5,18" stroke="currentColor" stroke-width="1.25" opacity=".55"/>
      <path d="M12.5 14.5L18 10l5.5 4.5M12.5 21.5L18 26l5.5-4.5" stroke="var(--ai-hot)" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
      <polygon points="18,14 22,18 18,22 14,18" fill="var(--ai-hot)"/>
    </svg>`;
  }
  return `<svg class="ai-svg ai-svg-jarvis" width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="13.5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="14 5 7 5" opacity=".82"/>
    <circle cx="18" cy="18" r="8.8" stroke="var(--ai-hot)" stroke-width="1.25" stroke-dasharray="11 4" opacity=".9"/>
    <path d="M18 2.5v3.2M18 30.3v3.2M2.5 18h3.2M30.3 18h3.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" opacity=".7"/>
    <circle cx="18" cy="18" r="3.4" fill="var(--ai-hot)"/>
  </svg>`;
}
const HOUSE_WEATHER = {'clear-night':'Noche despejada',cloudy:'Nublado',fog:'Niebla',hail:'Granizo',lightning:'Tormenta','lightning-rainy':'Tormenta con lluvia',partlycloudy:'Parcialmente nuboso',pouring:'Lluvia intensa',rainy:'Lluvia',snowy:'Nieve','snowy-rainy':'Aguanieve',sunny:'Soleado',windy:'Ventoso','windy-variant':'Nuboso y ventoso',exceptional:'Condiciones excepcionales'};
const HOUSE_WEATHER_ICONS = {'clear-night':'weather-night',cloudy:'weather-cloudy',fog:'weather-fog',hail:'weather-hail',lightning:'weather-lightning','lightning-rainy':'weather-lightning-rainy',partlycloudy:'weather-partly-cloudy',pouring:'weather-pouring',rainy:'weather-rainy',snowy:'weather-snowy','snowy-rainy':'weather-snowy-rainy',sunny:'weather-sunny',windy:'weather-windy','windy-variant':'weather-windy-variant'};
const HOUSE_SENSOR_CLASSES = new Set(['temperature','humidity','illuminance','power','energy','carbon_dioxide','carbon_monoxide','pm25','volatile_organic_compounds']);
const HVAC_LABELS = {off:'Apagado',heat:'Calor',cool:'Frío',heat_cool:'Auto',auto:'Auto',dry:'Seco',fan_only:'Ventilación'};
const HOUSE_AREA_DEFAULTS = [
  {area_id:'salon',name:'Salón / Entrada',short:'Salón',icon:'mdi:sofa'},
  {area_id:'cocina',name:'Cocina',short:'Cocina',icon:'mdi:stove'},
  {area_id:'dormitorio',name:'Dormitorio',short:'Dormitorio',icon:'mdi:bed'},
  {area_id:'bano',name:'Baño',short:'Baño',icon:'mdi:shower'},
];
const FLOORPLAN_CAMERAS = {
  overview: {position:[4.2, 9.6, 7.2], target:[0.0, 0.0, 0.15], zoom:1},
  expanded: {position:[3.5, 8.2, 6.0], target:[0.0, 0.0, 0.1], zoom:1},
  mobileOverview: {position:[6.2, 14.0, 10.5], target:[0.0, 0.0, 0.1], zoom:1},
  top: {position:[0.0, 11.2, 0.35], target:[0.0, 0.0, 0.0], zoom:1},
};
const FLOORPLAN_ROOM_GEOMETRY = {
  salon: {
    light:[-2.2, 1.15, 1.45],
    plug:[-3.6, 0.75, 0.95],
    zone:[[-4.6, 0.0, -0.15], [1.55, 0.0, -0.15], [1.55, 0.0, 3.05], [-4.6, 0.0, 3.05]],
  },
  cocina: {
    light:[-1.6, 1.2, -1.65],
    plug:[-2.8, 0.95, -2.5],
    zone:[[-4.6, 0.0, -3.05], [1.55, 0.0, -3.05], [1.55, 0.0, -0.18], [-4.6, 0.0, -0.18]],
  },
  dormitorio: {
    light:[3.1, 1.2, -1.1],
    plug:[4.1, 0.7, -2.3],
    zone:[[1.68, 0.0, -3.05], [4.6, 0.0, -3.05], [4.6, 0.0, 1.25], [1.68, 0.0, 1.25]],
  },
  bano: {
    light:[3.1, 1.15, 2.2],
    plug:[2.2, 0.85, 2.75],
    zone:[[1.68, 0.0, 1.38], [4.6, 0.0, 1.38], [4.6, 0.0, 3.05], [1.68, 0.0, 3.05]],
  },
};

function resolveRoomFrom3DHit(objectName, point) {
  const name = String(objectName || '').toLowerCase();
  if (name.startsWith('salon_') || name === 'panel_pared' || name === 'umbral_entrada') return 'salon';
  if (name.startsWith('cocina_') || name.startsWith('mesa_') || name.startsWith('silla_') || name.includes('ventana_cocina')) return 'cocina';
  if (name.startsWith('dormitorio_') || name.includes('ventana_dormitorio')) return 'dormitorio';
  if (name.startsWith('bano_') || name === 'tabique_bano') return 'bano';
  if (point && Number.isFinite(point.x) && Number.isFinite(point.z)) {
    if (point.x < 1.62) return point.z >= -0.17 ? 'salon' : 'cocina';
    return point.z < 1.34 ? 'dormitorio' : 'bano';
  }
  return '';
}

class HouseholdPanel extends HTMLElement {
  static getStubConfig() { return {experience:'tablet'}; }
  constructor() {
    super();
    this.attachShadow({mode:'open'});
    this.pending = new Set();
    this.message = '';
    this.automationFilter = 'all';
    this.modal = null;
    this.selectedRoom = 'salon';
    this.planView = 'overview';
    this.planExpanded = false;
    this.floorplanEl = null;
    this.floorplanConfigSig = '';
    this.todoItems = null;
    this.todoSignature = '';
    this.todoLoading = false;
    this.hourlyForecast = null;
    this.forecastFetchedAt = 0;
    this.drafts = {todo:'',note:'',announce:''};
    this.shadowRoot.addEventListener('click', event => this.onClick(event));
    this.shadowRoot.addEventListener('input', event => this.onInput(event));
    this.shadowRoot.addEventListener('change', event => this.onChange(event));
    this.shadowRoot.addEventListener('keydown', event => this.onKeydown(event));
    this.shadowRoot.addEventListener('household-room-select', event => {
      const roomId = event.detail?.roomId;
      if (roomId) this.selectRoomCalmly(roomId);
    });
  }
  setConfig(config) {
    if (!['tablet','mobile','admin'].includes(config.experience || 'tablet')) throw new Error('experience must be tablet, mobile or admin');
    this.config = {house_mode_entity:'input_select.stark_modo_casa',rhythm_entity:'input_select.stark_ritmo_casa',...config};
    this.render();
  }
  usesLive3D() {
    const exp = this.config?.experience || 'tablet';
    const screen = this.config?.screen || 'inicio';
    return (exp === 'tablet' && screen === 'inicio') || (exp === 'mobile' && screen === 'plano');
  }
  relevantIds(hass) {
    const exp = this.config?.experience || 'tablet';
    const fixed = [
      this.config?.house_mode_entity || 'input_select.stark_modo_casa',
      this.config?.rhythm_entity || 'input_select.stark_ritmo_casa',
      'input_select.ia_activa_tablet',
      'input_select.stark_modo_pantalla',
      'input_boolean.stark_forzar_local',
      'input_boolean.stark_pausa_microfono',
      'input_boolean.stark_modo_privacidad',
      'input_text.stark_privacidad_previa',
      'input_boolean.stark_briefing_matinal',
      'input_boolean.stark_horario_nocturno',
      'input_boolean.stark_hud_manual',
      'input_text.stark_nota_hogar',
      'input_text.stark_wifi_invitados',
      'binary_sensor.stark_horario_noche',
      'binary_sensor.stark_copia_externa_atrasada',
      'sensor.stark_estado_gemini',
      'weather.casa',
      'sun.sun',
      'todo.lista_de_la_compra',
      'timer.stark_cocina',
      'timer.stark_privacidad',
      'timer.stark_microfono',
      'timer.stark_pantalla_activa',
      'timer.stark_inactividad',
      'timer.stark_sueno_pantalla',
      `binary_sensor.${HOUSE_TABLET}_connected`,
      `binary_sensor.${HOUSE_TABLET}_motion`,
      `assist_satellite.${HOUSE_TABLET}`,
      `switch.${HOUSE_TABLET}_mute`,
      `switch.${HOUSE_TABLET}_screen`,
      `number.${HOUSE_TABLET}_screen_brightness`,
      `select.${HOUSE_TABLET}_wake_word`,
      `select.${HOUSE_TABLET}_wake_word_sound`,
      `select.${HOUSE_TABLET}_motion_detection`,
      `select.${HOUSE_TABLET}_noise_suppression_level`,
      `sensor.${HOUSE_TABLET}_app_version`,
      `select.${HOUSE_TABLET}_assistant`,
      `sensor.${HOUSE_TABLET}_battery`,
      `binary_sensor.${HOUSE_TABLET}_battery_charging`,
      `sensor.${HOUSE_TABLET}_current_path`,
    ];
    if (exp === 'admin') {
      fixed.push(
        'input_number.stark_brillo_dia',
        'input_number.stark_brillo_noche',
        'input_number.stark_brillo_reposo',
        'input_number.stark_volumen_dia',
        'input_number.stark_volumen_noche',
        'input_number.stark_inactividad',
        'input_number.stark_apagado_pantalla',
        'input_number.stark_tiempo_maximo_ia',
        'input_datetime.stark_noche_inicio',
        'input_datetime.stark_noche_fin',
        'input_datetime.stark_recuperacion_vaca',
      );
    }
    const set = new Set(fixed);
    for (const [id, st] of Object.entries(hass.states)) {
      if (id.startsWith('person.') || (exp === 'admin' ? id.startsWith('script.') : id.startsWith('script.stark_'))) set.add(id);
      else if (id.startsWith('light.') || id.startsWith('climate.') || id.startsWith('cover.') || id.startsWith('fan.')) set.add(id);
      else if (id.startsWith('switch.') && !id.startsWith(`switch.${HOUSE_TABLET}_`)) set.add(id);
      else if (id.startsWith('sensor.') && HOUSE_SENSOR_CLASSES.has(st.attributes?.device_class) && !id.startsWith('sensor.stark_')) set.add(id);
      else if (exp === 'admin' && (id.startsWith('automation.') || id.startsWith('update.') || id.startsWith('sensor.backup_') || id === 'input_datetime.stark_ultima_copia_externa')) set.add(id);
    }
    return [...set].filter(id => hass.states[id]).sort();
  }
  set hass(hass) {
    this._hass = hass;
    if (this.floorplanEl) this.floorplanEl.hass = hass;
    const ids = this.relevantIds(hass);
    const statesSnap = ids.map(id => {
      const s = hass.states[id];
      return [id, s.state, s.last_updated, id === 'sensor.stark_estado_gemini' ? s.attributes?.profiles : s.attributes?.finishes_at || s.attributes?.temperature || s.attributes?.brightness || s.attributes?.current_temperature || ''];
    });
    const areasKey = Object.values(hass.areas || {}).map(a => [a.area_id,a.name,a.icon,a.temperature_entity_id]);
    const assignments = ids.map(id => {
      const entry = hass.entities?.[id];
      return entry ? [id,entry.area_id,hass.devices?.[entry.device_id]?.area_id,entry.disabled_by,entry.labels] : null;
    });
    const fingerprint = JSON.stringify([
      hass.user?.id, hass.user?.is_admin, hass.connection?.connected, areasKey, assignments, Object.keys(hass.panels || {}).sort(), statesSnap,
    ]);
    const todoSig = hass.states['todo.lista_de_la_compra'] ? `${hass.states['todo.lista_de_la_compra'].state}:${hass.states['todo.lista_de_la_compra'].last_updated}` : '';
    const screen = this.config?.screen || 'inicio';
    if ((this.config?.experience === 'tablet' && screen === 'inicio' || screen === 'diario') && todoSig && todoSig !== this.todoSignature && !this.todoLoading) {
      this.todoSignature = todoSig;
      this.refreshTodoItems();
    }
    const showsForecast = screen === 'clima' || screen === 'datos' || (this.config?.experience === 'tablet' && screen === 'inicio');
    if (showsForecast && hass.states['weather.casa'] && Date.now() - this.forecastFetchedAt > 900000) {
      this.forecastFetchedAt = Date.now();
      this.refreshForecast();
    }
    if (fingerprint !== this.fingerprint) {
      this.fingerprint = fingerprint;
      this.syncTimerTicker();
      this.render();
    }
  }
  get hass() { return this._hass; }
  connectedCallback() {
    this.clock = setInterval(() => this.updateClockOnly(), 30000);
    this.syncTimerTicker();
    if (this._hass && this.config && this.usesLive3D()) {
      const host = this.shadowRoot?.querySelector('[data-3d-host]');
      if (host && !this.floorplanEl) this.ensureFloorplanMounted(host, this.householdSnapshot());
    }
  }
  disconnectedCallback() {
    clearInterval(this.clock);
    clearInterval(this.timerTick);
  }
  hasActiveTimer() {
    return ['timer.stark_cocina','timer.stark_privacidad','timer.stark_microfono'].some(id => this.value(id,'') === 'active');
  }
  syncTimerTicker() {
    const active = this.hasActiveTimer();
    if (active && !this.timerTick) this.timerTick = setInterval(() => this.updateTimerReadouts(), 1000);
    else if (!active && this.timerTick) { clearInterval(this.timerTick); this.timerTick = null; }
  }
  updateClockOnly() {
    if (!this.shadowRoot) return;
    const now = new Date();
    const tz = this._hass?.config?.time_zone || 'Europe/Madrid';
    const timeStr = new Intl.DateTimeFormat('es-ES', {timeZone:tz, hour:'2-digit', minute:'2-digit'}).format(now);
    const dateStr = capFirst(new Intl.DateTimeFormat('es-ES', {timeZone:tz, weekday:'short', day:'numeric', month:'short'}).format(now));
    for (const el of this.shadowRoot.querySelectorAll('[data-clock]')) el.textContent = timeStr;
    for (const el of this.shadowRoot.querySelectorAll('[data-date]')) el.textContent = dateStr;
  }
  timerRemaining(id) {
    const st = this.entity(id);
    if (!st || st.state !== 'active') return '';
    const finishes = st.attributes?.finishes_at;
    if (!finishes) return st.attributes?.remaining || '';
    const diff = Math.max(0, Math.round((Date.parse(finishes) - Date.now()) / 1000));
    const h = Math.floor(diff / 3600), m = Math.floor((diff % 3600) / 60), s = diff % 60;
    return h > 0 ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }
  updateTimerReadouts() {
    if (!this.shadowRoot) return;
    let stillActive = false;
    for (const el of this.shadowRoot.querySelectorAll('[data-timer-id]')) {
      const text = this.timerRemaining(el.dataset.timerId);
      if (text) { el.textContent = text; stillActive = true; }
    }
    if (!stillActive) this.syncTimerTicker();
  }
  async refreshTodoItems() {
    if (!this._hass || !this.entity('todo.lista_de_la_compra')) return;
    this.todoLoading = true;
    try {
      const res = await this._hass.callWS({type:'call_service', domain:'todo', service:'get_items', service_data:{entity_id:'todo.lista_de_la_compra', status:'needs_action'}, return_response:true});
      const items = res?.response?.['todo.lista_de_la_compra']?.items;
      if (Array.isArray(items)) { this.todoItems = items; this.render(); }
    } catch (_) {} finally { this.todoLoading = false; }
  }
  async refreshForecast() {
    if (!this._hass || !this.entity('weather.casa')) return;
    try {
      const res = await this._hass.callWS({type:'call_service', domain:'weather', service:'get_forecasts', service_data:{entity_id:'weather.casa', type:'hourly'}, return_response:true});
      const list = res?.response?.['weather.casa']?.forecast;
      if (Array.isArray(list) && list.length) {
        this.hourlyForecast = list.slice(0, 12);
        this.render();
      }
    } catch (_) {}
  }
  getCardSize() { return this.config?.experience === 'tablet' ? 10 : 12; }
  getGridOptions() { return {columns:'full',rows:'auto'}; }
  entity(id) { return this._hass?.states[id]; }
  value(id, fallback='No disponible') { const value=this.entity(id)?.state; return value == null || HOUSE_UNKNOWN.has(value) ? fallback : value; }
  available(id) { return this._hass?.connection?.connected !== false && this.entity(id) && !HOUSE_UNKNOWN.has(this.entity(id).state); }
  icon(name) { return `<ha-icon icon="mdi:${houseEscape(name)}" aria-hidden="true"></ha-icon>`; }
  tabletConnected() { return this.available(`binary_sensor.${HOUSE_TABLET}_connected`) && this.value(`binary_sensor.${HOUSE_TABLET}_connected`) === 'on'; }
  localAssistant() { return this.value('input_boolean.stark_forzar_local') === 'on'; }
  privacyActive() { return this.value('input_boolean.stark_modo_privacidad') === 'on'; }
  privacyState() {
    if (!this.privacyActive()) {
      return this.value('input_text.stark_privacidad_previa', '').includes('|') ? 'Restauración pendiente' : '';
    }
    const confirmed = this.tabletConnected()
      && this.value('timer.stark_privacidad') === 'active'
      && this.value(`switch.${HOUSE_TABLET}_mute`) === 'on'
      && this.value(`select.${HOUSE_TABLET}_motion_detection`) === 'none';
    return confirmed ? 'Privacidad activa' : 'Privacidad pendiente';
  }
  visitorsMode() { return this.value(this.config?.house_mode_entity || 'input_select.stark_modo_casa') === 'Visitas'; }
  assistantName() { return this.localAssistant() ? 'Local' : HOUSE_PROFILES[this.value('input_select.ia_activa_tablet','jarvis')] || 'Jarvis'; }
  night() { return this.value('binary_sensor.stark_horario_noche','off') === 'on'; }
  formatNumber(value, suffix='', digits=1) {
    return value != null && value !== '' && Number.isFinite(Number(value))
      ? `${Number(value).toLocaleString('es-ES',{maximumFractionDigits:digits})}${suffix}`
      : '—';
  }
  date(value, timeOnly=false) {
    if (!value || HOUSE_UNKNOWN.has(value)) return 'Sin registro';
    const date=new Date(value);
    if (!Number.isFinite(date.getTime()) || date.getFullYear()<2020) return 'Sin registro';
    return new Intl.DateTimeFormat('es-ES',{timeZone:this._hass?.config?.time_zone || 'Europe/Madrid',...(timeOnly ? {} : {day:'2-digit',month:'short'}),hour:'2-digit',minute:'2-digit'}).format(date);
  }
  /* --- Smart device classification (lights, plugs, climate, energy) --- */
  entityRegistryEntry(id) { return this._hass?.entities?.[id] || null; }
  entityDevice(id) {
    const devId = this.entityRegistryEntry(id)?.device_id;
    return devId ? this._hass?.devices?.[devId] || null : null;
  }
  entityLabels(id) {
    const entLabels = this.entityRegistryEntry(id)?.labels || [];
    const devLabels = this.entityDevice(id)?.labels || [];
    return new Set([...entLabels, ...devLabels]);
  }
  entityAreaId(id) {
    const ent = this.entityRegistryEntry(id);
    if (ent?.area_id) return ent.area_id;
    const dev = this.entityDevice(id);
    return dev?.area_id || '';
  }
  isDomesticPlug(state) {
    if (!state || !state.entity_id.startsWith('switch.')) return false;
    if (state.entity_id.startsWith(`switch.${HOUSE_TABLET}_`)) return false;
    if (this.entityRegistryEntry(state.entity_id)?.disabled_by) return false;
    const dc = state.attributes?.device_class;
    if (dc === 'outlet') return true;
    const labels = this.entityLabels(state.entity_id);
    if (labels.has('energia')) return true;
    const text = `${state.entity_id} ${state.attributes?.friendly_name || ''}`.toLowerCase();
    return /(enchufe|plug|outlet|toma|socket|regleta|cargador|smart_plug)/.test(text);
  }
  numericSensorValue(state, targetUnit = '') {
    if (!state || HOUSE_UNKNOWN.has(state.state)) return null;
    const num = Number(state.state);
    if (!Number.isFinite(num)) return null;
    const unit = String(state.attributes?.unit_of_measurement || '').toLowerCase();
    if (targetUnit === 'W' && unit === 'kw') return num * 1000;
    if (targetUnit === 'kWh' && unit === 'wh') return num / 1000;
    return num;
  }
  householdSnapshot() {
    const states = Object.values(this._hass?.states || {});
    const entitiesMap = this._hass?.entities || {};
    const devicesMap = this._hass?.devices || {};

    const powerByDevice = new Map();
    const powerSensors = [];
    const energySensors = [];
    const tempSensors = [];
    const humiditySensors = [];
    const lights = [];
    const plugs = [];
    const climates = [];

    for (const s of states) {
      const id = s.entity_id;
      if (entitiesMap[id]?.disabled_by) continue;
      if (id.startsWith('light.')) lights.push(s);
      else if (id.startsWith('climate.')) climates.push(s);
      else if (this.isDomesticPlug(s)) plugs.push(s);
      else if (id.startsWith('sensor.') && !id.startsWith('sensor.stark_')) {
        const dc = s.attributes?.device_class;
        if (dc === 'power') {
          powerSensors.push(s);
          const devId = entitiesMap[id]?.device_id;
          const watts = this.numericSensorValue(s, 'W');
          if (devId && watts != null) powerByDevice.set(devId, (powerByDevice.get(devId) || 0) + watts);
        } else if (dc === 'energy') energySensors.push(s);
        else if (dc === 'temperature') tempSensors.push(s);
        else if (dc === 'humidity') humiditySensors.push(s);
      }
    }

    const plugRecords = plugs.map(s => {
      const devId = entitiesMap[s.entity_id]?.device_id;
      const watts = devId && powerByDevice.has(devId) ? powerByDevice.get(devId) : null;
      return {state: s, entity_id: s.entity_id, name: s.attributes?.friendly_name || s.entity_id, on: s.state === 'on', watts, areaId: this.entityAreaId(s.entity_id)};
    });

    const lightRecords = lights.map(s => {
      const br = Number(s.attributes?.brightness);
      const pct = s.state === 'on' && Number.isFinite(br) ? Math.round((br / 255) * 100) : null;
      return {state: s, entity_id: s.entity_id, name: s.attributes?.friendly_name || s.entity_id, on: s.state === 'on', pct, areaId: this.entityAreaId(s.entity_id)};
    });

    // Aggregate total power & energy without double counting (prefer sensors labeled "energia" or named total/general/casa).
    const isMainMeter = s => this.entityLabels(s.entity_id).has('energia') || /(total|general|casa|hogar|principal|vivienda|grid|consumo)/.test(`${s.entity_id} ${s.attributes?.friendly_name || ''}`.toLowerCase());
    const pickSum = (list, unit) => {
      const valid = list.filter(s => this.numericSensorValue(s, unit) != null);
      if (!valid.length) return {value: null, count: 0, sensors: valid};
      const mains = valid.filter(isMainMeter);
      const chosen = mains.length ? mains : valid;
      return {value: chosen.reduce((acc, s) => acc + this.numericSensorValue(s, unit), 0), count: valid.length, sensors: valid};
    };
    const totalPower = pickSum(powerSensors, 'W');
    const totalEnergy = pickSum(energySensors, 'kWh');

    // Indoor average temperature from temperature sensors or climate current_temperature.
    const indoorTemps = [];
    for (const s of tempSensors) {
      const v = this.numericSensorValue(s);
      if (v != null) indoorTemps.push(v);
    }
    if (!indoorTemps.length) {
      for (const c of climates) {
        const v = Number(c.attributes?.current_temperature);
        if (Number.isFinite(v)) indoorTemps.push(v);
      }
    }
    const avgIndoorTemp = indoorTemps.length ? indoorTemps.reduce((a, b) => a + b, 0) / indoorTemps.length : null;

    // Areas inventory
    const rawAreas = this._hass?.areas ? Object.values(this._hass.areas) : [];
    const byId = new Map(rawAreas.map(a => [a.area_id, a]));
    const ordered = [];
    for (const def of HOUSE_AREA_DEFAULTS) {
      ordered.push(byId.get(def.area_id) ? {...def, ...byId.get(def.area_id)} : def);
      byId.delete(def.area_id);
    }
    for (const extra of byId.values()) ordered.push(extra);

    const areas = ordered.map(area => {
      const areaLights = lightRecords.filter(l => l.areaId === area.area_id);
      const areaPlugs = plugRecords.filter(p => p.areaId === area.area_id);
      const areaClimates = climates.filter(c => this.entityAreaId(c.entity_id) === area.area_id);
      const areaTempSensors = tempSensors.filter(s => this.entityAreaId(s.entity_id) === area.area_id && !HOUSE_UNKNOWN.has(s.state));
      const areaHumSensors = humiditySensors.filter(s => this.entityAreaId(s.entity_id) === area.area_id && !HOUSE_UNKNOWN.has(s.state));
      const areaPowerSensors = powerSensors.filter(s => this.entityAreaId(s.entity_id) === area.area_id && this.numericSensorValue(s, 'W') != null);
      const areaAllSensors = states.filter(s =>
        s.entity_id.startsWith('sensor.') && HOUSE_SENSOR_CLASSES.has(s.attributes?.device_class)
        && !s.entity_id.startsWith('sensor.stark_') && !HOUSE_UNKNOWN.has(s.state)
        && this.entityAreaId(s.entity_id) === area.area_id
      );

      const preferred = this.entity(area.temperature_entity_id);
      const tempState = preferred && this.numericSensorValue(preferred) != null ? preferred : areaTempSensors[0] || null;
      const tempVal = tempState ? this.numericSensorValue(tempState) : (areaClimates[0] && Number.isFinite(Number(areaClimates[0].attributes?.current_temperature)) ? Number(areaClimates[0].attributes.current_temperature) : null);
      const humVal = areaHumSensors[0] ? this.numericSensorValue(areaHumSensors[0]) : null;
      const roomWatts = areaPowerSensors.length ? areaPowerSensors.reduce((acc, s) => acc + this.numericSensorValue(s, 'W'), 0) : null;

      const lightsOn = areaLights.filter(l => l.on).length;
      const plugsOn = areaPlugs.filter(p => p.on).length;
      const hasTablet = area.area_id === 'salon' || Object.values(entitiesMap).some(e => e.entity_id === `assist_satellite.${HOUSE_TABLET}` && (e.area_id === area.area_id || devicesMap[e.device_id]?.area_id === area.area_id));

      const bits = [];
      if (tempVal != null) bits.push(`${this.formatNumber(tempVal, '°')}`);
      if (lightsOn) bits.push(`${lightsOn} ${lightsOn === 1 ? 'luz' : 'luces'}`);
      if (plugsOn) bits.push(`${plugsOn} ${plugsOn === 1 ? 'enchufe' : 'enchufes'}`);
      if (roomWatts != null && roomWatts >= 1) bits.push(`${Math.round(roomWatts)} W`);
      const summary = bits.length ? bits.join(' · ')
        : (areaLights.length || areaPlugs.length || areaClimates.length) ? 'Todo apagado'
        : hasTablet ? (this.tabletConnected() ? 'Panel conectado' : 'Panel sin conexión')
        : 'Sin dispositivos aún';

      return {
        id: area.area_id,
        name: area.name,
        short: area.short || (area.area_id === 'salon' ? 'Salón' : area.name),
        icon: (area.icon || 'mdi:home-outline').replace(/^mdi:/, ''),
        lights: areaLights,
        plugs: areaPlugs,
        climates: areaClimates,
        sensors: areaAllSensors,
        tempVal,
        humVal,
        roomWatts,
        lightsOn,
        plugsOn,
        hasActive: lightsOn > 0 || plugsOn > 0,
        hasTablet,
        summary,
      };
    });

    return {
      lights: lightRecords,
      lightsOn: lightRecords.filter(l => l.on),
      plugs: plugRecords,
      plugsOn: plugRecords.filter(p => p.on),
      climates,
      power: totalPower,
      energy: totalEnergy,
      avgIndoorTemp,
      areas,
      activeCount: lightRecords.filter(l => l.on).length + plugRecords.filter(p => p.on).length,
    };
  }
  routeAllowed(path) {
    if (typeof path!=='string' || !/^\/(?!\/)/.test(path) || /[\\\s]/.test(path)) return false;
    const panel=this._hass?.panels?.[path.split(/[/?#]/)[1]];
    return !!panel && (!panel.require_admin || !!this._hass?.user?.is_admin);
  }
  actionAllowed(action,value) {
    if (action==='automation-filter') return this._hass?.user?.is_admin && ['all','on','off','unavailable'].includes(value);
    if (['open-room','open-modal','close-modal','select-room','plan-view','plan-expand'].includes(action)) return true;
    if (action==='navigate') return this.routeAllowed(value);
    if (action==='more-info') return !!this.entity(value);
    if (this._hass?.connection?.connected===false) return false;
    if (action==='assist') return this.tabletConnected() && !this.privacyState() && this.value(`switch.${HOUSE_TABLET}_mute`) === 'off' && this.available('script.stark_activar_voz');
    if (action==='read-summary') return this.available('script.stark_resumen_hogar');
    if (action==='house-mode' || action==='rhythm' || action==='cycle-rhythm' || action==='cycle-house-mode') {
      const id=this.config[(action==='house-mode' || action==='cycle-house-mode') ? 'house_mode_entity' : 'rhythm_entity'];
      if (!this.available(id)) return false;
      return (action==='cycle-rhythm' || action==='cycle-house-mode') ? true : (this.entity(id).attributes.options || []).includes(value);
    }
    if (action==='profile') return this.available('input_select.ia_activa_tablet') && (this.entity('input_select.ia_activa_tablet').attributes.options || []).includes(value);
    if (action==='local') return this.available('input_boolean.stark_forzar_local');
    if (action==='briefing-toggle') return this.available('input_boolean.stark_briefing_matinal');
    if (action==='night-schedule-toggle') return this.available('input_boolean.stark_horario_nocturno');
    if (action==='toggle-entity') return (value.startsWith('light.') || value.startsWith('switch.')) && ['on','off'].includes(this.entity(value)?.state);
    if (action==='all-lights-off') return this.householdSnapshot().lightsOn.length > 0;
    if (action==='all-plugs-off') return this.householdSnapshot().plugsOn.length > 0;
    if (action==='all-active-off') return this.householdSnapshot().activeCount > 0;
    if (action==='room-all-off') {
      const room = this.householdSnapshot().areas.find(a => a.id === value);
      return !!room && room.hasActive;
    }
    if (action==='climate-step' || action==='climate-mode') {
      const [eid] = String(value || '').split('|');
      return !!this.entity(eid);
    }
    if (action==='todo-complete' || action==='todo-add') return !!this.entity('todo.lista_de_la_compra');
    if (action==='save-note' || action==='clear-note') return !!this.entity('input_text.stark_nota_hogar');
    if (action==='announce') return this.tabletConnected() && !this.privacyState() && this.value(`switch.${HOUSE_TABLET}_mute`) === 'off' && this.available('script.stark_anuncio_hogar');
    if (action==='timer-quick') return this.available('script.stark_temporizador_rapido');
    if (action==='timer-cancel') return !!this.entity(value);
    if (action==='admin-check' || action==='admin-reset') return !!this._hass?.user?.is_admin;
    if (action==='admin-refresh-tablet') return !!this._hass?.user?.is_admin && this.tabletConnected();
    if (action==='admin-recover-vaca') return !!this._hass?.user?.is_admin && this.available('script.stark_recuperar_vaca');
    if (action==='script') {
      if (!this.available('script.'+value)) return false;
      if (['stark_pausar_microfono','stark_reanudar_microfono'].includes(value)) return !this.privacyState() && this.tabletConnected() && this.available(`switch.${HOUSE_TABLET}_mute`);
      if (['stark_despertar_tablet','stark_mostrar_hud'].includes(value)) return this.tabletConnected();
      if (['stark_modo_privacidad','stark_salir_privacidad','stark_buenos_dias','stark_buenas_noches'].includes(value)) return true;
      return false;
    }
    return false;
  }
  button(label,action,value='',icon='',options={}) {
    const disabled=!this.actionAllowed(action,value) || this.pending.has(action+value);
    return `<button class="${houseEscape(options.class || '')}" data-action="${houseEscape(action)}" data-value="${houseEscape(value)}" ${disabled?'disabled':''} ${options.selected!=null?`aria-pressed="${!!options.selected}"`:''} ${options.label?`aria-label="${houseEscape(options.label)}"`:''}>${icon?this.icon(icon):''}${label?`<span>${houseEscape(label)}</span>`:''}${options.arrow?this.icon('arrow-top-right'):''}</button>`;
  }
  navigate(path) {
    if (!this.routeAllowed(path)) return;
    if (path.startsWith('/hogar-admin/') && !path.includes('?') && new URLSearchParams(location.search).get('desde') === 'movil') {
      path += '?desde=movil';
    }
    history.pushState(null,'',path);
    window.dispatchEvent(new Event('location-changed'));
  }
  /* Calm selection: NEVER zooms or moves the 3D camera automatically. */
  selectRoomCalmly(roomId) {
    this.selectedRoom = roomId;
    this.render();
  }
  setPlanCameraView(view) {
    this.planView = view;
    const preset = view === 'overview'
      ? (this.config?.experience === 'mobile' ? 'mobileOverview' : this.planExpanded ? 'expanded' : 'overview')
      : view;
    this.floorplanEl?.focusPreset?.(preset);
    this.render();
  }
  onInput(event) {
    const key = event.target?.dataset?.draft;
    if (key && Object.hasOwn(this.drafts, key)) this.drafts[key] = event.target.value;
  }
  async onChange(event) {
    const target = event.target;
    const entityId = target?.dataset?.settingEntity;
    if (!entityId || target.disabled || !this._hass || !this._hass.user?.is_admin || !this.available(entityId)) return;
    if (!target.value || !target.checkValidity()) {
      this.message = 'Introduce un valor válido para guardar el ajuste.';
      this.render();
      return;
    }
    const key = 'setting:' + entityId;
    if (this.pending.has(key)) return;
    this.pending.add(key); this.message = ''; this.render();
    try {
      if (entityId.startsWith('input_datetime.')) {
        const time = target.value.length === 5 ? target.value + ':00' : target.value;
        await this._hass.callService('input_datetime', 'set_datetime', {entity_id: entityId, time});
      } else {
        await this._hass.callService('input_number', 'set_value', {entity_id: entityId, value: Number(target.value)});
      }
      this.message = 'Ajuste guardado.';
    } catch (_) {
      this.message = 'No se ha podido guardar el ajuste.';
    } finally {
      this.pending.delete(key);
      this.render();
    }
  }
  onKeydown(event) {
    if (event.key === 'Escape') {
      if (this.modal) { this.modal = null; this.render(); return; }
      if (this.planExpanded) { this.planExpanded = false; this.render(); return; }
    }
    if (event.key !== 'Enter') return;
    const key = event.target?.dataset?.draft;
    if (!key) return;
    event.preventDefault();
    const map = {todo:'todo-add', note:'save-note', announce:'announce'};
    const btn = this.shadowRoot.querySelector(`button[data-action="${map[key]}"]`);
    if (btn && !btn.disabled) btn.click();
  }
  async onClick(event) {
    if (event.target.classList?.contains('modal-backdrop')) { this.modal = null; this.render(); return; }
    const target=event.target.closest('button[data-action]');
    if (!target || target.disabled || !this._hass) return;
    const {action,value}=target.dataset;
    if (!this.actionAllowed(action,value)) return;
    if (action==='automation-filter') { this.automationFilter=value; this.render(); return; }
    if (action==='select-room') { this.selectRoomCalmly(value); return; }
    if (action==='plan-view') { this.setPlanCameraView(value); return; }
    if (action==='plan-expand') {
      this.planExpanded=!this.planExpanded;
      this.render();
      if (this.planView === 'overview') this.floorplanEl?.focusPreset?.(this.planExpanded ? 'expanded' : 'overview');
      return;
    }
    if (action==='open-room') { this.modal={type:'room',id:value}; this.render(); return; }
    if (action==='open-modal') { this.modal={type:value}; this.render(); return; }
    if (action==='close-modal') { this.modal=null; this.render(); return; }
    if (action==='navigate') { this.navigate(value); return; }
    if (action==='more-info') { this.dispatchEvent(new CustomEvent('hass-more-info',{bubbles:true,composed:true,detail:{entityId:value}})); return; }
    const key=action+value;
    if (this.pending.has(key)) return;
    this.pending.add(key); this.message=''; this.render();
    try {
      if (action==='assist') {
        await this._hass.callService('script','stark_activar_voz');
      }
      else if (action==='house-mode' || action==='rhythm') await this._hass.callService('input_select','select_option',{entity_id:this.config[action==='house-mode'?'house_mode_entity':'rhythm_entity'],option:value});
      else if (action==='cycle-house-mode') {
        const order = ['Casa','Fuera','Visitas'];
        const cur = this.value(this.config.house_mode_entity, 'Casa');
        const next = order[(order.indexOf(cur) + 1) % order.length];
        await this._hass.callService('input_select','select_option',{entity_id:this.config.house_mode_entity,option:next});
      }
      else if (action==='cycle-rhythm') {
        const order = ['Automático','Día','Noche'];
        const cur = this.value(this.config.rhythm_entity, 'Automático');
        const next = order[(order.indexOf(cur) + 1) % order.length];
        await this._hass.callService('input_select','select_option',{entity_id:this.config.rhythm_entity,option:next});
      }
      else if (action==='profile') await this._hass.callService('input_select','select_option',{entity_id:'input_select.ia_activa_tablet',option:value});
      else if (action==='local') await this._hass.callService('input_boolean','toggle',{entity_id:'input_boolean.stark_forzar_local'});
      else if (action==='briefing-toggle') await this._hass.callService('input_boolean','toggle',{entity_id:'input_boolean.stark_briefing_matinal'});
      else if (action==='night-schedule-toggle') await this._hass.callService('input_boolean','toggle',{entity_id:'input_boolean.stark_horario_nocturno'});
      else if (action==='toggle-entity') await this._hass.callService('homeassistant','toggle',{entity_id:value});
      else if (action==='all-lights-off') {
        const ids = this.householdSnapshot().lightsOn.map(l => l.entity_id);
        if (ids.length) await this._hass.callService('light','turn_off',{entity_id:ids});
      }
      else if (action==='all-plugs-off') {
        const ids = this.householdSnapshot().plugsOn.map(p => p.entity_id);
        if (ids.length) await this._hass.callService('switch','turn_off',{entity_id:ids});
      }
      else if (action==='all-active-off') {
        const snap = this.householdSnapshot();
        const lIds = snap.lightsOn.map(l => l.entity_id);
        const pIds = snap.plugsOn.map(p => p.entity_id);
        if (lIds.length) await this._hass.callService('light','turn_off',{entity_id:lIds});
        if (pIds.length) await this._hass.callService('switch','turn_off',{entity_id:pIds});
      }
      else if (action==='room-all-off') {
        const room = this.householdSnapshot().areas.find(a => a.id === value);
        if (room) {
          const lIds = room.lights.filter(l => l.on).map(l => l.entity_id);
          const pIds = room.plugs.filter(p => p.on).map(p => p.entity_id);
          if (lIds.length) await this._hass.callService('light','turn_off',{entity_id:lIds});
          if (pIds.length) await this._hass.callService('switch','turn_off',{entity_id:pIds});
        }
      }
      else if (action==='climate-step') {
        const [eid, deltaStr] = value.split('|');
        const st = this.entity(eid);
        const cur = Number(st?.attributes?.temperature ?? st?.attributes?.current_temperature ?? 21);
        const min = Number(st?.attributes?.min_temp ?? 15);
        const max = Number(st?.attributes?.max_temp ?? 28);
        const next = Math.min(max, Math.max(min, Math.round((cur + Number(deltaStr)) * 2) / 2));
        await this._hass.callService('climate','set_temperature',{entity_id:eid,temperature:next});
      }
      else if (action==='climate-mode') {
        const [eid, mode] = value.split('|');
        await this._hass.callService('climate','set_hvac_mode',{entity_id:eid,hvac_mode:mode});
      }
      else if (action==='script') await this._hass.callService('script',value);
      else if (action==='read-summary') {
        const result = await this._hass.callWS({type:'call_service',domain:'script',service:'stark_resumen_hogar',return_response:true});
        const message = result?.response?.mensaje;
        if (typeof message !== 'string' || !message.trim()) throw new Error('Resumen sin datos');
        this.modal = {type:'summary',text:message};
      }
      else if (action==='timer-quick') {
        await this._hass.callService('script','stark_temporizador_rapido',{minutos:Number(value)||10});
        this.message=`Temporizador iniciado (${Number(value)||10} min).`;
      }
      else if (action==='timer-cancel') await this._hass.callService('timer','cancel',{entity_id:value});
      else if (action==='todo-complete') {
        await this._hass.callService('todo','update_item',{entity_id:'todo.lista_de_la_compra',item:value,status:'completed'});
        await this.refreshTodoItems();
      }
      else if (action==='todo-add') {
        const text = this.drafts.todo.trim();
        if (!text) return;
        await this._hass.callService('todo','add_item',{entity_id:'todo.lista_de_la_compra',item:text});
        this.drafts.todo = '';
        await this.refreshTodoItems();
      }
      else if (action==='save-note') {
        const text = this.drafts.note.trim();
        await this._hass.callService('input_text','set_value',{entity_id:'input_text.stark_nota_hogar',value:text});
        this.drafts.note = '';
        this.message = text ? 'Nota actualizada.' : 'Nota borrada.';
      }
      else if (action==='clear-note') {
        await this._hass.callService('input_text','set_value',{entity_id:'input_text.stark_nota_hogar',value:''});
        this.message = 'Nota eliminada.';
      }
      else if (action==='announce') {
        const text = this.drafts.announce.trim();
        if (!text) return;
        await this._hass.callService('script','stark_anuncio_hogar',{mensaje:text});
        this.drafts.announce = '';
        this.message = 'Anuncio enviado al Salón / Entrada.';
      }
      else if (action==='admin-check') {
        const result = await this._hass.callWS({type:'call_service',domain:'stark_assist',service:'check_engine',return_response:true});
        const engines = Object.values(result?.response?.engines || {});
        if (!engines.length) throw new Error('Sin datos de Gemini');
        this.message = `Acceso a Gemini confirmado en ${engines.filter(engine => engine.accessible).length} de ${engines.length} perfiles.`;
      }
      else if (action==='admin-reset') {
        await this._hass.callService('stark_assist','reset_engine',{});
        this.message = 'Circuito de IA restablecido.';
      }
      else if (action==='admin-refresh-tablet') {
        await this._hass.callService('button','press',{entity_id:`button.${HOUSE_TABLET}_refresh`});
        this.message = 'Recarga enviada a la tablet.';
      }
      else if (action==='admin-recover-vaca') {
        await this._hass.callService('script','stark_recuperar_vaca');
        this.message = 'Recuperación de VACA solicitada.';
      }
    } catch (_) { this.message='No se ha podido completar la acción.'; }
    finally { this.pending.delete(key); this.render(); }
  }
  /* --- Shared UI builders --- */
  outdoorWeather() {
    const weather=this.entity('weather.casa');
    const attrs=weather?.attributes || {};
    const known=this.available('weather.casa');
    const temperature=known?this.formatNumber(attrs.temperature,` ${attrs.temperature_unit || this._hass.config.unit_system?.temperature || '°C'}`):'—';
    const condition=known ? HOUSE_WEATHER[weather.state] || 'Exterior' : 'Sin datos';
    const icon=HOUSE_WEATHER_ICONS[weather?.state] || 'weather-cloudy';
    return {attrs, known, temperature, condition, icon};
  }
  sensorValue(sensor) {
    if (!sensor || HOUSE_UNKNOWN.has(sensor.state)) return '—';
    return this._hass.formatEntityState ? this._hass.formatEntityState(sensor) : `${sensor.state}${sensor.attributes.unit_of_measurement?' '+sensor.attributes.unit_of_measurement:''}`;
  }
  inlineModeSwitch(compact = false) {
    const id = this.config.house_mode_entity;
    if (!this.entity(id)) return '';
    const options = (this.entity(id).attributes.options || []).filter(o => ['Casa','Fuera','Visitas'].includes(o));
    const current = this.value(id);
    const wifiBtn = current === 'Visitas' && this.value('input_text.stark_wifi_invitados','').trim()
      ? this.button('Wi-Fi','open-modal','wifi','wifi',{class:'pill-action'}) : '';
    return `<div class="mode-inline ${compact ? 'compact' : ''}" role="group" aria-label="Modo de casa">
      ${options.map(opt => this.button(opt,'house-mode',opt,'',{class:'mode-seg',selected:current===opt})).join('')}
      ${wifiBtn}
    </div>`;
  }
  activeTimerChip() {
    const active = [
      {id:'timer.stark_cocina',icon:'timer-sand',cancelAction:'timer-cancel',cancelVal:'timer.stark_cocina'},
      {id:'timer.stark_privacidad',icon:'shield-lock-outline',cancelAction:'script',cancelVal:'stark_salir_privacidad'},
      {id:'timer.stark_microfono',icon:'microphone-off',cancelAction:'script',cancelVal:'stark_reanudar_microfono'},
    ].filter(t => this.value(t.id,'') === 'active' && !(t.id === 'timer.stark_microfono' && this.privacyState()));
    if (!active.length) return '';
    return active.map(t => `<span class="timer-inline">${this.icon(t.icon)}<strong data-timer-id="${houseEscape(t.id)}">${houseEscape(this.timerRemaining(t.id))}</strong>${this.button('','' + t.cancelAction,t.cancelVal,'close',{class:'timer-x',label:'Cancelar temporizador'})}</span>`).join('');
  }
  header(experience, showTabletMode = false) {
    const title=this.config.title || ({tablet:'Hogar',mobile:'Casa',admin:'Administración'})[experience];
    const tz=this._hass.config.time_zone || 'Europe/Madrid';
    const now=new Date();
    const timeStr=new Intl.DateTimeFormat('es-ES',{timeZone:tz,hour:'2-digit',minute:'2-digit'}).format(now);
    const dateStr=capFirst(new Intl.DateTimeFormat('es-ES',{timeZone:tz,weekday:'short',day:'numeric',month:'short'}).format(now));
    const privacy=this.privacyState();
    const privacyPill=privacy && experience!=='admin'?`<span class="pill warn" role="status">${this.icon('shield-lock-outline')}${houseEscape(privacy)}</span>`:'';
    const muted=this.value(`switch.${HOUSE_TABLET}_mute`)==='on';
    const aiId=Object.hasOwn(HOUSE_PROFILES, this.value('input_select.ia_activa_tablet','jarvis')) ? this.value('input_select.ia_activa_tablet','jarvis') : 'jarvis';
    const voiceStateCls = (muted || this.privacyActive()) ? 'muted' : this.localAssistant() ? 'ai-local' : `ai-${aiId}`;
    const voiceGlyph = (muted || this.privacyActive())
      ? this.icon('microphone-off')
      : this.localAssistant()
        ? this.icon('home-lightning-bolt')
        : houseAiSvg(aiId, 18);
    const tabletVoice=experience==='tablet'
      ? `<div class="header-voice"><button class="quiet-btn ai-header-pill ${voiceStateCls}" data-action="open-modal" data-value="voice" aria-label="Opciones de voz">${voiceGlyph}<span>${houseEscape(this.assistantName())}</span></button>${this.button('','assist','','microphone',{class:'accent-btn icon-circle',label:'Hablar con el asistente'})}</div>`
      : '';
    return `<header class="topbar">
      <div class="wordmark">
        ${this.icon('hexagon-slice-6')}
        <span>${houseEscape(title)}</span>
        ${experience==='tablet' ? '<span class="area-tag">Salón</span>' : ''}
        ${privacyPill}
        ${experience==='tablet' ? this.activeTimerChip() : ''}
      </div>
      ${showTabletMode ? `<div class="topbar-center">${this.inlineModeSwitch(true)}</div>` : ''}
      <div class="topbar-right">
        ${tabletVoice}
        ${experience==='tablet'
          ? `<div class="clock-block"><span class="live-clock" data-clock>${houseEscape(timeStr)}</span><span class="date" data-date>${houseEscape(dateStr)}</span></div>`
          : `<span class="date" data-date>${houseEscape(dateStr)}</span>`}
        ${experience==='admin'?`<span class="account">${this.icon('account-circle-outline')}${houseEscape(this._hass.user?.name || 'Administración')}</span>`:''}
      </div>
    </header>`;
  }
  /* --- 4-KPI Unified Minimalist Status Strip (Temp · Luces · Enchufes · Energía) --- */
  kpiStrip(snap, experience) {
    const weather = this.outdoorWeather();
    const isTablet = experience === 'tablet';
    const base = isTablet ? '/hogar-tablet' : '/hogar-movil';

    const tempMain = snap.avgIndoorTemp != null ? `${this.formatNumber(snap.avgIndoorTemp, ' °C')}` : weather.temperature;
    const tempSub = snap.avgIndoorTemp != null ? `Ext. ${weather.temperature} · ${weather.condition}` : `Exterior · ${weather.condition}`;

    const lightsCount = snap.lightsOn.length;
    const lightsTotal = snap.lights.length;
    const lightsMain = lightsTotal ? (lightsCount ? `${lightsCount} ${lightsCount === 1 ? 'encendida' : 'encendidas'}` : 'Apagadas') : 'Sin luces';
    const lightsSub = lightsTotal ? `${lightsTotal} configuradas` : 'Listo al añadir';

    const plugsCount = snap.plugsOn.length;
    const plugsTotal = snap.plugs.length;
    const plugsWatts = snap.plugsOn.reduce((acc, p) => acc + (p.watts || 0), 0);
    const plugsMain = plugsTotal ? (plugsCount ? `${plugsCount} ${plugsCount === 1 ? 'activo' : 'activos'}` : 'Apagados') : 'Sin enchufes';
    const plugsSub = plugsCount && plugsWatts >= 1 ? `${Math.round(plugsWatts)} W en uso` : plugsTotal ? `${plugsTotal} enchufes` : 'Listo al añadir';

    const powerMain = snap.power.value != null ? `${Math.round(snap.power.value).toLocaleString('es-ES')} W` : '— W';
    const energySub = snap.energy.value != null ? `${this.formatNumber(snap.energy.value, ' kWh')} hoy` : 'Sin medidor';

    return `<section class="kpi-strip ${experience}" aria-label="Estado general de la casa">
      <div class="kpi-cell">
        <button class="kpi-hit" data-action="navigate" data-value="${base}/clima">
          <span class="kpi-label">${this.icon(snap.avgIndoorTemp != null ? 'thermometer' : weather.icon)}Clima</span>
          <strong class="kpi-value">${houseEscape(tempMain)}</strong>
          <small class="kpi-sub">${houseEscape(tempSub)}</small>
        </button>
      </div>
      <div class="kpi-cell ${lightsCount ? 'is-warm' : ''}">
        <button class="kpi-hit" data-action="navigate" data-value="${base}/energia">
          <span class="kpi-label">${this.icon(lightsCount ? 'lightbulb-on' : 'lightbulb-outline')}Luces</span>
          <strong class="kpi-value">${houseEscape(lightsMain)}</strong>
          <small class="kpi-sub">${houseEscape(lightsSub)}</small>
        </button>
        ${lightsCount ? this.button('Apagar','all-lights-off','','power',{class:'kpi-action'}) : ''}
      </div>
      <div class="kpi-cell ${plugsCount ? 'is-warm' : ''}">
        <button class="kpi-hit" data-action="navigate" data-value="${base}/energia">
          <span class="kpi-label">${this.icon(plugsCount ? 'power-plug' : 'power-plug-off-outline')}Enchufes</span>
          <strong class="kpi-value">${houseEscape(plugsMain)}</strong>
          <small class="kpi-sub">${houseEscape(plugsSub)}</small>
        </button>
        ${plugsCount ? this.button('Apagar','all-plugs-off','','power',{class:'kpi-action'}) : ''}
      </div>
      <div class="kpi-cell ${snap.power.value != null && snap.power.value > 0 ? 'is-accent' : ''}">
        <button class="kpi-hit" data-action="navigate" data-value="${base}/energia">
          <span class="kpi-label">${this.icon('lightning-bolt-outline')}Energía</span>
          <strong class="kpi-value">${houseEscape(powerMain)}</strong>
          <small class="kpi-sub">${houseEscape(energySub)}</small>
        </button>
      </div>
    </section>`;
  }
  /* --- Climate card widget (shared across room panel & Clima view) --- */
  climateControlWidget(c) {
    const id = c.entity_id;
    const name = c.attributes?.friendly_name || id;
    const curTemp = Number(c.attributes?.current_temperature);
    const targetTemp = Number(c.attributes?.temperature);
    const modes = (c.attributes?.hvac_modes || []).filter(m => ['off','heat','cool','auto','heat_cool'].includes(m));
    const activeMode = c.state;
    return `<div class="climate-row">
      <div class="climate-info">
        <strong>${houseEscape(name)}</strong>
        <small>${Number.isFinite(curTemp) ? `Actual ${this.formatNumber(curTemp, ' °C')}` : 'Sin lectura'} · ${houseEscape(HVAC_LABELS[activeMode] || activeMode)}</small>
      </div>
      <div class="climate-stepper">
        ${this.button('','climate-step',`${id}|-0.5`,'minus',{class:'step-btn',label:'Bajar temperatura'})}
        <span class="climate-target">${Number.isFinite(targetTemp) ? this.formatNumber(targetTemp, '°') : '—'}</span>
        ${this.button('','climate-step',`${id}|0.5`,'plus',{class:'step-btn',label:'Subir temperatura'})}
      </div>
      ${modes.length ? `<div class="climate-modes">${modes.map(m => this.button(HVAC_LABELS[m] || m, 'climate-mode', `${id}|${m}`, '', {class:'mini-seg', selected:activeMode === m})).join('')}</div>` : ''}
    </div>`;
  }
  /* --- Left Direct Control Panel on Wall Panel (shorter, pure room controls) --- */
  tabletControlPanel(snap) {
    const showActiveTab = snap.activeCount > 0;
    const validIds = [...(showActiveTab ? ['activos'] : []), ...snap.areas.map(a => a.id)];
    const currentTab = validIds.includes(this.selectedRoom) ? this.selectedRoom : (showActiveTab ? 'activos' : 'salon');

    const tabs = [
      ...(showActiveTab ? [{id:'activos', label:`Activos (${snap.activeCount})`, active:true}] : []),
      ...snap.areas.map(a => ({id:a.id, label:a.short, active:a.hasActive})),
    ];

    let body = '';
    if (currentTab === 'activos') {
      body = `<div class="room-stage-head">
        <div><h2>Encendido ahora</h2><p>${snap.lightsOn.length} luces · ${snap.plugsOn.length} enchufes</p></div>
        ${this.button('Apagar todo','all-active-off','','power',{class:'quiet-btn warm-outline'})}
      </div>
      <div class="device-grid">
        ${snap.lightsOn.map(l => this.deviceToggleTile(l.entity_id, l.name, l.pct != null ? `${l.pct} %` : 'Encendida', 'lightbulb-on', true)).join('')}
        ${snap.plugsOn.map(p => this.deviceToggleTile(p.entity_id, p.name, p.watts != null ? `${Math.round(p.watts)} W` : 'Activo', 'power-plug', true)).join('')}
      </div>`;
    } else {
      const room = snap.areas.find(a => a.id === currentTab) || snap.areas[0];
      const metaParts = [];
      if (room.tempVal != null) metaParts.push(`${this.formatNumber(room.tempVal, ' °C')}`);
      if (room.humVal != null) metaParts.push(`${Math.round(room.humVal)} %`);
      if (room.roomWatts != null && room.roomWatts >= 1) metaParts.push(`${Math.round(room.roomWatts)} W`);
      const subline = metaParts.length ? metaParts.join(' · ') : (room.lights.length || room.plugs.length || room.climates.length ? room.summary : 'Sin dispositivos asignados aún');

      const sections = [];
      if (room.lights.length || room.plugs.length) {
        sections.push(`<div class="device-grid">
          ${room.lights.map(l => this.deviceToggleTile(l.entity_id, l.name, l.on ? (l.pct != null ? `${l.pct} %` : 'Encendida') : 'Apagada', l.on ? 'lightbulb-on' : 'lightbulb-outline', l.on)).join('')}
          ${room.plugs.map(p => this.deviceToggleTile(p.entity_id, p.name, p.on ? (p.watts != null ? `${Math.round(p.watts)} W` : 'Activo') : 'Apagado', p.on ? 'power-plug' : 'power-plug-off-outline', p.on)).join('')}
        </div>`);
      }
      if (room.climates.length) {
        sections.push(`<div class="control-block"><h3>Climatización</h3>${room.climates.map(c => this.climateControlWidget(c)).join('')}</div>`);
      }
      if (room.hasTablet) {
        const bat = Number(this.value(`sensor.${HOUSE_TABLET}_battery`, ''));
        const charge = this.value(`binary_sensor.${HOUSE_TABLET}_battery_charging`, '');
        const chargeTxt = charge === 'on' ? ' · Cargando' : '';
        const batStr = this.tabletConnected() && bat > 0 && bat <= 100 ? ` · ${Math.round(bat)} %${chargeTxt}` : '';
        sections.push(`<div class="panel-inline-row">
          <div class="panel-inline-meta">${this.icon('tablet-dashboard')}<span><strong>Panel de pared</strong><small>${this.tabletConnected() ? 'Conectado' + batStr : 'Sin conexión'}</small></span></div>
          <div class="panel-inline-actions">
            ${this.button('Mantener 2 min','script','stark_despertar_tablet','gesture-tap',{class:'quiet-btn'})}
          </div>
        </div>`);
      }
      if (room.sensors.length) {
        sections.push(`<div class="room-sensor-chips">${room.sensors.map(s =>
          `<button class="sensor-chip" data-action="more-info" data-value="${houseEscape(s.entity_id)}"><span>${houseEscape(s.attributes.friendly_name || s.entity_id)}</span><strong>${houseEscape(this.sensorValue(s))}</strong></button>`
        ).join('')}</div>`);
      }
      if (!room.lights.length && !room.plugs.length && !room.climates.length && !room.sensors.length) {
        sections.push(`<p class="calm-empty">Las luces, enchufes, temperatura y climatización de ${houseEscape(room.name)} aparecerán aquí automáticamente al asignarlos a esta estancia.</p>`);
      }

      body = `<div class="room-stage-head">
        <div><h2>${houseEscape(room.name)}</h2><p>${houseEscape(subline)}</p></div>
        ${room.hasActive ? this.button('Apagar estancia','room-all-off',room.id,'power',{class:'quiet-btn warm-outline'}) : ''}
      </div>
      <div class="room-stage-body">${sections.join('')}</div>`;
    }

    return `
      <nav class="room-tabs" role="tablist" aria-label="Estancias">
        ${tabs.map(t => `<button class="room-tab ${t.active ? 'has-active' : ''}" role="tab" aria-selected="${currentTab === t.id}" data-action="select-room" data-value="${houseEscape(t.id)}"><span>${houseEscape(t.label)}</span>${t.active ? '<i></i>' : ''}</button>`).join('')}
      </nav>
      <div class="room-stage">${body}</div>`;
  }
  /* --- Useful "Hogar ahora" Card below Room Controls (Live Shopping + People/Note/Summary) --- */
  tabletHomePulseCard() {
    const shopId = 'todo.lista_de_la_compra';
    const shopCount = this.available(shopId) ? Number(this.value(shopId)) : 0;
    const items = Array.isArray(this.todoItems) ? this.todoItems.slice(0, 3) : [];
    const shopBody = items.length
      ? `<ul class="pulse-todo">${items.map(it => `<li><button class="pulse-todo-btn" data-action="todo-complete" data-value="${houseEscape(it.uid || it.summary)}">${this.icon('checkbox-blank-circle-outline')}<span>${houseEscape(it.summary)}</span></button></li>`).join('')}</ul>`
      : `<p class="subtle pulse-empty">Sin artículos pendientes.</p>`;

    const note = this.value('input_text.stark_nota_hogar', '').trim();
    const people = this.visitorsMode()
      ? []
      : Object.values(this._hass.states).filter(s => s.entity_id.startsWith('person.') && !['person.panel','person.hogar'].includes(s.entity_id));
    const presenceHtml = this.visitorsMode()
      ? `<p class="subtle">Modo Visitas activo.</p>`
      : people.length
        ? people.map(p => {
            const st = HOUSE_UNKNOWN.has(p.state) ? 'Sin ubicación' : p.state === 'home' ? 'En casa' : p.state === 'not_home' ? 'Fuera de casa' : p.state;
            return `<div class="pulse-person"><i class="presence-dot ${p.state === 'home' ? 'home' : ''}"></i><strong>${houseEscape(p.attributes.friendly_name || p.entity_id)}</strong><span>${houseEscape(st)}</span></div>`;
          }).join('')
        : `<p class="subtle">Sin presencia configurada.</p>`;

    return `<section class="home-pulse-card" aria-label="Resumen del hogar">
      <div class="pulse-col">
        <div class="pulse-head">
          <span>${this.icon('basket-outline')}Lista de la compra${shopCount > 0 ? ` (${shopCount})` : ''}</span>
          ${this.button('Añadir','open-modal','shopping','plus',{class:'text-link'})}
        </div>
        ${shopBody}
      </div>
      <div class="pulse-col">
        <div class="pulse-head">
          <span>${this.icon('account-outline')}En casa</span>
          ${this.button('Resumen','read-summary','','text-box-outline',{class:'text-link'})}
        </div>
        <div class="pulse-people">${presenceHtml}</div>
        ${note && !this.visitorsMode() ? `<div class="note-inline compact">${this.icon('note-text-outline')}<span>${houseEscape(note)}</span></div>` : ''}
      </div>
    </section>`;
  }
  /* --- Compact 12-Hour Weather Forecast Strip (above 3D plan in right column) --- */
  tabletForecastStrip() {
    const tz = this._hass?.config?.time_zone || 'Europe/Madrid';
    const list = Array.isArray(this.hourlyForecast) ? this.hourlyForecast.slice(0, 12) : [];
    const rainNext = list.find(f => ['rainy','pouring','lightning-rainy'].includes(f.condition) || (f.precipitation_probability && f.precipitation_probability >= 50));
    const rainChip = rainNext
      ? `<span class="forecast-rain">${this.icon('umbrella-outline')}Lluvia ~${new Intl.DateTimeFormat('es-ES',{timeZone:tz,hour:'2-digit',minute:'2-digit'}).format(new Date(rainNext.datetime))}</span>`
      : '';
    const cells = list.length
      ? list.map(f => {
          const hr = new Intl.DateTimeFormat('es-ES',{timeZone:tz,hour:'2-digit'}).format(new Date(f.datetime)) + 'h';
          const ico = HOUSE_WEATHER_ICONS[f.condition] || 'weather-cloudy';
          const t = Number.isFinite(Number(f.temperature)) ? `${Math.round(Number(f.temperature))}°` : '—';
          return `<div class="hour-cell-12"><span>${houseEscape(hr)}</span>${this.icon(ico)}<strong>${houseEscape(t)}</strong></div>`;
        }).join('')
      : `<p class="subtle">Cargando previsión de las próximas 12 horas…</p>`;
    return `<section class="forecast-strip-card" aria-label="Previsión próximas 12 horas">
      <div class="forecast-strip-head">
        <div class="forecast-strip-title"><span>Próximas 12 horas</span>${rainChip}</div>
        ${this.button('Ver clima','navigate','/hogar-tablet/clima','arrow-right',{class:'text-link'})}
      </div>
      <div class="hourly-12-grid">${cells}</div>
    </section>`;
  }
  /* --- Balanced Bottom Action Bar (Casa/Fuera/Visitas + Auto/Día/Noche + Core Actions + Standby) --- */
  tabletActionBar() {
    const modeCur = this.value(this.config.house_mode_entity, 'Casa');
    const modeIcon = {Casa:'home-outline', Fuera:'door-open', Visitas:'account-multiple-outline'}[modeCur] || 'home-outline';
    const wifiBtn = modeCur === 'Visitas' && this.value('input_text.stark_wifi_invitados','').trim()
      ? this.button('Wi-Fi','open-modal','wifi','wifi',{class:'bar-btn'}) : '';
    const rhythmCur = this.value(this.config.rhythm_entity, 'Automático');
    const rhythmShort = {'Automático':'Auto','Día':'Día','Noche':'Noche'}[rhythmCur] || rhythmCur;
    const muted = this.value(`switch.${HOUSE_TABLET}_mute`) === 'on';
    return `<footer class="tablet-action-bar" aria-label="Controles rápidos">
      ${this.button(modeCur,'cycle-house-mode','',modeIcon,{class:'bar-btn',label:'Cambiar modo de casa (Casa, Fuera, Visitas)'})}
      ${wifiBtn}
      ${this.button(rhythmShort,'cycle-rhythm','',this.night() ? 'weather-night' : 'white-balance-sunny',{class:'bar-btn',label:'Cambiar ambiente (Automático, Día, Noche)'})}
      ${this.button('Rutinas','navigate','/hogar-tablet/rutinas','gesture-tap-button',{class:'bar-btn'})}
      ${this.button('10 min','timer-quick','10','timer-plus-outline',{class:'bar-btn',label:'Temporizador 10 minutos'})}
      ${this.button(this.privacyActive() ? 'Priv. ON' : 'Privacidad','script',this.privacyActive() ? 'stark_salir_privacidad' : 'stark_modo_privacidad','shield-lock-outline',{class:'bar-btn',selected:this.privacyActive()})}
      ${!this.privacyState() ? this.button(muted ? 'Micro OFF' : 'Micro','script',muted ? 'stark_reanudar_microfono' : 'stark_pausar_microfono',muted ? 'microphone-off' : 'microphone',{class:'bar-btn',selected:muted}) : ''}
      ${this.button('Standby','script','stark_mostrar_hud','power-standby',{class:'bar-btn bar-sleep',label:'Pasar la pantalla a modo Standby'})}
    </footer>`;
  }
  deviceToggleTile(entityId, name, sub, iconName, isOn) {
    return `<button class="device-tile ${isOn ? 'is-on' : ''}" data-action="toggle-entity" data-value="${houseEscape(entityId)}" aria-pressed="${!!isOn}">
      <span class="device-tile-icon">${this.icon(iconName)}</span>
      <span class="device-tile-text"><strong>${houseEscape(name)}</strong><small>${houseEscape(sub)}</small></span>
    </button>`;
  }
  /* --- Calm 3D Floorplan Configuration & Mounting --- */
  buildFloorplanConfig(snap) {
    const experience = this.config?.experience || 'tablet';
    const model = this.config?.floorplan_model || '/local/stark/plano-ejemplo.glb';
    const threeUrl = this.config?.floorplan_three_bundle || '/local/stark/floorplan-three-2.12.4.min.js';
    const markers = [{
      entity: `binary_sensor.${HOUSE_TABLET}_connected`,
      name: 'Panel de pared',
      icon: 'mdi:tablet-dashboard',
      tap_action: 'none',
      x: 1.48, y: 0.72, z: 1.92,
    }];
    const brightnessZones = [];
    for (const room of snap.areas) {
      const geom = FLOORPLAN_ROOM_GEOMETRY[room.id];
      if (!geom) continue;
      if (room.lights.length) {
        const primaryLight = room.lights[0];
        markers.push({
          entity: primaryLight.entity_id,
          name: primaryLight.name,
          icon: 'mdi:lightbulb',
          tap_action: 'toggle',
          hold_action: 'more-info',
          x: geom.light[0], y: geom.light[1], z: geom.light[2],
        });
        brightnessZones.push({
          id: room.id,
          name: room.name,
          color: '#ffd28a',
          elevation: 0.04,
          height: 1.4,
          day_opacity: 0.45,
          night_opacity: 0.9,
          lighting_mode: 'area',
          points: geom.zone,
        });
      }
      if (room.plugs.length) {
        const primaryPlug = room.plugs[0];
        markers.push({
          entity: primaryPlug.entity_id,
          name: primaryPlug.name,
          icon: 'mdi:power-plug',
          tap_action: 'toggle',
          hold_action: 'more-info',
          x: geom.plug[0], y: geom.plug[1], z: geom.plug[2],
        });
      }
    }
    const defaultCam = experience === 'mobile' ? FLOORPLAN_CAMERAS.mobileOverview : FLOORPLAN_CAMERAS.overview;
    return {
      title: '',
      model,
      model_background: this.night() ? '#08101c' : '#0b1421',
      view_mode: '3d',
      allow_edit: false,
      model_performance_profile: 'balanced',
      model_pixel_ratio: 1.25,
      three_bundle_urls: [threeUrl],
      default_view: defaultCam,
      storage_key: 'hogar-plano-v4-' + experience,
      show_labels: false,
      show_entity_state: false,
      markers,
      brightness_zones: brightnessZones,
    };
  }
  ensureFloorplanMounted(host, snap) {
    if (!host) return;
    if (!this.floorplanEl) {
      if (!customElements.get('home-assistant-3d-floorplan') && !window.__householdFloorplanLoading) {
        window.__householdFloorplanLoading = import('/local/stark/floorplan-viewer-2.12.4.js').catch(() => {});
      }
      const mount = () => {
        if (this.floorplanEl || !host.isConnected) return;
        const el = document.createElement('household-floorplan');
        this.floorplanEl = el;
        host.innerHTML = '';
        host.appendChild(el);
        this.syncFloorplanElement(this.householdSnapshot(), true);
      };
      if (customElements.get('household-floorplan') && host.isConnected) mount();
      else {
        if (!host.querySelector('.stage-3d-loading')) {
          host.innerHTML = `<div class="stage-3d-loading">${this.icon('cube-outline')}<span>Cargando plano 3D…</span></div>`;
        }
        customElements.whenDefined('household-floorplan').then(mount);
      }
      return;
    }
    if (this.floorplanEl.parentNode !== host) {
      host.innerHTML = '';
      host.appendChild(this.floorplanEl);
    }
    this.syncFloorplanElement(snap, false);
  }
  syncFloorplanElement(snap, forceConfig = false) {
    if (!this.floorplanEl || !this._hass) return;
    const cfg = this.buildFloorplanConfig(snap);
    const sig = JSON.stringify({model:cfg.model, bg:cfg.model_background, markers:cfg.markers, zones:cfg.brightness_zones, view:cfg.default_view});
    if (forceConfig || sig !== this.floorplanConfigSig) {
      this.floorplanConfigSig = sig;
      this.floorplanEl.setConfig(cfg);
    }
    this.floorplanEl.hass = this._hass;
  }
  planOverlayHtml(snap, experience) {
    const isTop = this.planView === 'top';
    const expandBtn = experience === 'tablet'
      ? this.button(this.planExpanded ? 'Reducir' : 'Ampliar','plan-expand','',this.planExpanded ? 'arrow-collapse' : 'arrow-expand',{class:'plan-chip',selected:this.planExpanded})
      : '';
    const mobileDots = experience === 'mobile'
      ? `<div class="plan-bottom-bar" role="group" aria-label="Estancias en el plano">${snap.areas.map(room => {
          const selected = this.selectedRoom === room.id;
          return `<button class="plan-room-pill ${room.hasActive ? 'is-warm' : ''}" data-action="select-room" data-value="${houseEscape(room.id)}" aria-pressed="${selected}">
            ${room.hasActive ? '<i></i>' : ''}<span>${houseEscape(room.short)}</span>${room.tempVal != null ? `<strong>${houseEscape(this.formatNumber(room.tempVal,'°'))}</strong>` : ''}
          </button>`;
        }).join('')}</div>`
      : '';
    return `
      <div class="plan-top-bar">
        <div class="plan-view-pills" role="group" aria-label="Perspectiva">
          ${this.button('3D','plan-view','overview','cube-outline',{class:'plan-chip',selected:!isTop})}
          ${this.button('Planta','plan-view','top','floor-plan',{class:'plan-chip',selected:isTop})}
        </div>
        <div class="plan-top-right">
          ${expandBtn}
        </div>
      </div>
      ${mobileDots}`;
  }
  /* --- Dedicated Clima & Energía Screens (shared cleanly by Tablet & Mobile) --- */
  climaScreen(snap, experience) {
    const {attrs, known, temperature, condition, icon} = this.outdoorWeather();
    const tz = this._hass?.config?.time_zone || 'Europe/Madrid';
    const rainNext = Array.isArray(this.hourlyForecast) ? this.hourlyForecast.find(f => ['rainy','pouring','lightning-rainy'].includes(f.condition) || (f.precipitation_probability && f.precipitation_probability >= 50)) : null;
    const hourlyStrip = Array.isArray(this.hourlyForecast) && this.hourlyForecast.length
      ? `<div class="hourly-strip">${this.hourlyForecast.slice(0, 6).map(f => {
          const hr = new Intl.DateTimeFormat('es-ES',{timeZone:tz,hour:'2-digit'}).format(new Date(f.datetime)) + 'h';
          const ico = HOUSE_WEATHER_ICONS[f.condition] || 'weather-cloudy';
          const t = Number.isFinite(Number(f.temperature)) ? `${Math.round(Number(f.temperature))}°` : '—';
          return `<div class="hour-cell"><span>${houseEscape(hr)}</span>${this.icon(ico)}<strong>${houseEscape(t)}</strong></div>`;
        }).join('')}</div>` : '';

    return `<div class="subview-grid ${experience}">
      <section class="surface-card">
        <div class="card-head"><h2>Exterior</h2>${this.icon(icon)}</div>
        <div class="big-stat">${houseEscape(temperature)}</div>
        <p class="subtle">${houseEscape(condition)} · Humedad ${known ? houseEscape(this.formatNumber(attrs.humidity,'%')) : '—'} · Viento ${known ? houseEscape(this.formatNumber(attrs.wind_speed,` ${attrs.wind_speed_unit || ''}`)) : '—'}</p>
        ${rainNext ? `<div class="rain-hint">${this.icon('umbrella-outline')}Lluvia prevista sobre las ${new Intl.DateTimeFormat('es-ES',{timeZone:tz,hour:'2-digit',minute:'2-digit'}).format(new Date(rainNext.datetime))}</div>` : ''}
        ${hourlyStrip}
      </section>
      <section class="surface-card">
        <div class="card-head"><h2>Confort por estancia</h2>${this.routeAllowed('/history') ? this.button('Historial','navigate','/history','chart-line',{class:'quiet-btn'}) : this.icon('home-thermometer-outline')}</div>
        <div class="room-comfort-list">
          ${snap.areas.map(r => {
            const tempSensor = r.sensors.find(s => s.attributes.device_class === 'temperature');
            const rowContent = `<span>${this.icon(r.icon)}<strong>${houseEscape(r.name)}</strong></span>
              <span class="comfort-vals">${r.tempVal != null ? `<strong>${houseEscape(this.formatNumber(r.tempVal,' °C'))}</strong>` : '<small>Sin sensor</small>'}${r.humVal != null ? `<small>${Math.round(r.humVal)} %</small>` : ''}</span>`;
            return tempSensor
              ? `<button class="comfort-row comfort-hit" data-action="more-info" data-value="${houseEscape(tempSensor.entity_id)}">${rowContent}</button>`
              : `<div class="comfort-row">${rowContent}</div>`;
          }).join('')}
        </div>
      </section>
      <section class="surface-card span-full">
        <div class="card-head"><h2>Termostatos y climatización</h2>${this.icon('thermostat')}</div>
        ${snap.climates.length
          ? `<div class="climate-list">${snap.climates.map(c => this.climateControlWidget(c)).join('')}</div>`
          : `<p class="calm-empty">No hay termostatos o aires acondicionados conectados aún. Al integrarlos en Home Assistant podrás ajustar temperatura y modo desde aquí.</p>`}
      </section>
    </div>`;
  }
  energiaScreen(snap, experience) {
    const powerVal = snap.power.value != null ? `${Math.round(snap.power.value).toLocaleString('es-ES')} W` : '— W';
    const energyVal = snap.energy.value != null ? `${this.formatNumber(snap.energy.value, ' kWh')}` : '— kWh';
    return `<div class="subview-stack ${experience}">
      <section class="kpi-strip subview-kpi ${experience}">
        <div class="kpi-cell"><div class="kpi-static"><span class="kpi-label">${this.icon('flash-outline')}Potencia</span><strong class="kpi-value">${houseEscape(powerVal)}</strong><small class="kpi-sub">Consumo actual</small></div></div>
        <div class="kpi-cell"><div class="kpi-static"><span class="kpi-label">${this.icon('lightning-bolt-outline')}Consumo</span><strong class="kpi-value">${houseEscape(energyVal)}</strong><small class="kpi-sub">Acumulado</small></div></div>
        <div class="kpi-cell ${snap.plugsOn.length ? 'is-warm' : ''}"><div class="kpi-static"><span class="kpi-label">${this.icon('power-plug')}Enchufes</span><strong class="kpi-value">${snap.plugsOn.length} / ${snap.plugs.length}</strong><small class="kpi-sub">Encendidos</small></div></div>
        <div class="kpi-cell ${snap.lightsOn.length ? 'is-warm' : ''}"><div class="kpi-static"><span class="kpi-label">${this.icon('lightbulb-outline')}Luces</span><strong class="kpi-value">${snap.lightsOn.length} / ${snap.lights.length}</strong><small class="kpi-sub">Encendidas</small></div></div>
      </section>
      <div class="subview-grid ${experience}">
        <section class="surface-card">
          <div class="card-head"><h2>Enchufes</h2>${snap.plugsOn.length ? this.button('Apagar activos','all-plugs-off','','power',{class:'quiet-btn warm-outline'}) : this.icon('power-plug-outline')}</div>
          ${snap.plugs.length
            ? `<div class="device-grid">${snap.plugs.map(p => this.deviceToggleTile(p.entity_id, p.name, p.on ? (p.watts != null ? `${Math.round(p.watts)} W` : 'Encendido') : 'Apagado', p.on ? 'power-plug' : 'power-plug-off-outline', p.on)).join('')}</div>`
            : `<p class="calm-empty">Sin enchufes inteligentes conectados todavía. Cualquier enchufe Zigbee/Wi-Fi (o interruptor con etiqueta <code>energia</code>) aparecerá aquí con su consumo en W.</p>`}
        </section>
        <section class="surface-card">
          <div class="card-head"><h2>Luces</h2>${snap.lightsOn.length ? this.button('Apagar todas','all-lights-off','','power',{class:'quiet-btn warm-outline'}) : this.icon('lightbulb-outline')}</div>
          ${snap.lights.length
            ? `<div class="device-grid">${snap.lights.map(l => this.deviceToggleTile(l.entity_id, l.name, l.on ? (l.pct != null ? `${l.pct} %` : 'Encendida') : 'Apagada', l.on ? 'lightbulb-on' : 'lightbulb-outline', l.on)).join('')}</div>`
            : `<p class="calm-empty">Sin luces inteligentes conectadas todavía. Aparecerán aquí automáticamente agrupadas y listas para encender o apagar en 1 toque.</p>`}
        </section>
      </div>
      <section class="surface-card">
        <div class="card-head"><h2>Históricos y medidores</h2>${this.routeAllowed('/history') ? this.button('Abrir historial','navigate','/history','chart-line',{class:'quiet-btn'}) : this.icon('chart-line')}</div>
        ${snap.power.sensors.length || snap.energy.sensors.length
          ? `<div class="sensor-grid">${[...snap.power.sensors, ...snap.energy.sensors].map(s =>
              `<button class="sensor" data-action="more-info" data-value="${houseEscape(s.entity_id)}">${this.icon(s.attributes.device_class === 'power' ? 'flash-outline' : 'lightning-bolt-outline')}<span>${houseEscape(s.attributes.friendly_name || s.entity_id)}</span><strong>${houseEscape(this.sensorValue(s))}</strong></button>`
            ).join('')}</div>`
          : `<p class="calm-empty">Cuando conectes enchufes con medición o una pinza de energía, toca cualquier sensor aquí (o pulsa <strong>Abrir historial</strong>) para ver gráficas de consumo por horas y días.</p>`}
      </section>
    </div>`;
  }
  routinesCard() {
    const routines = [
      ['Buenos días', 'script', 'stark_buenos_dias', 'weather-sunny'],
      ['Buenas noches', 'script', 'stark_buenas_noches', 'weather-night'],
      ['Resumen del hogar', 'read-summary', '', 'text-box-outline'],
    ];
    const rhythmCur = this.value(this.config.rhythm_entity, 'Automático');
    const rhythmOpts = (this.entity(this.config.rhythm_entity)?.attributes?.options || []).filter(o => ['Automático','Día','Noche'].includes(o));
    return `<div class="subview-grid">
      <section class="surface-card"><div class="card-head"><h2>Escenas y rutinas</h2>${this.icon('gesture-tap-button')}</div>
        <div class="routine-options">${routines.map(([label, action, value, icon]) => this.button(label, action, value, icon)).join('')}</div>
      </section>
      <section class="surface-card"><div class="card-head"><h2>Temporizador y ambiente</h2>${this.icon('timer-outline')}</div>
        <div class="timer-quick-grid">${[5, 10, 15, 30].map(m => this.button(`${m} min`,'timer-quick',String(m),'timer-plus-outline',{class:'quiet-btn'})).join('')}</div>
        ${rhythmOpts.length ? `<div class="rhythm-inline-block"><span class="micro-label">Ambiente de la casa</span><div class="segments">${rhythmOpts.map(o => this.button(o,'rhythm',o,'',{selected:rhythmCur === o})).join('')}</div></div>` : ''}
      </section>
    </div>`;
  }
  shoppingCard(compact=false) {
    const id='todo.lista_de_la_compra';
    const count=this.available(id)?Number(this.value(id)):NaN;
    const text=Number.isInteger(count)&&count>=0 ? `${count} ${count===1?'pendiente':'pendientes'}` : 'Sin datos';
    const items=Array.isArray(this.todoItems)?this.todoItems.slice(0,compact?6:12):[];
    const listHtml=items.length
      ? `<ul class="todo-list">${items.map(it=>`<li><button class="todo-item" data-action="todo-complete" data-value="${houseEscape(it.uid || it.summary)}">${this.icon('checkbox-blank-circle-outline')}<span>${houseEscape(it.summary)}</span></button></li>`).join('')}</ul>`
      : `<p class="subtle todo-empty">${count===0?'Sin artículos pendientes.':'Añade por voz o escribe abajo.'}</p>`;
    return `<section class="surface-card"><div class="card-head"><h2>Lista de la compra</h2><span class="subtle">${houseEscape(text)}</span></div>${listHtml}<div class="inline-form"><input type="text" data-draft="todo" placeholder="Añadir artículo…" value="${houseEscape(this.drafts.todo)}" aria-label="Añadir a la lista de la compra">${this.button('Añadir','todo-add','','plus',{class:'accent-btn'})}</div></section>`;
  }
  noteCard(editable=false) {
    const note=this.value('input_text.stark_nota_hogar','').trim();
    if (!editable && (!note || this.visitorsMode())) return '';
    return `<section class="surface-card"><div class="card-head"><h2>Nota del hogar</h2>${this.icon('note-text-outline')}</div>${note?`<div class="note-body"><p>${houseEscape(note)}</p>${editable?this.button('','clear-note','','close',{class:'icon-only',label:'Borrar nota'}):''}</div>`:'<p class="subtle">Recordatorio visible en el panel del Salón.</p>'}${editable?`<div class="inline-form"><input type="text" data-draft="note" placeholder="Escribir nota visible en la pared…" value="${houseEscape(this.drafts.note)}" aria-label="Nota del hogar">${this.button('Guardar','save-note','','check',{class:'quiet-btn'})}</div>`:''}</section>`;
  }
  announceCard() {
    return `<section class="surface-card"><div class="card-head"><h2>Anuncio al Salón</h2>${this.icon('bullhorn-outline')}</div><p class="subtle">Reproduce un mensaje hablado en la tablet del salón.</p><div class="inline-form"><input type="text" data-draft="announce" placeholder="Ej. Llego en diez minutos…" value="${houseEscape(this.drafts.announce)}" aria-label="Mensaje para anunciar">${this.button('Enviar','announce','','send',{class:'accent-btn'})}</div></section>`;
  }
  presenceCard() {
    if (this.visitorsMode()) return `<section class="surface-card"><div class="card-head"><h2>Visitas</h2>${this.icon('account-multiple-outline')}</div><p class="subtle">Ubicación oculta mientras el hogar está en modo Visitas.</p></section>`;
    const people=Object.values(this._hass.states).filter(s=>s.entity_id.startsWith('person.') && !['person.panel','person.hogar'].includes(s.entity_id));
    return `<section class="surface-card"><div class="card-head"><h2>Personas</h2>${this.icon('account-outline')}</div>${people.length?people.map(person=>{const state=HOUSE_UNKNOWN.has(person.state)?'Sin ubicación':person.state==='home'?'En casa':person.state==='not_home'?'Fuera de casa':person.state;return `<div class="person"><span class="avatar">${houseEscape((person.attributes.friendly_name || 'P').slice(0,1))}</span><span><strong>${houseEscape(person.attributes.friendly_name || person.entity_id)}</strong><small>${houseEscape(state)}</small></span><i class="presence-dot ${person.state==='home'?'home':''}"></i></div>`;}).join(''):'<p class="subtle">Sin ubicación compartida.</p>'}</section>`;
  }
  renderModal(snap) {
    if (!this.modal) return '';
    let title = '', body = '';
    if (this.modal.type === 'room') {
      const room = snap.areas.find(r => r.id === this.modal.id);
      if (!room) return '';
      title = room.name;
      const controls = [];
      if (room.lights.length || room.plugs.length) {
        controls.push(`<div class="modal-group"><h3>Luces y enchufes</h3><div class="device-grid">
          ${room.lights.map(l => this.deviceToggleTile(l.entity_id, l.name, l.on ? (l.pct != null ? `${l.pct} %` : 'Encendida') : 'Apagada', l.on ? 'lightbulb-on' : 'lightbulb-outline', l.on)).join('')}
          ${room.plugs.map(p => this.deviceToggleTile(p.entity_id, p.name, p.on ? (p.watts != null ? `${Math.round(p.watts)} W` : 'Activo') : 'Apagado', p.on ? 'power-plug' : 'power-plug-off-outline', p.on)).join('')}
        </div></div>`);
      }
      if (room.climates.length) {
        controls.push(`<div class="modal-group"><h3>Climatización</h3>${room.climates.map(c => this.climateControlWidget(c)).join('')}</div>`);
      }
      if (room.sensors.length) {
        controls.push(`<div class="modal-group"><h3>Sensores</h3><div class="sensor-grid">${room.sensors.map(s => `<button class="sensor" data-action="more-info" data-value="${houseEscape(s.entity_id)}"><span>${houseEscape(s.attributes.friendly_name || s.entity_id)}</span><strong>${houseEscape(this.sensorValue(s))}</strong></button>`).join('')}</div></div>`);
      }
      if (room.hasTablet) {
        controls.push(`<div class="modal-group"><h3>Panel de pared</h3><div class="ops-actions">${this.button('Modo Standby','script','stark_mostrar_hud','power-standby',{class:'quiet-btn'})}${this.button('Mantener 2 min','script','stark_despertar_tablet','gesture-tap',{class:'quiet-btn'})}</div></div>`);
      }
      if (!controls.length) {
        controls.push(`<p class="calm-empty">Sin luces, enchufes ni clima asignados a ${houseEscape(room.name)} todavía.</p>`);
      }
      body = controls.join('');
    } else if (this.modal.type === 'voice') {
      title = 'Asistente de voz';
      const activeId = this.value('input_select.ia_activa_tablet', 'jarvis');
      const isLocal = this.localAssistant();
      const cards = Object.entries(HOUSE_PROFILES).map(([id, name]) => {
        const meta = HOUSE_AI_META[id] || {code: name, role: 'Asistente IA', tone: ''};
        const selected = activeId === id;
        const allowed = this.actionAllowed('profile', id) && !this.pending.has('profile' + id);
        return `<button class="ai-profile-card ai-${id} ${isLocal ? 'is-local-override' : ''}" data-action="profile" data-value="${houseEscape(id)}" aria-pressed="${selected}" ${allowed ? '' : 'disabled'}>
          <span class="ai-card-emblem">${houseAiSvg(id, 34)}</span>
          <span class="ai-card-copy">
            <span class="ai-card-top"><strong>${houseEscape(meta.code)}</strong>${selected ? '<i class="ai-active-dot" aria-hidden="true"></i>' : ''}</span>
            <small class="ai-card-role">${houseEscape(meta.role)}</small>
            <small class="ai-card-tone">${houseEscape(meta.tone)}</small>
          </span>
        </button>`;
      }).join('');
      body = `
        <div class="modal-group"><h3>Personalidad</h3><div class="assistant-options">${cards}</div></div>
        <div class="modal-group"><div class="assistant-local"><p>${isLocal?'Modo sólo local activado.':'Procesamiento híbrido (local + IA).'}</p>${this.button(isLocal?'Usar perfiles IA':'Usar sólo local','local','','home-lightning-bolt',{class:'quiet-btn'})}</div></div>`;
    } else if (this.modal.type === 'shopping') {
      title = 'Lista de la compra';
      body = this.shoppingCard(false);
    } else if (this.modal.type === 'summary') {
      title = 'Resumen del hogar';
      body = `<p class="summary-text">${houseEscape(this.modal.text)}</p>`;
    } else if (this.modal.type === 'wifi') {
      title = 'Wi-Fi para invitados';
      const raw = this.value('input_text.stark_wifi_invitados','').trim();
      const [ssid, pass] = raw.includes('|') ? raw.split('|', 2) : [raw, ''];
      body = ssid
        ? `<div class="wifi-box"><div><span>Red Wi-Fi</span><strong>${houseEscape(ssid.trim())}</strong></div>${pass?`<div><span>Contraseña</span><strong>${houseEscape(pass.trim())}</strong></div>`:''}</div>`
        : `<p class="subtle">Configura <code>NombreRed|Clave</code> en <code>input_text.stark_wifi_invitados</code>.</p>`;
    }
    return `<div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="${houseEscape(title)}"><div class="modal-sheet"><div class="modal-head"><h2>${houseEscape(title)}</h2>${this.button('','close-modal','','close',{class:'icon-only',label:'Cerrar'})}</div><div class="modal-body">${body}</div></div></div>`;
  }
  pageLink(label, path, icon, description = '') {
    if (!this.routeAllowed(path)) return '';
    return `<button class="nav-tile" data-action="navigate" data-value="${houseEscape(path)}">
      ${this.icon(icon)}<span><strong>${houseEscape(label)}</strong>${description ? `<small>${houseEscape(description)}</small>` : ''}</span>${this.icon('chevron-right')}
    </button>`;
  }
  /* --- Tablet Subviews (Clima, Energía, Rutinas) --- */
  tabletSubView(snap) {
    const screen = this.config.screen || 'rutinas';
    const titles = {clima:'Clima y confort', energia:'Energía y enchufes', rutinas:'Rutinas y temporizador'};
    const back = this.button('Volver a inicio','navigate','/hogar-tablet/inicio','arrow-left',{class:'text-link'});
    const body = screen === 'clima' ? this.climaScreen(snap, 'tablet')
      : screen === 'energia' ? this.energiaScreen(snap, 'tablet')
      : this.routinesCard();
    return `${this.header('tablet', false)}
      <main class="subview-container">
        <div class="subview-head">${back}<h1>${titles[screen] || 'Hogar'}</h1></div>
        ${body}
      </main>${this.renderModal(snap)}`;
  }
  /* --- Mobile Views (Inicio, Clima, Energía, Diario, Rutinas) --- */
  mobileHome(snap) {
    const administration = '/hogar-admin/inicio?desde=movil';
    const adminLink = this._hass.user?.is_admin && this.routeAllowed(administration)
      ? this.button('Administración','navigate',administration,'server-network',{class:'text-link'}) : '';
    const activeSection = snap.activeCount > 0 ? `<section class="surface-card">
      <div class="card-head"><h2>Encendido ahora</h2>${this.button('Apagar todo','all-active-off','','power',{class:'quiet-btn warm-outline'})}</div>
      <div class="device-grid">
        ${snap.lightsOn.map(l => this.deviceToggleTile(l.entity_id, l.name, l.pct != null ? `${l.pct} %` : 'Encendida', 'lightbulb-on', true)).join('')}
        ${snap.plugsOn.map(p => this.deviceToggleTile(p.entity_id, p.name, p.watts != null ? `${Math.round(p.watts)} W` : 'Activo', 'power-plug', true)).join('')}
      </div>
    </section>` : '';

    return `
      <div class="mobile-top-row">
        ${this.inlineModeSwitch(false)}
      </div>
      ${this.kpiStrip(snap, 'mobile')}
      ${activeSection}
      <section class="surface-card">
        <div class="card-head"><h2>Estancias</h2><span class="subtle">${snap.areas.length}</span></div>
        <div class="room-list">${snap.areas.map(r => `<button class="room-list-row ${r.hasActive ? 'is-warm' : ''}" data-action="open-room" data-value="${houseEscape(r.id)}">
          ${this.icon(r.icon)}<span><strong>${houseEscape(r.name)}</strong><small>${houseEscape(r.summary)}</small></span>${this.icon('chevron-right')}
        </button>`).join('')}</div>
      </section>
      <section class="mobile-nav-grid" aria-label="Pantallas">
        ${this.pageLink('Plano 3D','/hogar-movil/plano','cube-outline','Vista espacial')}
        ${this.pageLink('Clima','/hogar-movil/clima','thermometer','Temp. y exterior')}
        ${this.pageLink('Energía','/hogar-movil/energia','lightning-bolt-outline','Enchufes y gasto')}
        ${this.pageLink('Diario','/hogar-movil/diario','clipboard-text-outline','Compra y notas')}
        ${this.pageLink('Rutinas','/hogar-movil/rutinas','gesture-tap-button','Escenas y timer')}
      </section>
      <div class="mobile-footer-actions">
        ${this.button(this.privacyActive() ? 'Salir privacidad' : 'Privacidad','script',this.privacyActive() ? 'stark_salir_privacidad' : 'stark_modo_privacidad','shield-lock-outline',{class:'quiet-btn',selected:this.privacyActive()})}
        ${this.button(`Ambiente · ${({'Automático':'Auto','Día':'Día','Noche':'Noche'})[this.value(this.config.rhythm_entity,'Automático')] || 'Auto'}`,'cycle-rhythm','',this.night() ? 'weather-night' : 'white-balance-sunny',{class:'quiet-btn'})}
        ${adminLink}
      </div>`;
  }
  mobileView(snap) {
    const screen = this.config.screen || 'inicio';
    const titles = {inicio:'Casa', clima:'Clima y confort', energia:'Energía y enchufes', diario:'Diario del hogar', rutinas:'Rutinas'};
    const privacy = this.privacyState();
    const privacyPill = privacy ? `<span class="pill warn" role="status">${this.icon('shield-lock-outline')}${houseEscape(privacy)}</span>` : '';
    let body;
    switch (screen) {
      case 'clima':
      case 'datos':
        body = `${this.climaScreen(snap, 'mobile')}${this.presenceCard()}`;
        break;
      case 'energia':
        body = this.energiaScreen(snap, 'mobile');
        break;
      case 'diario':
        body = `${this.shoppingCard()}${this.noteCard(true)}${this.announceCard()}`;
        break;
      case 'rutinas':
        body = this.routinesCard();
        break;
      default:
        body = this.mobileHome(snap);
    }
    const intro = screen === 'inicio' ? `<div class="mobile-intro-row"><h1>Casa</h1>${privacyPill}</div>`
      : `<div class="mobile-intro-row"><h1>${titles[screen] || 'Casa'}</h1>${privacyPill}</div>`;
    return `<main class="mobile-content">${intro}${body}</main>${this.renderModal(snap)}`;
  }
  /* --- Admin Views --- */
  panelDisplayReason() {
    if (!this.tabletConnected()) return 'Tablet sin conexión';
    const voice = this.value(`assist_satellite.${HOUSE_TABLET}`);
    if (['listening','processing','responding'].includes(voice)) return 'Conversación activa';
    const until = id => this.date(this.entity(id)?.attributes?.finishes_at, true);
    if (this.value('timer.stark_pantalla_activa') === 'active') return `Mantener encendida hasta las ${until('timer.stark_pantalla_activa')}`;
    const mode = this.value('input_select.stark_modo_pantalla');
    if (mode === 'Apagada') return 'Apagado manual';
    if (this.value(this.config.house_mode_entity) === 'Fuera') return 'Casa en modo Fuera';
    const screen = this.value(`switch.${HOUSE_TABLET}_screen`, '');
    if (screen === 'off') return 'Pantalla en reposo según VACA';
    if (screen !== 'on') return 'Estado de pantalla sin confirmar';
    if (mode === 'Siempre encendida') return 'Modo Siempre encendida';
    if (this.value(`binary_sensor.${HOUSE_TABLET}_motion`) === 'on') return 'Movimiento detectado';
    if (this.value('input_boolean.stark_hud_manual') === 'on') return 'Holograma activado manualmente';
    if (this.value('timer.stark_inactividad') === 'active') return `Reposo previsto a las ${until('timer.stark_inactividad')}`;
    if (this.value('timer.stark_sueno_pantalla') === 'active') return `Apagado previsto a las ${until('timer.stark_sueno_pantalla')}`;
    return 'Pantalla activa';
  }
  adminReadouts(rows) {
    return `<dl class="diag-list">${rows.map(([label,value])=>`<div><dt>${houseEscape(label)}</dt><dd>${houseEscape(value)}</dd></div>`).join('')}</dl>`;
  }
  voiceDiagnostics() {
    const engines=this.entity('sensor.stark_estado_gemini')?.attributes?.profiles || {};
    const engineRows=Object.entries(HOUSE_PROFILES).map(([id,name])=>{
      const info=engines[id] || {};
      const ok=info.status==='operativo';
      const lat=info.latency!=null?`${Number(info.latency).toFixed(2)} s`:'—';
      const meta = HOUSE_AI_META[id] || {code: name};
      return `<div class="engine-row ai-${id}"><span class="engine-id">${houseAiSvg(id, 20)}<strong>${houseEscape(meta.code)}</strong></span><span class="status ${ok?'good':'warning'}"><i></i>${houseEscape(info.status || 'sin comprobar')}</span><small>Latencia: ${houseEscape(lat)} · Fallos: ${houseEscape(info.failures ?? 0)}</small></div>`;
    }).join('');
    const connected = this.tabletConnected();
    const battery = Number(this.value(`sensor.${HOUSE_TABLET}_battery`, ''));
    const chargeState = this.value(`binary_sensor.${HOUSE_TABLET}_battery_charging`, '');
    const charging = chargeState === 'on' ? ' · Cargando' : chargeState === 'off' ? ' · Sin cargar' : '';
    const brightness = this.value(`number.${HOUSE_TABLET}_screen_brightness`, '');
    const displayState = [
      ['Pantalla', this.panelDisplayReason()],
      ['Brillo registrado', connected && brightness !== '' ? `${brightness} %` : 'Sin lectura'],
      ['Batería', connected && battery > 0 && battery <= 100 ? `${battery} %${charging}` : 'Sin lectura fiable'],
      ['Asistente activo', connected ? this.value(`select.${HOUSE_TABLET}_assistant`) : 'Panel desconectado'],
      ['Privacidad', this.privacyState() || 'Desactivada'],
      ['Última recuperación VACA', this.date(this.value('input_datetime.stark_recuperacion_vaca', ''))],
    ];
    const vacaDiag=[
      ['Versión VACA', this.value(`sensor.${HOUSE_TABLET}_app_version`)],
      ['Wake word', this.value(`select.${HOUSE_TABLET}_wake_word`)],
      ['Saludo nativo', this.value(`select.${HOUSE_TABLET}_wake_word_sound`)],
      ['Detección cámara', this.value(`select.${HOUSE_TABLET}_motion_detection`)],
      ['Supresión ruido', this.value(`select.${HOUSE_TABLET}_noise_suppression_level`)],
      ['Ruta WebView', this.value(`sensor.${HOUSE_TABLET}_current_path`)],
      ['Briefing matinal', this.value('input_boolean.stark_briefing_matinal')==='on' ? 'Activado' : 'Desactivado'],
      ['Modo asistente', this.localAssistant() ? 'Sólo local' : 'Híbrido (local + IA)'],
    ];
    const numberSettings = [
      ['stark_brillo_dia', 'Brillo de día', '%'],
      ['stark_brillo_noche', 'Brillo de noche', '%'],
      ['stark_brillo_reposo', 'Brillo en reposo', '%'],
      ['stark_volumen_dia', 'Volumen día', '/ 15'],
      ['stark_volumen_noche', 'Volumen noche', '/ 15'],
      ['stark_inactividad', 'Espera reposo', 's'],
      ['stark_apagado_pantalla', 'Apagado LCD', 's'],
      ['stark_tiempo_maximo_ia', 'Timeout IA', 's'],
    ];
    const nightOn = this.value('input_boolean.stark_horario_nocturno') === 'on';
    const settingsGrid = `
      <div class="tuning-grid">
        ${numberSettings.map(([id, label, unit]) => {
          const eid = 'input_number.' + id;
          const st = this.entity(eid);
          return `<label class="tuning-field"><span>${houseEscape(label)}</span><div><input type="number" data-setting-entity="${eid}" aria-label="${houseEscape(label)}" ${this.available(eid) ? '' : 'disabled'} min="${st?.attributes.min ?? 0}" max="${st?.attributes.max ?? 100}" step="${st?.attributes.step ?? 1}" value="${houseEscape(this.value(eid, ''))}"/><small>${houseEscape(unit)}</small></div></label>`;
        }).join('')}
        ${[['stark_noche_inicio', 'Inicio noche'], ['stark_noche_fin', 'Fin noche']].map(([id, label]) => {
          const eid = 'input_datetime.' + id;
          return `<label class="tuning-field"><span>${houseEscape(label)}</span><div><input type="time" data-setting-entity="${eid}" aria-label="${houseEscape(label)}" ${this.available(eid) ? '' : 'disabled'} value="${houseEscape(this.value(eid, '').slice(0, 5))}"/></div></label>`;
        }).join('')}
      </div>
      <div class="ops-actions tuning-footer">
        ${this.button(nightOn ? 'Horario nocturno activo' : 'Horario nocturno desactivado', 'night-schedule-toggle', '', 'weather-night', {class:'quiet-btn', selected:nightOn})}
        ${this.button(this.localAssistant() ? 'Activar perfiles IA' : 'Forzar sólo local', 'local', '', 'home-lightning-bolt', {class:'quiet-btn', selected:this.localAssistant()})}
      </div>`;
    return `<div class="admin-ops-grid">
      <section class="surface-card">
        <div class="card-head"><h2>Panel de pared</h2>${this.icon('tablet-dashboard')}</div>
        ${this.adminReadouts(displayState)}
        <details class="rhythm panel-details" data-detail="panel-config">
          <summary><span>Conexión y diagnóstico VACA</span>${this.icon('chevron-down')}</summary>
          ${this.adminReadouts(vacaDiag)}
          <div class="ops-actions">
            ${this.button('Refrescar tablet','admin-refresh-tablet','','refresh',{class:'quiet-btn'})}
            ${this.button('Recuperar VACA','admin-recover-vaca','','lan-connect',{class:'quiet-btn'})}
            ${this.button(this.value('input_boolean.stark_briefing_matinal')==='on'?'Desactivar resumen matinal':'Activar resumen matinal','briefing-toggle','','weather-sunset-up',{class:'quiet-btn'})}
          </div>
        </details>
      </section>
      <section class="surface-card">
        <div class="card-head"><h2>Motores de asistente</h2>${this.icon('waveform')}</div>
        <div class="engine-list">${engineRows}</div>
        <div class="ops-actions">
          ${this.button('Comprobar acceso','admin-check','','check-network-outline',{class:'accent-btn'})}
          ${this.button('Restablecer circuito','admin-reset','','restart',{class:'quiet-btn'})}
        </div>
      </section>
    </div>
    <section class="surface-card accordion-card">
      <details class="rhythm" data-detail="daily-tuning">
        <summary><span>${this.icon('tune-variant')}Ajustes diarios de brillo, volumen y horario</span>${this.icon('chevron-down')}</summary>
        ${settingsGrid}
      </details>
    </section>`;
  }
  automationRecords() {
    return Object.values(this._hass.states).filter(state =>
      state.entity_id.startsWith('automation.') && !state.attributes.restored
    ).map(state => ({
      entityId: state.entity_id,
      name: state.attributes.friendly_name || state.entity_id,
      status: ['on','off'].includes(state.state) ? state.state : 'unavailable',
      id: state.attributes.id,
      last: state.attributes.last_triggered,
    }));
  }
  automationRows(records) {
    const labels = {on:'Activada', off:'Desactivada', unavailable:'No disponible'};
    return `<ul class="record-list">${records.map(record => {
      const id = record.id ? encodeURIComponent(record.id) : '';
      const name = houseEscape(record.name.replace(/^Stark\s*·\s*/i, ''));
      const edit = id ? '/config/automation/edit/' + id : '/config/automation/show/' + encodeURIComponent(record.entityId);
      return `<li data-automation-state="${record.status}"><div>
        <strong>${name}</strong><small>${record.last ? 'Último disparo · ' + houseEscape(this.date(record.last)) : 'Sin disparos registrados'}</small>
      </div><span class="status ${record.status === 'on' ? 'good' : record.status === 'unavailable' ? 'warning' : ''}"><i></i>${labels[record.status]}</span>
      <div class="ops-actions record-actions">
        ${this.routeAllowed(edit) ? this.button(id ? 'Abrir' : 'Ver','navigate',edit,'open-in-new',{class:'quiet-btn',label:'Abrir ' + record.name}) : ''}
        ${id && record.last && this.routeAllowed('/config/automation') ? this.button('Trazas','navigate','/config/automation/trace/' + id,'transit-connection',{class:'quiet-btn',label:'Trazas de ' + record.name}) : ''}
      </div></li>`;
    }).join('')}</ul>`;
  }
  automationsScreen(automations) {
    const scripts = Object.values(this._hass.states).filter(state => state.entity_id.startsWith('script.') && !state.attributes.restored);
    const options = [
      ['all','Todas',automations.length],
      ['on','Activadas',automations.filter(record => record.status === 'on').length],
      ['off','Desactivadas',automations.filter(record => record.status === 'off').length],
      ['unavailable','No disponibles',automations.filter(record => record.status === 'unavailable').length],
    ];
    const shown = automations.filter(record => this.automationFilter === 'all' || record.status === this.automationFilter)
      .sort((a,b) => a.name.localeCompare(b.name,'es'));
    return `<section class="admin-links section-gap">
      ${this.pageLink('Gestionar automatizaciones','/config/automation/dashboard','robot-outline','Editor de Home Assistant')}
      ${this.pageLink('Scripts','/config/script/dashboard','script-text-outline',`${scripts.length} en Home Assistant`)}
      ${this.pageLink('Escenas','/config/scene/dashboard','palette-outline','Estados guardados')}
    </section>
    <section class="surface-card"><div class="card-head"><h2>Inventario</h2><span class="subtle" aria-live="polite">${shown.length} de ${automations.length}</span></div>
      <div class="ops-actions" role="group" aria-label="Filtrar automatizaciones">${options.map(([value,label,count]) =>
        this.button(`${label} · ${count}`,'automation-filter',value,'',{selected:this.automationFilter === value,class:'quiet-btn'})
      ).join('')}</div>
      ${shown.length ? this.automationRows(shown) : '<p class="empty-records">No hay automatizaciones en este filtro.</p>'}
    </section>`;
  }
  devicesScreen(snap) {
    return `<section class="admin-links overview-links section-gap">
      ${this.pageLink('Integraciones','/config/integrations/dashboard','puzzle-outline','Conectar servicios y dispositivos')}
      ${this.pageLink('Dispositivos','/config/devices/dashboard','devices','Asignar equipos a estancias')}
      ${this.pageLink('Áreas','/config/areas/dashboard','floor-plan','Organizar estancias y plantas')}
      ${this.pageLink('Entidades','/config/entities/dashboard','format-list-bulleted','Ver estados y disponibilidad')}
    </section>
    <section class="surface-card"><div class="card-head"><h2>Inventario por estancia</h2><span class="subtle">${snap.lights.length} luces · ${snap.plugs.length} enchufes · ${snap.climates.length} clima</span></div>
      ${this.adminReadouts(snap.areas.map(area => [area.name, area.summary]))}
    </section>`;
  }
  maintenanceScreen(updates) {
    const backupStatuses = {idle:'En espera',create_backup:'Creando copia',receive_backup:'Recibiendo copia',blocked:'Requiere revisión'};
    const backupStatus = this.value('sensor.backup_backup_manager_state', '');
    return `<div class="admin-ops-grid">
      <section class="surface-card"><div class="card-head"><h2>Copias de seguridad</h2>${this.icon('backup-restore')}</div>
        ${this.adminReadouts([
          ['Gestor de copias', backupStatuses[backupStatus] || backupStatus || 'Sin datos'],
          ['Última copia automática', this.date(this.value('sensor.backup_last_successful_automatic_backup',''))],
          ['Próxima copia automática', this.date(this.value('sensor.backup_next_scheduled_automatic_backup',''))],
          ['Última copia verificada en el PC', this.date(this.value('input_datetime.stark_ultima_copia_externa',''))],
        ])}
        ${this.routeAllowed('/config/backup') ? this.button('Abrir copias','navigate','/config/backup','arrow-right',{class:'text-link card-footer-link'}) : ''}
      </section>
      <section class="surface-card"><div class="card-head"><h2>Actualizaciones pendientes</h2><span class="subtle">${updates.length}</span></div>
        ${updates.length ? this.adminReadouts(updates.map(state => [
          state.attributes.friendly_name || state.entity_id,
          [state.attributes.installed_version,state.attributes.latest_version].filter(Boolean).join(' → ') || 'Versión sin informar',
        ])) : '<p class="subtle">No hay actualizaciones pendientes.</p>'}
        ${this.routeAllowed('/config/updates') ? this.button('Abrir actualizaciones','navigate','/config/updates','arrow-right',{class:'text-link card-footer-link'}) : ''}
      </section>
    </div>
    <section class="admin-links">
      ${this.pageLink('Reparaciones','/config/repairs','wrench-outline')}
      ${this.pageLink('Registros','/config/logs','text-box-search-outline')}
      ${this.pageLink('Sistema','/config/system','server-outline')}
    </section>`;
  }
  adminOverview(snap, automations, updates) {
    const active = automations.filter(record => record.status === 'on').length;
    const backup = this.value('sensor.backup_last_successful_automatic_backup','');
    const backupAge = (Date.now() - Date.parse(backup)) / 3600000;
    const backupWarning = !Number.isFinite(backupAge) || backupAge > 48 ||
      this.value('binary_sensor.stark_copia_externa_atrasada','') === 'on' ||
      this.value('sensor.backup_backup_manager_state','') === 'blocked';
    const recent = automations.filter(record => Number.isFinite(Date.parse(record.last)))
      .sort((a,b) => Date.parse(b.last) - Date.parse(a.last)).slice(0,4);
    const totalDevices = snap.lights.length + snap.plugs.length + snap.climates.length + snap.power.count;
    return `<div class="admin-metrics">
      <div><span>Automatizaciones</span><strong>${active}<small> / ${automations.length}</small></strong><p>Activas</p></div>
      <div><span>Domótica conectada</span><strong>${totalDevices}</strong><p>${snap.lights.length} luces · ${snap.plugs.length} enchufes · ${snap.power.value != null ? Math.round(snap.power.value) + ' W' : '0 W'}</p></div>
      <div class="${backupWarning ? 'metric-warning' : ''}"><span>Última copia</span><strong class="status-value">${houseEscape(this.date(backup))}</strong><p>${backupWarning ? 'Revisar copias' : 'Copia reciente'}</p></div>
      <div class="${this.tabletConnected() ? '' : 'metric-warning'}"><span>Panel de pared</span><strong class="status-value">${this.tabletConnected() ? 'Conectado' : 'Sin conexión'}</strong><p>${this.localAssistant() ? 'Modo local' : this.assistantName()}</p></div>
    </div>
    <section class="admin-links overview-links section-gap">
      ${this.pageLink('Automatizaciones','/hogar-admin/automatizaciones','robot-outline','Inventario, estado y trazas')}
      ${this.pageLink('Dispositivos','/hogar-admin/dispositivos','devices','Integraciones, luces, enchufes y áreas')}
      ${this.pageLink('Voz y panel','/hogar-admin/voz-panel','waveform','Asistentes, pantalla y ajustes diarios')}
      ${this.pageLink('Mantenimiento','/hogar-admin/mantenimiento','shield-check-outline',updates.length ? `${updates.length} actualizaciones pendientes` : 'Copias, actualizaciones y registros')}
    </section>
    <section class="surface-card">
      <div class="card-head"><h2>Últimos disparos</h2></div>
      ${recent.length ? this.automationRows(recent) : '<p class="empty-records">Todavía no hay disparos registrados.</p>'}
    </section>`;
  }
  adminView(snap) {
    const mobileHome = '/hogar-movil/inicio';
    const backToMobile = this.routeAllowed(mobileHome)
      ? this.button('Volver a Casa','navigate',mobileHome,'arrow-left',{class:'text-link'}) : '';
    if (!this._hass.user?.is_admin) return `${this.header('admin')}<main class="restricted"><h1>Acceso de administración</h1><p>Esta pantalla requiere una cuenta administradora.</p>${backToMobile}</main>`;
    const screen = this.config.screen || 'inicio';
    const titles = {inicio:'Resumen del sistema', automatizaciones:'Automatizaciones', dispositivos:'Dispositivos y estancias', 'voz-panel':'Voz y panel de pared', mantenimiento:'Mantenimiento'};
    const automations = this.automationRecords();
    const updates = Object.values(this._hass.states).filter(state => state.entity_id.startsWith('update.') && state.state === 'on');
    let body;
    switch (screen) {
      case 'automatizaciones': body = this.automationsScreen(automations); break;
      case 'dispositivos': body = this.devicesScreen(snap); break;
      case 'voz-panel': body = this.voiceDiagnostics(); break;
      case 'mantenimiento': body = this.maintenanceScreen(updates); break;
      default: body = this.adminOverview(snap, automations, updates);
    }
    const fromMobile = new URLSearchParams(location.search).get('desde') === 'movil' || window.householdNavigation?.assignedExperience === 'mobile';
    return `${this.header('admin')}
      <main class="admin-content">
        <div class="admin-return ${fromMobile ? 'from-mobile' : ''}">${backToMobile}</div>
        <section class="admin-intro">
          <h1>${titles[screen] || titles.inicio}</h1>
          ${screen !== 'inicio' ? '<ha-menu-button></ha-menu-button>' : ''}
          ${screen === 'inicio' ? `<div class="version"><span>Home Assistant</span><strong>${houseEscape(this._hass.config.version || '—')}</strong></div>` : ''}
        </section>
        ${body}
      </main>${this.renderModal(snap)}`;
  }
  /* --- Persistent Live 3D Page Renderer (Zero WebGL Teardown) --- */
  renderLive3DPage(page, experience, snap) {
    const mode = experience === 'tablet' ? 'tablet-home-3d' : 'mobile-plan-3d';
    page.className = `page ${experience} ${this.night() ? 'night' : ''} live-3d-page ${this.planExpanded ? 'plan-expanded' : ''}`;
    if (page.dataset.layoutMode !== mode) {
      this.floorplanEl = null;
      this.floorplanConfigSig = '';
      page.dataset.layoutMode = mode;
      page.innerHTML = experience === 'tablet'
        ? `<div data-slot="header"></div>
           <div data-slot="kpis"></div>
           <main class="wallpanel-split">
             <div class="left-column">
               <section class="control-surface" data-slot="controls" aria-label="Control directo del hogar"></section>
               <div data-slot="pulse"></div>
             </div>
             <div class="right-column">
               <div data-slot="forecast"></div>
               <section class="plan-3d-frame" aria-label="Plano 3D interactivo">
                 <div class="stage-3d-canvas-host" data-3d-host></div>
                 <div class="stage-3d-overlay" data-slot="plan-overlay"></div>
               </section>
             </div>
           </main>
           <div data-slot="actions"></div>
           <div data-slot="modal"></div>
           <div data-slot="notice"></div>`
        : `<div data-slot="header"></div>
           <main class="mobile-plan-shell">
             <section class="plan-3d-frame mobile-stage-3d" aria-label="Plano 3D interactivo">
               <div class="stage-3d-canvas-host" data-3d-host></div>
               <div class="stage-3d-overlay" data-slot="plan-overlay"></div>
             </section>
             <section class="mobile-room-tray" data-slot="mobile-tray" aria-label="Controles de estancia"></section>
           </main>
           <div data-slot="modal"></div>
           <div data-slot="notice"></div>`;
    }
    const headerSlot = page.querySelector('[data-slot="header"]');
    const kpiSlot = page.querySelector('[data-slot="kpis"]');
    const controlsSlot = page.querySelector('[data-slot="controls"]');
    const pulseSlot = page.querySelector('[data-slot="pulse"]');
    const overlaySlot = page.querySelector('[data-slot="plan-overlay"]');
    const forecastSlot = page.querySelector('[data-slot="forecast"]');
    const actionsSlot = page.querySelector('[data-slot="actions"]');
    const mobileTray = page.querySelector('[data-slot="mobile-tray"]');
    const modalSlot = page.querySelector('[data-slot="modal"]');
    const noticeSlot = page.querySelector('[data-slot="notice"]');

    if (headerSlot) {
      headerSlot.innerHTML = experience === 'tablet'
        ? this.header('tablet', false)
        : `<div class="mobile-intro-row mobile-plan-head"><h1>Plano 3D</h1></div>`;
    }
    if (kpiSlot) kpiSlot.innerHTML = this.kpiStrip(snap, 'tablet');
    if (controlsSlot) controlsSlot.innerHTML = this.tabletControlPanel(snap);
    if (pulseSlot) pulseSlot.innerHTML = this.tabletHomePulseCard();
    if (overlaySlot) overlaySlot.innerHTML = this.planOverlayHtml(snap, experience);
    if (forecastSlot) forecastSlot.innerHTML = this.tabletForecastStrip();
    if (actionsSlot) actionsSlot.innerHTML = this.tabletActionBar();
    if (mobileTray) {
      const room = snap.areas.find(a => a.id === this.selectedRoom) || snap.areas[0];
      mobileTray.innerHTML = `<div class="tray-head"><strong>${houseEscape(room.name)}</strong><small>${houseEscape(room.summary)}</small></div>
        ${room.lights.length || room.plugs.length
          ? `<div class="device-grid">${room.lights.map(l => this.deviceToggleTile(l.entity_id, l.name, l.on ? 'Encendida' : 'Apagada', l.on ? 'lightbulb-on' : 'lightbulb-outline', l.on)).join('')}${room.plugs.map(p => this.deviceToggleTile(p.entity_id, p.name, p.on ? (p.watts != null ? `${Math.round(p.watts)} W` : 'Activo') : 'Apagado', p.on ? 'power-plug' : 'power-plug-off-outline', p.on)).join('')}</div>`
          : `<p class="calm-empty">Sin dispositivos asignados en ${houseEscape(room.short)} todavía.</p>`}`;
    }
    if (modalSlot) modalSlot.innerHTML = this.renderModal(snap);
    if (noticeSlot) noticeSlot.innerHTML = this.message ? `<div class="notice" role="status">${houseEscape(this.message)}</div>` : '<span class="screen-reader" role="status"></span>';
    this.ensureFloorplanMounted(page.querySelector('[data-3d-host]'), snap);
  }
  render() {
    if (!this._hass || !this.config) return;
    const focused=this.shadowRoot.activeElement;
    if (focused && focused.tagName === 'INPUT') {
      const draftKey = focused.dataset.draft;
      if (draftKey) this.drafts[draftKey] = focused.value;
      return;
    }
    const focusKey=focused?.dataset?.action ? [focused.dataset.action,focused.dataset.value] : null;
    const openDetails=[...this.shadowRoot.querySelectorAll('details[open][data-detail]')].map(node=>node.dataset.detail);
    const experience=this.config.experience || 'tablet';
    const snap = this.householdSnapshot();
    let page=this.shadowRoot.querySelector('.page');
    if (!page) {
      this.shadowRoot.innerHTML=`<style>${this.styles()}</style><ha-card><div class="page"></div></ha-card>`;
      page=this.shadowRoot.querySelector('.page');
    }
    if (this.usesLive3D()) {
      this.renderLive3DPage(page, experience, snap);
    } else {
      delete page.dataset.layoutMode;
      this.floorplanEl = null;
      this.floorplanConfigSig = '';
      const content=experience==='admin'?this.adminView(snap):experience==='mobile'?this.mobileView(snap):this.tabletSubView(snap);
      const notice=this.message?`<div class="notice" role="status">${houseEscape(this.message)}</div>`:'<span class="screen-reader" role="status"></span>';
      page.className=`page ${experience} ${this.night()?'night':''}`;
      page.innerHTML=content+notice;
    }
    for (const name of openDetails) this.shadowRoot.querySelector(`details[data-detail="${name}"]`)?.setAttribute('open','');
    if (focusKey) [...this.shadowRoot.querySelectorAll('button[data-action]')].find(button=>button.dataset.action===focusKey[0] && button.dataset.value===focusKey[1] && !button.disabled)?.focus({preventScroll:true});
  }
  styles() { return `
    :host{
      display:block;color:var(--primary-text-color,#e6edf5);
      font-family:var(--primary-font-family,'SF Pro Display',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif);
      --bg:#09111c;--surface:#0e1726;--surface-2:#131f33;--ink:#e7eef6;--muted:#8599af;
      --line:rgba(148,179,206,.14);--line-hi:rgba(148,179,206,.28);
      --accent:#8ad7f5;--accent-soft:rgba(138,215,245,.13);
      --warm:#e8b878;--warm-soft:rgba(232,184,120,.14);
      --ok:#8ecfae;--ease:cubic-bezier(.23,1,.32,1);
      font-variant-numeric:tabular-nums;
    }
    *{box-sizing:border-box}
    ha-card{display:block;background:transparent;border:0;border-radius:0;box-shadow:none;overflow:visible}
    .page{max-width:1420px;margin:auto;padding:14px 18px 18px;min-height:calc(100dvh - var(--header-height,56px))}
    .page.night{--bg:#070c14;--surface:#0b1320;--surface-2:#101b2c;--ink:#d6e1ec;--muted:#72869c;--accent:#6da8c7;--line:rgba(130,160,190,.12)}

    h1,h2,h3,p{margin:0}
    h1{font-size:clamp(22px,2.4vw,30px);font-weight:500;letter-spacing:-.03em;line-height:1.12}
    h2{font-size:14.5px;font-weight:500;letter-spacing:-.01em;color:var(--ink)}
    h3,.micro-label{font-size:10.5px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.09em;margin-bottom:8px;display:block}
    p{font-size:13px;color:var(--muted);line-height:1.5}
    .subtle{font-size:12px;color:var(--muted)}
    .calm-empty{font-size:12.5px;color:var(--muted);line-height:1.55;padding:4px 0}

    button{
      appearance:none;font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line);
      border-radius:10px;min-height:38px;padding:7px 12px;cursor:pointer;
      display:inline-flex;align-items:center;justify-content:center;gap:7px;font-size:12.5px;line-height:1.2;
      transition:background-color 140ms var(--ease),border-color 140ms var(--ease),transform 100ms var(--ease);
    }
    button:hover:not(:disabled){background:var(--surface-2);border-color:var(--line-hi)}
    button:active:not(:disabled){transform:scale(.982)}
    button:focus-visible,summary:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
    button:disabled{opacity:.4;cursor:not-allowed}
    button[aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent);color:var(--ink)}
    button ha-icon{--mdc-icon-size:17px;flex-shrink:0}
    .accent-btn{background:var(--accent);border-color:var(--accent);color:#091420;font-weight:500}
    .accent-btn:hover:not(:disabled){filter:brightness(1.07)}
    .quiet-btn{background:transparent;border-color:var(--line);min-height:34px;padding:5px 10px;font-size:12px;border-radius:8px}
    .warm-outline{border-color:rgba(232,184,120,.45);color:var(--warm)}
    .warm-outline:hover:not(:disabled){background:var(--warm-soft);border-color:var(--warm)}
    .text-link{background:transparent;border-color:transparent;padding:4px 0;min-height:30px;color:var(--accent);font-size:12.5px}
    .text-link:hover:not(:disabled){background:transparent;border-color:transparent;filter:brightness(1.18)}
    .icon-only{min-height:32px;min-width:32px;padding:4px;background:transparent;border-color:transparent;color:var(--muted)}
    .icon-circle{min-width:36px;width:36px;height:36px;padding:0;border-radius:999px}
    input[type=text],input[type=number],input[type=time]{min-width:0;min-height:36px;padding:7px 11px;border-radius:8px;border:1px solid var(--line);background:rgba(6,12,20,.65);color:var(--ink);font:inherit;font-size:13px}
    input[type=text]{flex:1}

    /* TOP BAR */
    .topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:10px;border-bottom:1px solid var(--line);margin-bottom:10px}
    .wordmark,.topbar-right,.header-voice,.card-head,.ops-actions,.inline-form,.segments,.modal-head,.note-body,.person{display:flex;align-items:center}
    .wordmark{gap:8px;font-size:15px;font-weight:500;min-width:0}
    .wordmark ha-icon{color:var(--accent);--mdc-icon-size:20px}
    .area-tag{font-size:11.5px;color:var(--muted);padding-left:8px;border-left:1px solid var(--line)}
    .topbar-center{display:flex;justify-content:center}
    .topbar-right{gap:12px;justify-content:flex-end}
    .header-voice{gap:6px}
    .header-voice .muted{border-color:rgba(232,184,120,.45);color:var(--warm)}
    .ai-jarvis{--ai-main:#ffa630;--ai-hot:#ffe29e;--ai-rgb:255,166,48}
    .ai-friday{--ai-main:#f27c57;--ai-hot:#ffdebf;--ai-rgb:242,124,87}
    .ai-svg{flex-shrink:0;color:var(--ai-main);display:block}
    .ai-header-pill{padding:5px 11px 5px 8px;gap:7px;font-weight:500}
    .ai-header-pill.ai-jarvis,.ai-header-pill.ai-friday{border-color:rgba(var(--ai-rgb),.34);background:rgba(var(--ai-rgb),.07);color:var(--ink)}
    .ai-header-pill.ai-jarvis:hover:not(:disabled),.ai-header-pill.ai-friday:hover:not(:disabled){border-color:rgba(var(--ai-rgb),.62);background:rgba(var(--ai-rgb),.13)}
    .ai-header-pill.ai-local{border-color:rgba(138,215,245,.38);background:var(--accent-soft);color:var(--accent)}
    .clock-block{text-align:right;line-height:1.1}
    .live-clock{display:block;font-size:22px;font-weight:500;letter-spacing:-.03em}
    .date{font-size:11px;color:var(--muted)}
    .account{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted)}
    .pill{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:11px;border:1px solid var(--line);color:var(--muted)}
    .pill.warn{border-color:rgba(232,184,120,.5);color:var(--warm);background:var(--warm-soft)}
    .pill ha-icon{--mdc-icon-size:13px}
    .timer-inline{display:inline-flex;align-items:center;gap:6px;padding:2px 4px 2px 9px;border-radius:999px;border:1px solid var(--accent);background:var(--accent-soft);font-size:12px}
    .timer-inline ha-icon{--mdc-icon-size:14px;color:var(--accent)}
    .timer-x{min-height:22px;min-width:22px;padding:0;border:0;background:transparent;color:var(--muted)}

    /* INLINE HOUSE MODE SEGMENT */
    .mode-inline{display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:10px;background:var(--surface);border:1px solid var(--line)}
    .mode-seg{min-height:30px;padding:4px 12px;font-size:12px;border:0;border-radius:7px;background:transparent;color:var(--muted)}
    .mode-seg[aria-pressed=true]{background:var(--surface-2);color:var(--ink);border:0;box-shadow:inset 0 0 0 1px var(--line-hi)}
    .pill-action{min-height:28px;padding:3px 9px;font-size:11.5px;margin-left:4px;border-radius:7px}

    /* UNIFIED 4-KPI MINIMALIST STRIP */
    .kpi-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin-bottom:12px}
    .kpi-cell{position:relative;display:flex;align-items:center;justify-content:space-between;border-right:1px solid var(--line);min-width:0}
    .kpi-cell:last-child{border-right:0}
    .kpi-hit,.kpi-static{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;padding:10px 14px;text-align:left;background:transparent;border:0;border-radius:0;min-height:64px}
    .kpi-hit:hover{background:rgba(148,179,206,.05)}
    .kpi-label{display:inline-flex;align-items:center;gap:5px;font-size:11px;color:var(--muted);letter-spacing:.02em}
    .kpi-label ha-icon{--mdc-icon-size:14px;color:var(--muted)}
    .kpi-value{font-size:17px;font-weight:500;letter-spacing:-.02em;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
    .kpi-sub{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
    .kpi-cell.is-warm .kpi-label ha-icon,.kpi-cell.is-warm .kpi-value{color:var(--warm)}
    .kpi-cell.is-accent .kpi-label ha-icon{color:var(--accent)}
    .kpi-action{margin-right:10px;min-height:28px;padding:3px 9px;font-size:11px;border-radius:7px;border-color:rgba(232,184,120,.4);color:var(--warm);background:var(--warm-soft);flex-shrink:0}
    .kpi-strip.mobile{grid-template-columns:repeat(2,minmax(0,1fr))}
    .kpi-strip.mobile .kpi-cell:nth-child(2){border-right:0}
    .kpi-strip.mobile .kpi-cell:nth-child(-n+2){border-bottom:1px solid var(--line)}

    /* WALL PANEL MAIN SPLIT (left: room controls + home pulse | right: 12h forecast + lowered 3D plan) */
    .page.tablet.live-3d-page{max-width:none;padding:10px 16px 12px;height:calc(100dvh - var(--header-height,56px));min-height:0;display:flex;flex-direction:column;gap:10px;overflow:hidden}
    .page.tablet.live-3d-page .topbar{margin-bottom:0}
    .page.tablet.live-3d-page .kpi-strip{margin-bottom:0}
    .wallpanel-split{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.02fr) minmax(0,0.98fr);gap:12px;align-items:stretch}
    .left-column,.right-column{display:flex;flex-direction:column;gap:10px;min-height:0;min-width:0}
    .left-column .control-surface{flex:1;min-height:0}
    .right-column .plan-3d-frame{flex:1;min-height:220px;height:auto}
    .page.plan-expanded .wallpanel-split{grid-template-columns:1fr}
    .page.plan-expanded .left-column,.page.plan-expanded [data-slot="forecast"],.page.plan-expanded [data-slot="actions"]{display:none}

    /* LEFT CONTROL SURFACE */
    .control-surface{display:flex;flex-direction:column;min-height:0;background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden}
    .room-tabs{display:flex;align-items:center;gap:2px;padding:6px 10px 0;border-bottom:1px solid var(--line);overflow-x:auto}
    .room-tab{position:relative;min-height:38px;padding:6px 12px 9px;border:0;border-radius:0;background:transparent;color:var(--muted);font-size:13px;font-weight:450;white-space:nowrap}
    .room-tab:hover{background:transparent;color:var(--ink)}
    .room-tab[aria-selected=true]{color:var(--ink);font-weight:500}
    .room-tab[aria-selected=true]::after{content:'';position:absolute;left:10px;right:10px;bottom:0;height:2px;background:var(--accent);border-radius:2px}
    .room-tab i{width:6px;height:6px;border-radius:50%;background:var(--warm);display:inline-block}
    .room-stage{flex:1;min-height:0;overflow-y:auto;padding:13px 16px;display:flex;flex-direction:column;gap:10px}
    .room-stage-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .room-stage-head h2{font-size:16px;font-weight:500}
    .room-stage-head p{font-size:12px;color:var(--muted);margin-top:2px}
    .room-stage-body{display:flex;flex-direction:column;gap:10px;flex:1}

    .panel-inline-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(7,14,24,.45)}
    .panel-inline-meta{display:flex;align-items:center;gap:10px;min-width:0}
    .panel-inline-meta ha-icon{--mdc-icon-size:20px;color:var(--accent);flex-shrink:0}
    .panel-inline-meta strong,.panel-inline-meta small{display:block}
    .panel-inline-meta strong{font-size:13px;font-weight:500;color:var(--ink)}
    .panel-inline-meta small{font-size:11.5px;color:var(--muted);margin-top:1px}
    .panel-inline-actions{display:flex;align-items:center;gap:6px;flex-shrink:0}

    /* LEFT BOTTOM PULSE CARD (Shopping + People / Note / Summary) */
    .home-pulse-card{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,0.92fr);background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden;min-height:142px;flex-shrink:0}
    .pulse-col{padding:11px 14px;display:flex;flex-direction:column;gap:8px;min-width:0}
    .pulse-col+.pulse-col{border-left:1px solid var(--line)}
    .pulse-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .pulse-head>span{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:500;color:var(--muted);text-transform:uppercase;letter-spacing:.07em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pulse-head>span ha-icon{--mdc-icon-size:15px;color:var(--accent);flex-shrink:0}
    .pulse-head .text-link{min-height:24px;padding:0;font-size:12px}
    .pulse-todo{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
    .pulse-todo-btn{width:100%;justify-content:flex-start;min-height:30px;padding:4px 8px;border-radius:8px;background:rgba(7,14,24,.45);border-color:var(--line);font-size:12.5px;text-align:left}
    .pulse-todo-btn ha-icon{--mdc-icon-size:15px;color:var(--accent)}
    .pulse-todo-btn span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pulse-empty{padding:4px 0}
    .pulse-people{display:flex;flex-direction:column;gap:6px}
    .pulse-person{display:flex;align-items:center;gap:8px;font-size:13px;padding:4px 0}
    .pulse-person .presence-dot{margin-left:0;flex-shrink:0}
    .pulse-person strong{font-weight:500;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pulse-person span{margin-left:auto;font-size:11.5px;color:var(--muted);white-space:nowrap}
    .note-inline.compact{padding:6px 9px;font-size:11.5px;gap:6px}
    .note-inline.compact span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

    .device-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:8px}
    .device-tile{justify-content:flex-start;text-align:left;min-height:56px;padding:9px 11px;border-radius:10px;background:rgba(7,14,24,.45);border:1px solid var(--line)}
    .device-tile.is-on{background:var(--warm-soft);border-color:rgba(232,184,120,.48)}
    .device-tile-icon{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;background:rgba(148,179,206,.08);color:var(--muted);flex-shrink:0}
    .device-tile.is-on .device-tile-icon{background:rgba(232,184,120,.2);color:var(--warm)}
    .device-tile-text{min-width:0;display:flex;flex-direction:column;gap:2px}
    .device-tile-text strong{font-size:12.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .device-tile-text small{font-size:11px;color:var(--muted)}
    .device-tile.is-on .device-tile-text small{color:var(--warm)}

    .room-sensor-chips{display:flex;flex-wrap:wrap;gap:7px}
    .sensor-chip{min-height:36px;padding:6px 11px;border-radius:9px;background:rgba(7,14,24,.45);border:1px solid var(--line);font-size:12px;gap:8px}
    .sensor-chip span{color:var(--muted)}.sensor-chip strong{color:var(--ink);font-weight:500}

    /* COMPACT 12-HOUR WEATHER FORECAST STRIP (in right column above 3D plan) */
    .forecast-strip-card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:8px 12px 9px;display:flex;flex-direction:column;gap:6px;flex-shrink:0}
    .forecast-strip-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .forecast-strip-head .text-link{min-height:24px;padding:0;font-size:12px}
    .forecast-strip-title{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:500;color:var(--muted);text-transform:uppercase;letter-spacing:.07em;min-width:0}
    .forecast-rain{display:inline-flex;align-items:center;gap:4px;text-transform:none;letter-spacing:0;font-size:11px;color:var(--accent);background:var(--accent-soft);padding:2px 7px;border-radius:999px;white-space:nowrap}
    .forecast-rain ha-icon{--mdc-icon-size:12px}
    .hourly-12-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:2px;align-items:center}
    .hour-cell-12{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10px;color:var(--muted);padding:2px 0;border-right:1px solid rgba(148,179,206,.07)}
    .hour-cell-12:last-child{border-right:0}
    .hour-cell-12 ha-icon{--mdc-icon-size:15px;color:var(--accent)}
    .hour-cell-12 strong{font-size:11.5px;font-weight:500;color:var(--ink)}

    /* BALANCED BOTTOM ACTION BAR (moderate prominence) */
    .tablet-action-bar{display:flex;align-items:center;gap:8px}
    .bar-btn{flex:1;min-width:0;min-height:44px;padding:8px 10px;font-size:12.5px;font-weight:450;border-radius:11px;background:var(--surface);border:1px solid var(--line);color:var(--ink);white-space:nowrap}
    .bar-btn ha-icon{--mdc-icon-size:17px;color:var(--accent)}
    .bar-btn[aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent)}
    .bar-sleep{flex:0.85;background:rgba(14,23,38,.72);color:var(--muted)}
    .bar-sleep ha-icon{color:var(--muted)}
    .bar-sleep:hover:not(:disabled){color:var(--ink)}.bar-sleep:hover:not(:disabled) ha-icon{color:var(--accent)}

    .hourly-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(48px,1fr));gap:6px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}
    .hour-cell{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11px;color:var(--muted)}
    .hour-cell ha-icon{--mdc-icon-size:17px;color:var(--accent)}
    .hour-cell strong{font-size:12.5px;font-weight:500;color:var(--ink)}
    .note-inline{display:flex;align-items:center;gap:8px;padding:8px 11px;border-radius:9px;background:var(--accent-soft);font-size:12px;color:var(--ink)}
    .note-inline ha-icon{--mdc-icon-size:16px;color:var(--accent)}

    /* RIGHT CALM 3D PLAN FRAME (lowered beneath forecast, clean controls without room chip) */
    .plan-3d-frame{position:relative;min-height:240px;height:100%;border-radius:14px;overflow:hidden;border:1px solid var(--line);background:#0b1421}
    .page.night .plan-3d-frame{background:#08101c}
    .stage-3d-canvas-host{position:absolute;inset:0;width:100%;height:100%}
    .stage-3d-canvas-host household-floorplan{display:block;width:100%;height:100%}
    .stage-3d-loading{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:var(--muted);font-size:12.5px}
    .stage-3d-loading ha-icon{--mdc-icon-size:28px;color:var(--accent)}
    .stage-3d-overlay{position:absolute;inset:0;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;padding:10px}
    .plan-top-bar,.plan-bottom-bar{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .plan-view-pills,.plan-top-right{display:flex;align-items:center;gap:5px;pointer-events:auto}
    .plan-chip{min-height:32px;padding:4px 10px;font-size:11.5px;border-radius:8px;background:rgba(10,18,30,.78);backdrop-filter:blur(8px);border-color:var(--line-hi);color:var(--ink)}
    .plan-chip[aria-pressed=true]{background:rgba(138,215,245,.18);border-color:var(--accent)}
    .plan-bottom-bar{pointer-events:auto;justify-content:flex-start;flex-wrap:wrap;gap:5px}
    .plan-room-pill{min-height:30px;padding:4px 10px;font-size:11.5px;border-radius:8px;background:rgba(10,18,30,.8);backdrop-filter:blur(8px);border-color:var(--line);color:var(--muted)}
    .plan-room-pill[aria-pressed=true]{background:rgba(138,215,245,.18);border-color:var(--accent);color:var(--ink)}
    .plan-room-pill.is-warm{border-color:rgba(232,184,120,.45)}
    .plan-room-pill i{width:6px;height:6px;border-radius:50%;background:var(--warm);display:inline-block}
    .plan-room-pill strong{color:var(--accent);font-weight:500}

    /* CLIMATE CONTROLS */
    .climate-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(7,14,24,.4)}
    .climate-info strong,.climate-info small{display:block}
    .climate-stepper{display:inline-flex;align-items:center;gap:8px}
    .step-btn{min-width:34px;min-height:34px;padding:0;border-radius:8px}
    .climate-target{font-size:18px;font-weight:500;min-width:44px;text-align:center}
    .climate-modes{display:flex;gap:4px;flex-wrap:wrap;width:100%}
    .mini-seg{min-height:30px;padding:4px 10px;font-size:11.5px;border-radius:7px}

    /* SUBVIEWS & SHARED CARDS */
    .surface-card{background:var(--surface);border:1px solid var(--line);border-radius:13px;padding:15px}
    .surface-card.accordion-card{padding:8px 15px}
    .card-head{justify-content:space-between;gap:10px;margin-bottom:12px}
    .card-head>ha-icon{color:var(--muted);--mdc-icon-size:19px}
    .card-footer-link{margin-top:10px}
    .subview-container{max-width:1120px;margin:auto}
    .subview-head{display:flex;align-items:center;gap:14px;margin-bottom:16px}
    .subview-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .subview-grid.mobile{grid-template-columns:1fr}
    .subview-stack{display:flex;flex-direction:column;gap:12px}
    .span-full{grid-column:1/-1}
    .big-stat{font-size:34px;font-weight:400;letter-spacing:-.04em;margin-bottom:4px}
    .rain-hint{display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:5px 9px;border-radius:8px;background:var(--accent-soft);font-size:12px;color:var(--accent)}
    .room-comfort-list,.room-list{display:flex;flex-direction:column}
    .comfort-row{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid var(--line);font-size:13px}
    .comfort-hit{width:100%;border:0;border-top:1px solid var(--line);border-radius:0;background:transparent;padding:10px 4px;min-height:42px}
    .comfort-hit:hover{background:rgba(148,179,206,.05)}
    .comfort-row:first-child{border-top:0;padding-top:2px}
    .comfort-row:last-child{padding-bottom:2px}
    .comfort-row>span{display:inline-flex;align-items:center;gap:8px}
    .comfort-row ha-icon{--mdc-icon-size:17px;color:var(--accent)}
    .comfort-vals{gap:10px}.comfort-vals small{color:var(--muted);font-size:12px}

    /* MOBILE */
    .mobile-content{display:flex;flex-direction:column;gap:12px}
    .mobile-intro-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .mobile-top-row .mode-inline{width:100%;display:grid;grid-template-columns:repeat(3,1fr)}
    .room-list-row{width:100%;justify-content:flex-start;text-align:left;padding:11px 6px;border:0;border-top:1px solid var(--line);border-radius:0;background:transparent}
    .room-list-row:first-child{border-top:0;padding-top:4px}
    .room-list-row:last-child{padding-bottom:4px}
    .room-list-row:hover{background:rgba(148,179,206,.05)}
    .room-list-row>ha-icon:first-child{color:var(--accent);--mdc-icon-size:20px}
    .room-list-row.is-warm>ha-icon:first-child{color:var(--warm)}
    .room-list-row>span{flex:1;margin:0 10px;min-width:0}
    .room-list-row strong,.room-list-row small{display:block}
    .room-list-row small{font-size:11.5px;color:var(--muted);margin-top:2px}
    .room-list-row>ha-icon:last-child{color:var(--muted)}
    .mobile-nav-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    .mobile-nav-grid .nav-tile:last-child:nth-child(odd){grid-column:1/-1}
    .nav-tile{min-height:62px;justify-content:flex-start;padding:10px 12px;gap:10px;text-align:left}
    .nav-tile>ha-icon:first-child{color:var(--accent);--mdc-icon-size:20px}
    .nav-tile>ha-icon:last-child{margin-left:auto;color:var(--muted);--mdc-icon-size:16px}
    .nav-tile strong,.nav-tile small{display:block}
    .nav-tile strong{font-size:13px;font-weight:500}
    .nav-tile small{font-size:11px;color:var(--muted);margin-top:2px}
    .mobile-footer-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}

    /* MOBILE 3D PLANO */
    .page.mobile.live-3d-page{padding:10px 12px 14px;display:flex;flex-direction:column;height:calc(100dvh - var(--header-height,56px));min-height:520px}
    .mobile-plan-head{margin-bottom:8px}
    .mobile-plan-shell{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px}
    .mobile-stage-3d{flex:1;min-height:300px}
    .mobile-room-tray{background:var(--surface);border:1px solid var(--line);border-radius:13px;padding:12px}
    .tray-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:8px}
    .tray-head small{font-size:11.5px;color:var(--muted)}

    /* TODO / NOTES / MODALS */
    .todo-list{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:6px}
    .todo-item{width:100%;justify-content:flex-start;min-height:36px;padding:7px 10px;background:rgba(7,14,24,.45);text-align:left}
    .todo-item ha-icon{color:var(--accent);--mdc-icon-size:16px}
    .todo-empty{margin-bottom:10px}.inline-form{gap:8px;margin-top:8px}.note-body{justify-content:space-between;gap:10px;margin-bottom:6px}.note-body p{color:var(--ink)}
    .person{gap:10px;padding:7px 0}.avatar{width:32px;height:32px;display:grid;place-items:center;border:1px solid var(--line);background:var(--surface-2);border-radius:9px;color:var(--accent)}.person strong,.person small{display:block;font-size:13px}.person small{font-size:11px;color:var(--muted)}.presence-dot{width:7px;height:7px;border-radius:50%;margin-left:auto;background:#5f748a}.presence-dot.home{background:var(--ok)}
    .sensor-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}
    .sensor{display:grid;grid-template-columns:20px 1fr;text-align:left;justify-content:start;gap:6px;min-height:66px;padding:10px}
    .sensor>ha-icon{color:var(--accent)}.sensor>span{font-size:11px;color:var(--muted)}.sensor>strong{grid-column:2;font-size:17px;font-weight:500}
    .routine-options{display:grid;gap:8px}.routine-options button{justify-content:flex-start;min-height:42px}
    .timer-quick-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
    .rhythm-inline-block{margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}.segments{gap:6px}.segments button{flex:1}
    .modal-backdrop{position:fixed;inset:0;z-index:50;background:rgba(4,9,16,.74);backdrop-filter:blur(6px);display:grid;place-items:center;padding:18px}
    .modal-sheet{width:min(520px,100%);max-height:86dvh;overflow:auto;background:#0d1928;border:1px solid var(--line-hi);border-radius:15px;padding:18px}
    .modal-head{justify-content:space-between;padding-bottom:10px;border-bottom:1px solid var(--line);margin-bottom:14px}
    .modal-body{display:flex;flex-direction:column;gap:14px}.modal-group{display:flex;flex-direction:column}
    .assistant-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    .ai-profile-card{position:relative;justify-content:flex-start;align-items:center;gap:12px;text-align:left;padding:14px 14px 13px;min-height:84px;border-radius:12px;background:rgba(7,14,24,.58);border:1px solid rgba(var(--ai-rgb),.22);overflow:hidden}
    .ai-profile-card::before{content:'';position:absolute;left:12px;right:12px;top:0;height:2px;border-radius:0 0 2px 2px;background:var(--ai-main);opacity:0;transition:opacity 160ms var(--ease)}
    .ai-profile-card:hover:not(:disabled){border-color:rgba(var(--ai-rgb),.5);background:linear-gradient(155deg,rgba(var(--ai-rgb),.11),rgba(7,14,24,.62))}
    .ai-profile-card[aria-pressed=true]{border-color:rgba(var(--ai-rgb),.72);background:linear-gradient(155deg,rgba(var(--ai-rgb),.16),rgba(9,17,28,.78));box-shadow:inset 0 1px 0 rgba(var(--ai-rgb),.22)}
    .ai-profile-card[aria-pressed=true]::before{opacity:1}
    .ai-profile-card.is-local-override{opacity:.62}
    .ai-card-emblem{width:46px;height:46px;border-radius:11px;display:grid;place-items:center;flex-shrink:0;background:radial-gradient(circle at 50% 50%,rgba(var(--ai-rgb),.22),rgba(var(--ai-rgb),.04) 72%);border:1px solid rgba(var(--ai-rgb),.28)}
    .ai-profile-card[aria-pressed=true] .ai-card-emblem{border-color:rgba(var(--ai-rgb),.62);box-shadow:0 0 14px rgba(var(--ai-rgb),.18)}
    .ai-card-copy{min-width:0;display:flex;flex-direction:column;gap:2px;flex:1}
    .ai-card-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
    .ai-card-top strong{font-size:13px;font-weight:600;letter-spacing:.08em;color:var(--ai-hot)}
    .ai-active-dot{width:7px;height:7px;border-radius:50%;background:var(--ai-main);box-shadow:0 0 8px rgba(var(--ai-rgb),.8);flex-shrink:0}
    .ai-card-role{font-size:11.5px;color:var(--ink);font-weight:450}
    .ai-card-tone{font-size:10.5px;color:var(--muted)}
    .assistant-local{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .wifi-box{display:grid;gap:8px;padding:12px;border-radius:10px;background:rgba(0,0,0,.22);border:1px solid var(--line)}.wifi-box span{display:block;font-size:11px;color:var(--muted)}.wifi-box strong{font-size:17px}
    .summary-text{font-size:14.5px;color:var(--ink);line-height:1.55}

    /* ADMIN */
    .admin-intro{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;padding:2px 0 14px}
    .version{text-align:right}.version span{display:block;font-size:11px;color:var(--muted)}.version strong{font-size:19px;font-weight:400}
    .admin-metrics{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin-bottom:14px}
    .admin-metrics>div{padding:14px 16px;border-right:1px solid var(--line);background:var(--surface)}.admin-metrics>div:last-child{border-right:0}
    .admin-metrics>div>span{font-size:11.5px;color:var(--muted)}.admin-metrics strong{display:block;font-size:24px;line-height:1.2;font-weight:400;margin:6px 0 3px;letter-spacing:-.02em}
    .admin-metrics strong small{font-size:14px;color:var(--muted)}.admin-metrics .status-value{font-size:17px}.admin-metrics p{font-size:11px}.metric-warning .status-value{color:var(--warm)}
    .admin-ops-grid{display:grid;grid-template-columns:1.1fr 1fr;gap:12px;margin-bottom:12px}
    .admin-links{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.section-gap{margin-bottom:14px}
    .engine-list{display:flex;flex-direction:column;gap:7px;margin-bottom:12px}
    .engine-row{position:relative;overflow:hidden;display:grid;grid-template-columns:122px auto 1fr;align-items:center;gap:10px;padding:9px 12px 9px 14px;border-radius:9px;background:rgba(7,14,24,.45);border:1px solid var(--line);font-size:12px}
    .engine-row::before{content:'';position:absolute;left:0;top:7px;bottom:7px;width:3px;border-radius:0 3px 3px 0;background:var(--ai-main,var(--line))}
    .engine-id{display:inline-flex;align-items:center;gap:7px;color:var(--ai-hot,var(--ink));letter-spacing:.04em;font-size:11.5px}
    .engine-row small{text-align:right;color:var(--muted);font-size:11px}
    .status{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted)}.status i{width:6px;height:6px;border-radius:50%;background:currentColor}.status.good{color:var(--ok)}.status.warning{color:var(--warm)}
    .diag-list{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:0 16px}.diag-list>div{padding:7px 0;border-top:1px solid var(--line)}.diag-list>div:nth-child(-n+2){border-top:0;padding-top:2px}.diag-list dt{font-size:11px;color:var(--muted)}.diag-list dd{margin:2px 0 0;font-size:12px;color:var(--ink)}
    .rhythm{padding-top:0}.rhythm summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;min-height:38px;font-size:13px;list-style:none;color:var(--ink)}.rhythm summary::-webkit-details-marker{display:none}.rhythm summary>span{display:inline-flex;align-items:center;gap:8px}.rhythm summary>ha-icon{color:var(--muted);transition:transform 160ms var(--ease)}.rhythm[open]>summary>ha-icon{transform:rotate(180deg)}.rhythm[open]{padding-bottom:6px}
    .panel-details{margin-top:10px;padding-top:6px;border-top:1px solid var(--line)}.panel-details .diag-list{margin-top:6px}.panel-details .ops-actions{margin-top:12px}
    .tuning-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(155px,1fr));gap:10px;margin-top:10px}.tuning-field{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted)}.tuning-field>div{display:flex;align-items:center;gap:6px}.tuning-field input{width:100%;max-width:105px}.tuning-footer{margin-top:12px}
    .record-list{margin:10px 0 0;padding:0;list-style:none}.record-list>li{display:grid;grid-template-columns:minmax(0,1fr) 112px 176px;gap:12px;align-items:center;border-top:1px solid var(--line);padding:9px 0}.record-list>li:last-child{padding-bottom:2px}.card-head+.record-list{margin-top:0}.card-head+.record-list>li:first-child{border-top:0;padding-top:2px}.record-list strong,.record-list small{display:block;overflow-wrap:anywhere}.record-list strong{font-size:13.5px;font-weight:500}.record-list small{font-size:11.5px;color:var(--muted);margin-top:2px}.record-actions{justify-content:flex-end}.empty-records{padding-top:10px}
    .admin-return{display:none}.admin-return.from-mobile{display:block;margin-bottom:8px}.admin-intro:has(ha-menu-button){flex-direction:row;align-items:center}
    .restricted{padding:28px 0}.restricted p{margin-top:12px}.notice{border:1px solid var(--accent);background:var(--surface-2);border-radius:10px;padding:9px 13px;font-size:12.5px;margin-top:8px}.screen-reader{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .ops-actions{gap:7px;flex-wrap:wrap}

    @media(min-width:1000px){.mobile:not(.live-3d-page) .mobile-content{max-width:760px;margin:0 auto}}
    @media(min-width:721px){.overview-links{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:1024px){.admin-ops-grid{grid-template-columns:1fr}.admin-links{grid-template-columns:repeat(2,minmax(0,1fr))}.admin-metrics{grid-template-columns:1fr 1fr}.admin-metrics>div:nth-child(2){border-right:0}.admin-metrics>div:nth-child(-n+2){border-bottom:1px solid var(--line)}}
    @media(max-width:960px){
      .page.tablet.live-3d-page{height:auto;min-height:100dvh;overflow:visible}
      .kpi-strip.tablet{grid-template-columns:repeat(2,minmax(0,1fr))}
      .kpi-strip.tablet .kpi-cell:nth-child(2){border-right:0}
      .kpi-strip.tablet .kpi-cell:nth-child(-n+2){border-bottom:1px solid var(--line)}
      .wallpanel-split{grid-template-columns:1fr;grid-template-rows:auto auto}
      .right-column .plan-3d-frame{min-height:320px;height:38dvh}
      .hourly-12-grid{grid-template-columns:repeat(6,minmax(0,1fr));row-gap:8px}
      .hour-cell-12:nth-child(6){border-right:0}
      .tablet-action-bar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
      .topbar{flex-wrap:wrap}
    }
    @media(max-width:870px){.admin-return{display:block;margin-bottom:8px}}
    @media(max-width:720px){.page{padding:12px 12px 18px}.subview-grid{grid-template-columns:1fr}.admin-intro{flex-direction:column;align-items:flex-start}.admin-links{grid-template-columns:1fr}.diag-list{grid-template-columns:1fr}.diag-list>div:nth-child(2){border-top:1px solid var(--line);padding-top:7px}.assistant-options{grid-template-columns:1fr 1fr}}
    @media(max-width:600px){.home-pulse-card{grid-template-columns:1fr}.pulse-col+.pulse-col{border-left:0;border-top:1px solid var(--line)}.timer-quick-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.record-list>li{grid-template-columns:minmax(0,1fr) auto;gap:8px}.record-actions{grid-column:1/-1;justify-content:flex-start}.engine-row{grid-template-columns:minmax(62px,auto) 1fr}.engine-row small{grid-column:1/-1;text-align:left}}
    @media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
  `; }
}

if (!customElements.get('household-panel')) customElements.define('household-panel',HouseholdPanel);

customElements.whenDefined('home-assistant-3d-floorplan').then(Floorplan => {
  if (customElements.get('household-floorplan')) return;
  const styles = new CSSStyleSheet();
  styles.replaceSync(`
    :host { display: block; width: 100%; height: 100%; }
    ha-card, .panel, main {
      display: block !important; width: 100% !important; height: 100% !important;
      padding: 0 !important; margin: 0 !important; gap: 0 !important;
      border: 0 !important; border-radius: 0 !important;
      background: transparent !important; box-shadow: none !important; overflow: hidden !important;
    }
    .map-toolbar, .model-compass, .version-badge, [data-offline-alert] { display: none !important; }
    .model-viewer {
      width: 100% !important; height: 100% !important; min-height: 0 !important;
      border: 0 !important; border-radius: 0 !important; cursor: grab;
    }
    .model-viewer:active { cursor: grabbing; }
  `);
  customElements.define('household-floorplan', class extends Floorplan {
    constructor() {
      super();
      this.shadowRoot.adoptedStyleSheets = [...this.shadowRoot.adoptedStyleSheets, styles];
      this._roomTapBoundEl = null;
    }
    focusPreset(presetName) {
      const viewer = this._modelViewer;
      const view = FLOORPLAN_CAMERAS[presetName];
      if (!viewer?.camera || !viewer?.controls || !view) return false;
      this._animateModelCameraView(view, viewer.camera, viewer.controls);
      return true;
    }
    async _renderModelViewer(modelUrl) {
      await super._renderModelViewer(modelUrl);
      this._bindRoomTapRaycast();
    }
    _bindRoomTapRaycast() {
      const viewer = this._modelViewer;
      const canvas = viewer?.renderer?.domElement;
      const markerLayer = this.shadowRoot?.querySelector('[data-model-marker-layer]');
      if (markerLayer && !markerLayer._householdBound) {
        markerLayer._householdBound = true;
        markerLayer.addEventListener('click', event => {
          const marker = event.target.closest?.('[data-marker-key]');
          if (marker && String(marker.dataset.markerKey || '').includes(HOUSE_TABLET)) {
            this.dispatchEvent(new CustomEvent('household-room-select', {
              bubbles: true, composed: true, detail: {roomId: 'salon', objectName: 'Panel_Pared'},
            }));
          }
        });
      }
      if (!canvas || this._roomTapBoundEl === canvas) return;
      this._roomTapBoundEl = canvas;
      let start = null;
      canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        start = {x: event.clientX, y: event.clientY, time: performance.now()};
      });
      canvas.addEventListener('pointerup', event => {
        if (!start || this._mode === 'edit') return;
        const dist = Math.hypot(event.clientX - start.x, event.clientY - start.y);
        const dt = performance.now() - start.time;
        start = null;
        if (dist > 7 || dt > 500) return;
        const v = this._modelViewer;
        if (!v?.THREE || !v.camera || !v.pickableObjects?.length) return;
        const rect = canvas.getBoundingClientRect();
        const ndc = new v.THREE.Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          -(((event.clientY - rect.top) / rect.height) * 2 - 1)
        );
        const raycaster = v.surfaceRaycaster || new v.THREE.Raycaster();
        raycaster.setFromCamera(ndc, v.camera);
        const hits = raycaster.intersectObjects(v.pickableObjects, true);
        if (!hits.length) return;
        const hit = hits[0];
        let obj = hit.object;
        let roomId = '';
        let objectName = obj?.name || '';
        while (obj && !roomId) {
          if (obj.name) {
            roomId = resolveRoomFrom3DHit(obj.name, null);
            if (roomId) objectName = obj.name;
          }
          obj = obj.parent;
        }
        if (!roomId) roomId = resolveRoomFrom3DHit('', hit.point);
        if (roomId) {
          this.dispatchEvent(new CustomEvent('household-room-select', {
            bubbles: true,
            composed: true,
            detail: {roomId, objectName},
          }));
        }
      });
    }
  });
});

window.customCards=window.customCards || [];
if (!window.customCards.some(card=>card.type==='household-panel')) window.customCards.push({type:'household-panel',name:'Hogar',description:'Panel minimalista de hogar con plano 3D calmado, clima, energía y administración',preview:false});
