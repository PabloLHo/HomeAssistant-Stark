/* Session presentation, kiosk mode and native wall-panel HUD. Home Assistant remains the permission authority. */
export const EXPERIENCE_ROUTES = Object.freeze({
  tablet: '/hogar-tablet/inicio',
  mobile: '/hogar-movil/inicio',
  admin: '/hogar-admin/inicio',
});

const TABLET_ID = 'vaca_samsung_smt515_4928';
const HUD_VERSION = '18';

const WEATHER_LABELS = {
  'clear-night': 'Noche despejada', cloudy: 'Nublado', fog: 'Niebla', hail: 'Granizo',
  lightning: 'Tormenta', 'lightning-rainy': 'Tormenta con lluvia', partlycloudy: 'Parcialmente nuboso',
  pouring: 'Lluvia intensa', rainy: 'Lluvia', snowy: 'Nieve', 'snowy-rainy': 'Aguanieve',
  sunny: 'Soleado', windy: 'Ventoso', 'windy-variant': 'Nuboso y ventoso',
};

const NAVIGATION = {
  tablet: [['hogar-tablet', 'Hogar', 'mdi:home-outline']],
  mobile: [
    ['hogar-movil', 'Hogar', 'mdi:home-outline'],
    ['todo', 'Lista de la compra', 'mdi:clipboard-list-outline'],
    ['history', 'Historial', 'mdi:chart-line'],
    ['map', 'Mapa', 'mdi:map-outline'],
  ],
  admin: [
    ['hogar-admin', 'Administración', 'mdi:server-network'],
    ['history', 'Historial', 'mdi:chart-line'],
    ['logbook', 'Actividad', 'mdi:format-list-bulleted'],
  ],
};

export function resolveExperience({user, width = 1024, coarse = false, assigned, preferred}) {
  for (const requested of [preferred, assigned]) {
    if (requested && EXPERIENCE_ROUTES[requested] && (requested !== 'admin' || user?.is_admin)) return requested;
  }
  if (width <= 700) return 'mobile';
  if (coarse && width <= 1400) return 'tablet';
  return user?.is_admin ? 'admin' : 'mobile';
}

export function viewIsVisible(view, userId) {
  if (view.visible === false) return false;
  if (Array.isArray(view.visible)) return view.visible.some(entry => entry?.user === userId);
  return view.visible == null || view.visible === true;
}

export function dashboardIsUsable(config, userId) {
  if (typeof config?.strategy?.type === 'string' && config.strategy.type.trim()) return true;
  return Array.isArray(config?.views) && config.views.some(view => viewIsUsable(view, userId));
}

function viewIsUsable(view, userId) {
  if (!viewIsVisible(view, userId)) return false;
  if (view.strategy?.type?.trim?.()) return true;
  if (view.cards?.length || view.sections?.some(section => section.cards?.length)) return true;
  return !!view.type && !['panel', 'sections', 'masonry', 'sidebar'].includes(view.type) && !view.cards && !view.sections;
}

export function dashboardSections(config, userId) {
  return (config?.views || []).filter(view =>
    /^[a-z][a-z0-9-]*$/.test(view.path || '') && view.title?.trim?.() && viewIsUsable(view, userId)
  ).map(view => ({slug: view.path, label: view.title, icon: view.icon || 'mdi:view-dashboard-outline'}));
}

export function panelIsAllowed(panels, path, isAdmin) {
  const root = String(path || '').replace(/^\//, '').split(/[/?#]/)[0];
  const panel = panels?.[root];
  return !!panel && (!panel.require_admin || !!isAdmin);
}

export function navigationItems({experience, user, panels, dashboards, sectionsByDashboard, configuredNavigation, configuredViews}) {
  const selected = experience === 'admin' && !user?.is_admin ? 'mobile' : experience;
  const defaults = NAVIGATION[selected] || NAVIGATION.mobile;
  const labels = Object.fromEntries(Object.values(NAVIGATION).flat().map(item => [item[0], item]));
  const candidates = Array.isArray(configuredNavigation) && !(experience === 'admin' && !user?.is_admin)
    ? [...new Set(configuredNavigation)].filter(key => key !== 'config').map(key => labels[key] || [key, panels?.[key]?.title || key, panels?.[key]?.icon || 'mdi:view-dashboard-outline'])
    : defaults;
  return candidates.filter(([key]) => {
    if (!panelIsAllowed(panels, key, user?.is_admin)) return false;
    if (panels[key].component_name === 'lovelace') return dashboards[key] === true;
    return true;
  }).flatMap(([key, label, icon]) => {
    const route = Object.values(EXPERIENCE_ROUTES).find(entry => entry.split('/')[1] === key);
    if (!route || !sectionsByDashboard) return [{key, label, icon, path: route || '/' + key}];
    const visibility = configuredViews?.[key];
    return (sectionsByDashboard[key] || [])
      .filter(({slug}) => (!visibility?.visible || visibility.visible.includes(slug)) && !visibility?.hidden?.includes(slug))
      .map(({slug, label: viewLabel, icon: viewIcon}) => ({
        key: slug === 'inicio' ? key : key + '/' + slug, label: viewLabel, icon: viewIcon, path: '/' + key + '/' + slug,
      }));
  });
}

export function landingRoute({preferred, user, panels, dashboards, sectionsByDashboard, items}) {
  const root = String(preferred).replace(/^\//, '').split('/')[0];
  if (panelIsAllowed(panels, preferred, user?.is_admin)) {
    if (panels[root].component_name !== 'lovelace') return preferred;
    if (dashboards[root] === undefined) return null;
    if (dashboards[root] === true &&
        (!sectionsByDashboard?.[root] || items.some(item => item.path === preferred))) return preferred;
  }
  return items[0]?.path || null;
}

const HUD_ENTITIES = new Set([
  `assist_satellite.${TABLET_ID}`,
  `binary_sensor.${TABLET_ID}_connected`,
  `binary_sensor.${TABLET_ID}_motion`,
  `sensor.${TABLET_ID}_stt`,
  `sensor.${TABLET_ID}_tts`,
  'weather.casa',
  'input_select.ia_activa_tablet',
  'input_select.stark_modo_pantalla',
  'input_select.stark_modo_casa',
  'input_boolean.pantalla_apagada_tablet',
  'input_boolean.stark_hud_manual',
  'input_datetime.stark_ultima_actividad',
  'input_number.stark_inactividad',
  'input_number.stark_apagado_pantalla',
  'timer.stark_inactividad',
  'timer.stark_sueno_pantalla',
  'timer.stark_pantalla_activa',
  'timer.stark_cocina',
]);

export function computeTabletHudState(states, nowMs = Date.now()) {
  const val = (id, fallback = '') => states?.[id]?.state ?? fallback;
  const connected = val(`binary_sensor.${TABLET_ID}_connected`) === 'on';
  const voice = val(`assist_satellite.${TABLET_ID}`, 'idle');
  const speaking = ['listening', 'processing', 'responding'].includes(voice);
  const mode = val('input_select.stark_modo_pantalla', 'Automático');
  const away = val('input_select.stark_modo_casa', 'Casa') === 'Fuera';
  const held = val('timer.stark_pantalla_activa', 'idle') === 'active';
  const idleTimer = states?.['timer.stark_inactividad'];
  const idleTimerActive = idleTimer?.state === 'active';
  const manualHud = val('input_boolean.stark_hud_manual', 'off') === 'on';
  const screenOffIdle = val('input_boolean.pantalla_apagada_tablet', 'off') === 'on';
  const motion = val(`binary_sensor.${TABLET_ID}_motion`, 'off') === 'on';
  const lastActStr = val('input_datetime.stark_ultima_actividad', '');
  const lastActMs = lastActStr ? Date.parse(lastActStr.replace(' ', 'T')) : 0;
  const idleLimit = Number(val('input_number.stark_inactividad', '20')) || 20;

  let remainingMs = 0;
  if (idleTimerActive && idleTimer?.attributes?.finishes_at) {
    remainingMs = Math.max(0, Date.parse(idleTimer.attributes.finishes_at) - nowMs);
  } else if (Number.isFinite(lastActMs) && lastActMs > 0) {
    remainingMs = Math.max(0, (lastActMs + idleLimit * 1000) - nowMs);
  }
  const inactive = !motion && !held && !idleTimerActive && remainingMs === 0;

  const visible = connected && (
    speaking || (
      (!away || held) &&
      mode !== 'Apagada' &&
      (manualHud || (mode === 'Noche' && !held) || (mode === 'Automático' && inactive && !screenOffIdle))
    )
  );
  const rawAi = val('input_select.ia_activa_tablet', 'jarvis');
  const ai = ['jarvis', 'friday', 'edith', 'vision'].includes(rawAi) ? rawAi : 'jarvis';
  const hudState = speaking ? voice : 'idle';
  const stt = val(`sensor.${TABLET_ID}_stt`, '');
  const tts = val(`sensor.${TABLET_ID}_tts`, '');
  const cleanText = text => (!text || ['unknown', 'unavailable', 'none', 'None'].includes(text)) ? '' : text;
  const transcript = (hudState === 'listening' || hudState === 'processing') ? cleanText(stt) : '';
  const detail = hudState === 'responding' ? cleanText(tts) : '';

  const weatherEnt = states?.['weather.casa'];
  const temp = weatherEnt?.attributes?.temperature;
  const tempStr = temp != null && Number.isFinite(Number(temp)) ? `${Number(temp).toLocaleString('es-ES', {maximumFractionDigits: 1})} °C` : '';
  const condStr = weatherEnt ? (WEATHER_LABELS[weatherEnt.state] || '') : '';
  const kitchenTimer = states?.['timer.stark_cocina'];
  let timerStr = '';
  if (kitchenTimer?.state === 'active' && kitchenTimer.attributes?.finishes_at) {
    const secs = Math.max(0, Math.round((Date.parse(kitchenTimer.attributes.finishes_at) - nowMs) / 1000));
    timerStr = `Temporizador ${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  }

  return {
    visible, ai, state: hudState, transcript, detail, connected, remainingMs, manualHud,
    ambient: {
      weather: tempStr,
      meta: condStr,
      timer: timerStr,
    },
  };
}

function shadowElements(root, predicate) {
  const roots = [root];
  const matches = [];
  for (let index = 0; index < roots.length; index++) {
    for (const node of roots[index].querySelectorAll('*')) {
      if (predicate(node)) matches.push(node);
      if (node.shadowRoot) roots.push(node.shadowRoot);
    }
  }
  return matches;
}

async function start() {
  window.__householdNativeHud = true;
  let settings;
  try {
    const response = await fetch(new URL('./household-experiences.json', import.meta.url), {cache: 'no-store'});
    if (!response.ok) throw new Error('Profile configuration unavailable');
    settings = await response.json();
  } catch (_) {
    console.warn('No se ha podido cargar el perfil. Se usa la presentación predeterminada del dispositivo.');
    settings = {accounts: {}};
  }

  const state = {user: null, connection: null, dashboards: {}, sections: {}, expires: {}, loading: new Set(), experience: null};
  const mounted = new WeakMap();
  const headerMenus = new WeakMap();
  let unsubscribeLovelace;
  let unsubscribeStates;
  let hudHeartbeat = null;
  let hudIdleTimer = null;
  let lastHudPacket = '';
  let lastTouchWake = 0;
  let dismissingUntil = 0;

  const isPhysicalTabletUA = () => /SM-T515|ViewAssist|; wv\)/i.test(navigator.userAgent || '');

  function registerTabletActivity(hass, immediate = false) {
    if (!hass?.states || hass.connection?.connected === false) return;
    const now = Date.now();
    if (!immediate && now - lastTouchWake < 1200) return;
    lastTouchWake = now;
    hass.callService('script', 'stark_registrar_actividad').catch(() => {
      if (lastTouchWake === now) lastTouchWake = 0;
    });
  }

  const navigate = path => {
    if (location.pathname === path) return;
    history.replaceState(null, '', path);
    window.dispatchEvent(new Event('location-changed'));
  };

  function syncMobileMenu(hui, root) {
    const toolbar = root.querySelector('.header .toolbar');
    if (!toolbar) return;
    let sync = headerMenus.get(toolbar);
    if (!sync) {
      sync = () => {
        const back = toolbar.querySelector('ha-icon-button-arrow-prev[slot="navigationIcon"]');
        const menu = toolbar.querySelector('[data-household-mobile-menu]');
        if (!back || hui.route?.prefix !== '/hogar-movil') {
          menu?.remove();
          if (back?.hasAttribute('data-household-mobile-back')) {
            back.hidden = false;
            back.removeAttribute('data-household-mobile-back');
          }
          return;
        }
        if (!menu) {
          const replacement = document.createElement('ha-menu-button');
          replacement.slot = 'navigationIcon';
          replacement.dataset.householdMobileMenu = '';
          back.before(replacement);
        }
        back.dataset.householdMobileBack = '';
        back.hidden = true;
      };
      new MutationObserver(sync).observe(toolbar, {childList: true});
      headerMenus.set(toolbar, sync);
    }
    sync();
  }

  function applyDashboardHeaders(kiosk) {
    const roots = shadowElements(document, el => el.localName === 'hui-root');
    for (const hui of roots) {
      const sr = hui.shadowRoot;
      if (!sr) continue;
      if (hui.route?.prefix === '/hogar-movil' || sr.querySelector('[data-household-mobile-menu]')) syncMobileMenu(hui, sr);
      let style = sr.querySelector('style[data-household-kiosk]');
      if (kiosk) {
        if (!style) {
          style = document.createElement('style');
          style.dataset.householdKiosk = '';
          style.textContent = '.header{display:none!important}#view{min-height:100dvh!important;padding-top:0!important}';
          sr.append(style);
        }
      } else if (style) {
        style.remove();
      }
    }
  }

  function teardownHud(immediate = true) {
    clearInterval(hudHeartbeat);
    clearTimeout(hudIdleTimer);
    hudHeartbeat = null;
    hudIdleTimer = null;
    lastHudPacket = '';
    const existing = document.getElementById('jarvis-overlay');
    if (!existing) return;
    if (immediate) {
      existing.remove();
      return;
    }
    // Keep overlay swallowing ghost click/pointerup events during fade-out!
    existing.style.opacity = '0';
    dismissingUntil = Date.now() + 420;
    setTimeout(() => {
      if (existing.isConnected && existing.style.opacity === '0') existing.remove();
    }, 360);
  }

  function reconcileHud(hass) {
    clearTimeout(hudIdleTimer);
    hudIdleTimer = null;
    const account = settings.accounts?.[hass?.user?.id];
    const isWallClient = account?.experience === 'tablet' || isPhysicalTabletUA();
    applyDashboardHeaders(state.experience === 'tablet' && isWallClient);

    if (state.experience !== 'tablet' || !hass?.states) {
      teardownHud(true);
      return;
    }
    if (Date.now() < dismissingUntil) return;

    const hud = computeTabletHudState(hass.states);
    if (!isWallClient && !hud.manualHud) {
      teardownHud(true);
      return;
    }
    if (!hud.visible) {
      teardownHud(true);
      if (isWallClient && hud.connected && hud.remainingMs > 0 && hud.remainingMs <= 605000) {
        hudIdleTimer = setTimeout(() => reconcileHud(document.querySelector('home-assistant')?.hass), hud.remainingMs + 300);
      }
      return;
    }
    let overlay = document.getElementById('jarvis-overlay');
    let frame = document.getElementById('jarvis-frame');
    const packet = {
      type: 'stark-ai',
      ai: hud.ai,
      state: hud.state,
      connection: hass.connection?.connected === false ? 'disconnected' : 'connected',
      ambient: hud.ambient,
      ...(hud.transcript ? {transcript: hud.transcript} : {}),
      ...(hud.detail ? {detail: hud.detail} : {}),
    };
    const packetSig = JSON.stringify(packet);
    if (!overlay || !frame) {
      overlay?.remove();
      overlay = document.createElement('div');
      overlay.id = 'jarvis-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;z-index:2147483647;background:#06090d;overflow:hidden;cursor:pointer;opacity:0;transition:opacity 280ms ease;touch-action:none';
      frame = document.createElement('iframe');
      frame.id = 'jarvis-frame';
      frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;display:block;pointer-events:none';
      overlay.append(frame);
      document.body.append(overlay);
      requestAnimationFrame(() => { overlay.style.opacity = '1'; });

      const swallowAndWake = event => {
        event.preventDefault();
        event.stopPropagation();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        if (overlay.dataset.dismissing === '1') return;
        overlay.dataset.dismissing = '1';
        teardownHud(false);
        const currentHass = document.querySelector('home-assistant')?.hass;
        registerTabletActivity(currentHass, true);
      };
      // Catch the first touch even on a WebView that only emits touch or click.
      for (const type of ['pointerdown', 'touchstart', 'click']) {
        overlay.addEventListener(type, swallowAndWake, {capture: true, passive: false});
      }
      overlay.addEventListener('pointerup', e => { e.preventDefault(); e.stopPropagation(); }, {capture: true});

      frame.addEventListener('load', () => {
        try {
          const payload = JSON.parse(overlay.dataset.packet || '{}');
          frame.contentWindow?.postMessage(payload, location.origin);
        } catch (_) {}
      });
      overlay.dataset.packet = packetSig;
      frame.title = hud.ai;
      frame.src = `/local/ias-orb.html?ai=${encodeURIComponent(hud.ai)}&perf=low&ambient=1&state=${encodeURIComponent(hud.state)}&v=${HUD_VERSION}`;
      lastHudPacket = packetSig;
    } else if (packetSig !== lastHudPacket) {
      overlay.dataset.packet = packetSig;
      frame.title = hud.ai;
      frame.contentWindow?.postMessage(packet, location.origin);
      lastHudPacket = packetSig;
    }
    if (!hudHeartbeat) {
      hudHeartbeat = setInterval(() => {
        const activeFrame = document.getElementById('jarvis-frame');
        const h = document.querySelector('home-assistant')?.hass;
        if (!activeFrame?.isConnected) {
          clearInterval(hudHeartbeat);
          hudHeartbeat = null;
          return;
        }
        if (h?.connection?.connected === false) {
          activeFrame.contentWindow?.postMessage({type: 'stark-ai', connection: 'disconnected'}, location.origin);
          return;
        }
        const live = h?.states ? computeTabletHudState(h.states) : null;
        activeFrame.contentWindow?.postMessage({type: 'stark-ai', heartbeat: true, ...(live ? {ambient: live.ambient} : {})}, location.origin);
      }, 4000);
    }
  }

  function wakeFromDashboard(event) {
    if (event?.composedPath?.().some(node => node?.dataset?.action === 'assist' || node?.dataset?.value === 'stark_mostrar_hud')) return;
    const app = document.querySelector('home-assistant');
    const hass = app?.hass;
    if (state.experience !== 'tablet' || !hass?.states) return;
    const account = settings.accounts?.[hass?.user?.id];
    if (account?.experience !== 'tablet' && !isPhysicalTabletUA()) return;
    if (document.getElementById('jarvis-overlay')) return;
    registerTabletActivity(hass);
  }
  for (const type of ['pointerdown', 'touchstart', 'click']) {
    window.addEventListener(type, wakeFromDashboard, {passive: true, capture: true});
  }

  const validateDashboard = async (hass, path) => {
    if (state.loading.has(path) || state.expires[path] > Date.now()) return;
    state.loading.add(path);
    const userId = hass.user.id;
    const connection = hass.connection;
    try {
      const config = await hass.callWS({type: 'lovelace/config', url_path: path});
      if (state.user === userId && state.connection === connection) {
        state.dashboards[path] = dashboardIsUsable(config, userId);
        if (Object.values(EXPERIENCE_ROUTES).some(route => route.split('/')[1] === path)) {
          state.sections[path] = dashboardSections(config, userId);
        }
      }
    } catch (_) {
      if (state.user === userId && state.connection === connection) state.dashboards[path] = false;
    } finally {
      if (state.user === userId && state.connection === connection) {
        state.expires[path] = Date.now() + 60000;
        state.loading.delete(path);
        queueMicrotask(reconcile);
      }
    }
  };

  function mount(sidebar) {
    if (mounted.has(sidebar)) return mounted.get(sidebar);
    const host = document.createElement('div');
    host.slot = 'main-navigation';
    host.dataset.householdNavigation = '';
    const root = host.attachShadow({mode: 'open'});
    root.innerHTML = `<style>
      :host{display:block;color:var(--sidebar-text-color,#c5d7e7);font-family:var(--primary-font-family,Roboto,Arial,sans-serif)}
      nav{padding:4px;display:grid;gap:4px}a{display:flex;align-items:center;gap:18px;min-height:48px;padding:0 15px;border-radius:8px;text-decoration:none;color:inherit;font-size:14px;box-sizing:border-box}
      a:hover{background:var(--secondary-background-color,#142437)}a[aria-current=page]{color:var(--primary-color,#8ad7f5);background:rgba(138,215,245,.11)}a:focus-visible{outline:2px solid var(--primary-color,#8ad7f5);outline-offset:-2px}ha-icon{--mdc-icon-size:22px;flex-shrink:0}
      :host([compact]) .label{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}.pending{margin:12px;font-size:12px;line-height:1.5;opacity:.7}
    </style><nav aria-label="Navegación del hogar"></nav>`;
    root.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      let target = link.getAttribute('href');
      if (target.startsWith('/hogar-admin/') && new URLSearchParams(location.search).get('desde') === 'movil') target += '?desde=movil';
      history.pushState(null, '', target);
      window.dispatchEvent(new Event('location-changed'));
      if (sidebar.narrow) sidebar.dispatchEvent(new CustomEvent('hass-toggle-menu', {bubbles: true, composed: true, detail: {open: false}}));
    });
    sidebar.append(host);
    const record = {host, root, signature: ''};
    mounted.set(sidebar, record);
    return record;
  }

  let cachedSidebar = null;

  function findSidebars() {
    if (cachedSidebar?.isConnected) return [cachedSidebar];
    const found = shadowElements(document, element => element.localName === 'ha-sidebar');
    cachedSidebar = found[0] || null;
    return found;
  }

  async function reconcile() {
    const app = document.querySelector('home-assistant');
    const hass = app?.hass;
    if (!hass?.user || !hass.panels || !Object.keys(hass.panels).length) return;
    if (state.user !== hass.user.id || state.connection !== hass.connection) {
      unsubscribeLovelace?.();
      unsubscribeStates?.();
      state.user = hass.user.id;
      state.connection = hass.connection;
      state.dashboards = {};
      state.sections = {};
      state.expires = {};
      state.loading = new Set();
      state.experience = null;
      cachedSidebar = null;
      try {
        unsubscribeLovelace = await hass.connection.subscribeEvents(() => {
          state.expires = {};
          state.dashboards = {};
          state.sections = {};
          reconcile();
        }, 'lovelace_updated');
      } catch (_) {}
      try {
        unsubscribeStates = await hass.connection.subscribeEvents(event => {
          if (state.experience === 'tablet' && HUD_ENTITIES.has(event?.data?.entity_id)) {
            requestAnimationFrame(() => reconcileHud(document.querySelector('home-assistant')?.hass));
          }
        }, 'state_changed');
      } catch (_) {}
    }
    const account = settings.accounts?.[hass.user.id];
    const assigned = account?.experience;
    const pathRoot = location.pathname.split('/')[1];
    const fromRoute = Object.entries(EXPERIENCE_ROUTES).find(([, route]) => route.split('/')[1] === pathRoot)?.[0];
    const browserKey = 'household.experience.' + hass.user.id;
    let browserPreference;
    try { browserPreference = localStorage.getItem(browserKey); } catch (_) {}
    state.experience = resolveExperience({
      user: hass.user,
      width: window.innerWidth,
      coarse: matchMedia('(pointer: coarse)').matches,
      assigned,
      preferred: fromRoute || browserPreference || state.experience,
    });
    const profile = account?.experience === state.experience ? account.configuration : settings.experiences?.[state.experience];
    const configuredNavigation = profile?.sidebar_order?.filter(key => !profile.sidebar_visible || profile.sidebar_visible.includes(key));
    const hideSidebar = profile?.device_preferences?.always_hide_sidebar;
    const dock = hideSidebar === true ? 'always_hidden' : hideSidebar === false ? 'docked' : null;
    if (dock && hass.dockedSidebar !== dock) {
      app.dispatchEvent(new CustomEvent('hass-dock-sidebar', {bubbles: true, composed: true, detail: {dock}}));
    }
    const sidebars = findSidebars();
    for (const sidebar of sidebars) mount(sidebar);

    const wanted = new Set(configuredNavigation || (NAVIGATION[state.experience] || []).map(([key]) => key));
    const canonical = profile?.default_dashboard || EXPERIENCE_ROUTES[state.experience];
    wanted.add(canonical.split('/')[1]);
    if (hass.panels[pathRoot]?.component_name === 'lovelace') wanted.add(pathRoot);
    for (const path of wanted) {
      if (hass.panels[path]?.component_name === 'lovelace' && panelIsAllowed(hass.panels, path, hass.user.is_admin)) validateDashboard(hass, path);
    }
    const items = navigationItems({
      experience: state.experience, user: hass.user, panels: hass.panels, dashboards: state.dashboards,
      sectionsByDashboard: state.sections, configuredNavigation, configuredViews: profile?.view_visibility,
    });
    window.householdNavigation = {
      experience: state.experience,
      assignedExperience: assigned,
      items,
      isAllowed(path) {
        const key = String(path).replace(/^\//, '').split('/')[0];
        return panelIsAllowed(hass.panels, path, hass.user.is_admin) && (hass.panels[key].component_name !== 'lovelace' || state.dashboards[key] === true);
      },
    };
    for (const sidebar of sidebars) {
      const {host, root} = mount(sidebar);
      const compact = !sidebar.narrow && !sidebar.hasAttribute('expanded') && !sidebar.alwaysExpand && hass.dockedSidebar !== 'docked';
      host.toggleAttribute('compact', compact);
      const activePath = location.pathname.replace(/\/$/, '');
      const signature = JSON.stringify([items, activePath, state.loading.size]);
      const record = mounted.get(sidebar);
      if (record.signature !== signature) {
        record.signature = signature;
        const nav = root.querySelector('nav');
        nav.replaceChildren();
        for (const item of items) {
          const link = document.createElement('a');
          link.href = item.path;
          link.title = item.label;
          if (item.path === activePath || '/' + item.key === activePath) link.setAttribute('aria-current', 'page');
          const icon = document.createElement('ha-icon');
          icon.setAttribute('icon', item.icon);
          icon.setAttribute('aria-hidden', 'true');
          const label = document.createElement('span');
          label.className = 'label';
          label.textContent = item.label;
          link.append(icon, label);
          nav.append(link);
        }
        if (!items.length) {
          const message = document.createElement('p');
          message.className = 'pending';
          message.textContent = state.loading.size ? 'Comprobando los paneles…' : 'No hay paneles disponibles para esta cuenta.';
          nav.append(message);
        }
      }
      const sidebarRoot = sidebar.shadowRoot;
      if (sidebarRoot) {
        let style = sidebarRoot.querySelector('style[data-household-footer]');
        if (!style) {
          style = document.createElement('style');
          style.dataset.householdFooter = '';
          sidebarRoot.append(style);
        }
        const css = state.experience === 'admin' && (!profile?.sidebar_visible || profile.sidebar_visible.includes('config')) ? '' : '#sidebar-config{display:none!important}';
        if (style.textContent !== css) style.textContent = css;
      }
    }

    reconcileHud(hass);

    const target = landingRoute({preferred: canonical, user: hass.user, panels: hass.panels, dashboards: state.dashboards, sectionsByDashboard: state.sections, items});
    if (!target) return;
    const legacyEntry = ['/', '/home', '/home/overview', '/lovelace', '/lovelace/default_view', '/hogar-tablet/plano', '/hogar-movil/datos'].includes(location.pathname);
    const inaccessible = !panelIsAllowed(hass.panels, pathRoot, hass.user.is_admin) && !['auth', 'onboarding'].includes(pathRoot);
    const invisibleDashboard = hass.panels[pathRoot]?.component_name === 'lovelace' && state.dashboards[pathRoot] === false;
    if (legacyEntry || inaccessible || invisibleDashboard) navigate(target);
  }

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; reconcile(); });
  };
  window.addEventListener('location-changed', schedule);
  window.addEventListener('popstate', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('household-experience', event => {
    const app = document.querySelector('home-assistant');
    const experience = event.detail?.experience;
    if (!EXPERIENCE_ROUTES[experience] || (experience === 'admin' && !app?.hass?.user?.is_admin)) return;
    if (event.detail?.persist) {
      try { localStorage.setItem('household.experience.' + app.hass.user.id, experience); } catch (_) {}
    }
    navigate(EXPERIENCE_ROUTES[experience]);
  });
  let bootTicks = 0;
  const bootTimer = setInterval(() => {
    bootTicks++;
    schedule();
    if (cachedSidebar?.isConnected || bootTicks >= 12) {
      clearInterval(bootTimer);
      setInterval(schedule, 5000);
    }
  }, 500);
  schedule();
}

if (typeof window !== 'undefined' && typeof document !== 'undefined' && !window.__householdShellStarted) {
  window.__householdShellStarted = true;
  start();
}
