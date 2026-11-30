import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveExperience, dashboardIsUsable, dashboardSections, navigationItems, panelIsAllowed, landingRoute, computeTabletHudState} from '../household-shell.mjs';

const admin = {id: 'owner', is_admin: true};
const resident = {id: 'resident', is_admin: false};
const panels = {
  'hogar-tablet': {component_name: 'lovelace', require_admin: false},
  'hogar-movil': {component_name: 'lovelace', require_admin: false},
  'hogar-admin': {component_name: 'lovelace', require_admin: true},
  config: {component_name: 'config', require_admin: true},
  history: {component_name: 'history'},
  todo: {component_name: 'todo'},
  map: {component_name: 'lovelace'},
};

test('account names do not determine permissions or presentation', () => {
  assert.equal(resolveExperience({user: admin, assigned: 'mobile', width: 1440}), 'mobile');
  assert.equal(resolveExperience({user: resident, assigned: 'tablet', width: 390}), 'tablet');
  assert.equal(resolveExperience({user: resident, preferred: 'admin', width: 1440}), 'mobile');
  assert.equal(resolveExperience({user: resident, preferred: 'admin', assigned: 'tablet', width: 1440}), 'tablet');
});

test('unassigned users get a usable device experience without extra accounts', () => {
  assert.equal(resolveExperience({user: admin, width: 1440}), 'admin');
  assert.equal(resolveExperience({user: admin, width: 390}), 'mobile');
  assert.equal(resolveExperience({user: resident, width: 1280, coarse: true}), 'tablet');
  assert.equal(resolveExperience({user: resident, width: 1440}), 'mobile');
});

test('dashboard with no visible content is never offered as navigation', () => {
  const ownerOnly = {views: [{visible: [{user: 'owner'}], cards: [{type: 'markdown'}]}]};
  assert.equal(dashboardIsUsable(ownerOnly, resident.id), false);
  assert.equal(dashboardIsUsable(ownerOnly, admin.id), true);
  assert.equal(dashboardIsUsable({views: []}, resident.id), false);
  assert.equal(dashboardIsUsable({views: [{cards: []}]}, resident.id), false);
  assert.equal(dashboardIsUsable({views: [{visible: false, cards: [{}]}]}, admin.id), false);
  assert.equal(dashboardIsUsable({views: [{sections: [{cards: [{}]}]}]}, resident.id), true);
  assert.equal(dashboardIsUsable({strategy: {type: 'map'}}, resident.id), true);
  assert.equal(dashboardIsUsable({views: [{strategy: {type: 'area'}}]}, resident.id), true);
  assert.equal(dashboardIsUsable({views: [{visible: false, strategy: {type: 'area'}}]}, resident.id), false);
});

test('mobile navigation waits for dashboard validation and excludes missing panels', () => {
  const items = navigationItems({experience: 'mobile', user: resident, panels, dashboards: {'hogar-movil': true, map: false}});
  assert.deepEqual(items.map(item => item.key), ['hogar-movil', 'todo', 'history']);
  assert.equal(navigationItems({experience: 'tablet', user: resident, panels, dashboards: {}}).length, 0);
});

test('sidebar lists only populated, visible and configured screens with direct routes', () => {
  const card = {type:'custom:household-panel'};
  const sectionsByDashboard = {'hogar-movil': dashboardSections({views:[
    {path:'inicio', title:'Casa', cards:[card]},
    {path:'plano', title:'Plano', subview:true, cards:[card]},
    {path:'diario', title:'Diario', cards:[card]},
    {path:'sin-contenido', title:'Vacía', cards:[]},
    {path:'privada', title:'Privada', visible:[{user:admin.id}], cards:[card]},
  ]}, resident.id)};
  const input = {
    experience:'mobile', user:resident, panels, dashboards:{'hogar-movil':true}, sectionsByDashboard,
    configuredNavigation:['hogar-movil'],
    configuredViews:{'hogar-movil':{hidden:['diario']}},
  };
  const items = navigationItems(input);
  assert.deepEqual(items.map(item => item.path), ['/hogar-movil/inicio','/hogar-movil/plano']);
  assert.equal(landingRoute({...input, items, preferred:'/hogar-movil/sin-contenido'}), '/hogar-movil/inicio');
});

test('normal account cannot gain admin navigation through a presentation override', () => {
  assert.equal(panelIsAllowed(panels, '/hogar-admin/inicio', false), false);
  assert.equal(panelIsAllowed(panels, '/config/users', false), false);
  assert.equal(panelIsAllowed(panels, '/missing', true), false);
  assert.equal(panelIsAllowed(panels, '/config/users', true), true);
  const items = navigationItems({experience: 'admin', user: resident, panels, dashboards: {'hogar-movil': true, 'hogar-admin': true}});
  assert.ok(items.every(item => item.key !== 'hogar-admin'));
});

test('per-user navigation exceptions remain ordered, validated and deduplicated', () => {
  const items = navigationItems({experience: 'mobile', user: resident, panels, dashboards: {'hogar-movil': true}, configuredNavigation: ['history', 'missing', 'config', 'hogar-movil', 'history']});
  assert.deepEqual(items.map(item => item.key), ['history', 'hogar-movil']);
});

test('cold login waits for its home page rather than landing on the to-do page', () => {
  const input = {preferred: '/hogar-movil/inicio', user: resident, panels, items: [{path: '/todo'}]};
  assert.equal(landingRoute({...input, dashboards: {}}), null);
  assert.equal(landingRoute({...input, dashboards: {'hogar-movil': true}}), '/hogar-movil/inicio');
  assert.equal(landingRoute({...input, dashboards: {'hogar-movil': false}}), '/todo');
  assert.equal(landingRoute({...input, preferred: '/config/users', dashboards: {}}), '/todo');
});

test('native tablet HUD follows voice states and live STT/TTS transcripts without browser_mod', () => {
  const base = {
    'binary_sensor.vaca_samsung_smt515_4928_connected': {state: 'on'},
    'assist_satellite.vaca_samsung_smt515_4928': {state: 'listening'},
    'sensor.vaca_samsung_smt515_4928_stt': {state: 'qué tiempo hace hoy'},
    'sensor.vaca_samsung_smt515_4928_tts': {state: 'Hacen trece grados.'},
    'input_select.ia_activa_tablet': {state: 'friday'},
    'input_select.stark_modo_pantalla': {state: 'Automático'},
    'input_select.stark_modo_casa': {state: 'Casa'},
    'timer.stark_pantalla_activa': {state: 'active'},
  };
  const listening = computeTabletHudState(base);
  assert.equal(listening.visible, true);
  assert.equal(listening.ai, 'friday');
  assert.equal(listening.state, 'listening');
  assert.equal(listening.transcript, 'qué tiempo hace hoy');
  assert.equal(listening.detail, '');

  const responding = computeTabletHudState({
    ...base,
    'assist_satellite.vaca_samsung_smt515_4928': {state: 'responding'},
  });
  assert.equal(responding.visible, true);
  assert.equal(responding.state, 'responding');
  assert.equal(responding.detail, 'Hacen trece grados.');

  const disconnected = computeTabletHudState({
    ...base,
    'binary_sensor.vaca_samsung_smt515_4928_connected': {state: 'off'},
  });
  assert.equal(disconnected.visible, false);
});
