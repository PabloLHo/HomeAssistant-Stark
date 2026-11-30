// Read-only browser QA. Supply HA tokens through stdin; the isolated profile is removed.
// Optional check.params.inject_js runs an expression for controlled, local-render tests.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const args = JSON.parse(input);
input = '';
const origin = new URL(args.base).origin;
if (!['http:', 'https:'].includes(new URL(origin).protocol)) throw new Error('Expected an HTTP Home Assistant origin');
if (!args.tokens?.access_token || typeof args.output !== 'string') throw new Error('Expected tokens and an output directory');
const output = path.resolve(args.output);
const checks = args.checks ?? [
  {name:'administration-desktop',route:'/hogar-admin/inicio',width:1440,height:1100,mobile:false},
  {name:'tablet-landscape',route:'/hogar-tablet/inicio',width:1280,height:800,mobile:false},
  {name:'tablet-portrait',route:'/hogar-tablet/inicio',width:800,height:1280,mobile:false},
  {name:'home-mobile',route:'/hogar-movil/inicio',width:390,height:844,mobile:true},
  {name:'administration-mobile',route:'/hogar-admin/inicio',width:390,height:844,mobile:true},
];
const names = new Set();
for (const check of checks) {
  if (!/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(check.name) || names.has(check.name)) throw new Error('Check names must be unique safe filenames');
  names.add(check.name);
  if (!check.route?.startsWith('/') || check.route.startsWith('//')) throw new Error('Checks must use local routes');
  if (![check.width, check.height].every(value => Number.isInteger(value) && value >= 240 && value <= 4096)) throw new Error('Invalid check viewport');
}
const secrets = Object.values(args.tokens).filter(value => typeof value === 'string' && value.length > 20);
const clean = value => {
  let text = String(value ?? '');
  for (const secret of secrets) text = text.split(secret).join('[redacted]');
  return text.replace(/\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[redacted-token]')
    .replace(/((?:access_token|refresh_token|api_key|password)["'\s:=]+)[^\s,"'}]+/gi, '$1[redacted]');
};
const cleanObject = value => JSON.parse(clean(JSON.stringify(value)));
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const temp = await fs.realpath(os.tmpdir());
const profile = await fs.mkdtemp(path.join(temp, 'codex-role-qa-'));
const chrome = spawn(args.chrome_path || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking',
  '--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank',
], {stdio:'ignore', windowsHide:true});
let startupError;
chrome.on('error', error => { startupError = error; });
let socket;
let currentErrors = [];
const results = [];
const pending = new Map();
let nextId = 0;
let pageSession;

// Traverse open shadow roots without assuming a particular card layout.
const discovery = `
  function rootsUnder(start=document) {
    const roots=[start];
    for(let i=0;i<roots.length;i++) for(const node of roots[i].querySelectorAll('*')) if(node.shadowRoot) roots.push(node.shadowRoot);
    return roots;
  }
  function findElement(tag) {
    for(const root of rootsUnder()) { const element=root.querySelector(tag); if(element) return element; }
    return null;
  }
  function shown(node) {
    const style=getComputedStyle(node);
    return style.display!=='none' && style.visibility!=='hidden' && node.getClientRects().length>0;
  }
  function renderedText(root,limit=6000) {
    if(!root) return '';
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const parts=[];
    while(walker.nextNode()) {
      const parent=walker.currentNode.parentElement;
      if(parent && !parent.closest('style,script,template,noscript') && shown(parent)) {
        const text=walker.currentNode.textContent.replace(/\\s+/g,' ').trim();
        if(text) parts.push(text);
      }
    }
    return parts.join(' ').slice(0,limit);
  }
`;

try {
  await fs.mkdir(output, {recursive:true});
  let debuggerInfo;
  for (let i=0; i<100; i++) {
    if (startupError) throw new Error('Could not launch isolated Chromium: '+startupError.message);
    try { debuggerInfo = await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8'); break; }
    catch { await pause(100); }
  }
  if (!debuggerInfo) throw new Error('Isolated Chromium did not become ready');
  const [port, endpoint] = debuggerInfo.trim().split(/\r?\n/);
  socket = new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);
  await new Promise((resolve,reject) => {
    const timeout=setTimeout(()=>reject(new Error('Chromium debugger connection timed out')),10000);
    socket.onopen=()=>{clearTimeout(timeout);resolve();};
    socket.onerror=()=>{clearTimeout(timeout);reject(new Error('Chromium debugger connection failed'));};
  });
  socket.onmessage = event => {
    const message=JSON.parse(event.data);
    if (message.id) {
      const request=pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      clearTimeout(request.timeout);
      message.error ? request.reject(new Error(message.error.message)) : request.resolve(message.result);
      return;
    }
    if (message.sessionId !== pageSession) return;
    if (message.method === 'Runtime.exceptionThrown') {
      const detail=message.params.exceptionDetails;
      currentErrors.push({kind:'exception',message:clean(detail.exception?.description || detail.text).slice(0,1600),url:clean(detail.url || detail.stackTrace?.callFrames?.[0]?.url || '')});
    } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const text=message.params.args.map(arg=>arg.value ?? arg.description ?? arg.type).join(' ');
      currentErrors.push({kind:'console-error',message:clean(text).slice(0,1000)});
    }
  };
  const send = (method,params={},sessionId,timeoutMs=12000) => new Promise((resolve,reject) => {
    const id=++nextId;
    const timeout=setTimeout(()=>{pending.delete(id);reject(new Error('Chromium command timed out: '+method));},timeoutMs);
    pending.set(id,{resolve,reject,timeout});
    socket.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));
  });
  const {targetId}=await send('Target.createTarget',{url:'about:blank'});
  ({sessionId:pageSession}=await send('Target.attachToTarget',{targetId,flatten:true}));
  await send('Page.enable',{},pageSession);
  await send('Runtime.enable',{},pageSession);
  const storage={...args.tokens,hassUrl:origin,clientId:origin+'/',expires:Date.now()+Number(args.tokens.expires_in || 1800)*1000};
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.origin===${JSON.stringify(origin)})localStorage.setItem('hassTokens',${JSON.stringify(JSON.stringify(storage))});`},pageSession);
  const evaluate=async expression=>{
    const response=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},pageSession);
    if(response.exceptionDetails) throw new Error(clean(response.exceptionDetails.exception?.description || response.exceptionDetails.text));
    return response.result?.value;
  };
  for(const check of checks) {
    currentErrors=[];
    const result={name:check.name,route:check.route,width:check.width,height:check.height,mobile:!!check.mobile,ready:false};
    try {
      await send('Emulation.setDeviceMetricsOverride',{width:check.width,height:check.height,deviceScaleFactor:1,mobile:!!check.mobile},pageSession);
      await send('Page.navigate',{url:origin+check.route},pageSession);
      const deadline=Date.now()+Number(check.timeout_ms || 30000);
      while(Date.now()<deadline) {
        try {
          result.ready=await evaluate(`(()=>{${discovery}const app=document.querySelector('home-assistant');const panel=findElement('household-panel');return !!app?.hass?.user && !!panel?.shadowRoot?.querySelector('h1,main,[role="main"],article,section');})()`);
        } catch(error) {
          if(!/Execution context|Cannot find context|Inspected target navigated/i.test(error.message)) throw error;
        }
        if(result.ready) break;
        await pause(250);
      }
      if(!result.ready) result.error='Timed out waiting for household-panel content and an authenticated Home Assistant session';
      await pause(Number(check.settle_ms ?? 700));
      const injection=check.params?.inject_js ?? check.inject_js;
      if(injection && result.ready) result.injected=cleanObject(await evaluate(String(injection)) ?? null);
      Object.assign(result,cleanObject(await evaluate(`(()=>{
        ${discovery}
        const panel=findElement('household-panel');const sidebar=findElement('ha-sidebar');
        const content=panel?.shadowRoot;const container=content?.querySelector('main,.page,.shell,[role="main"],article') || panel;
        const label=node=>(node.getAttribute('aria-label') || node.innerText || node.textContent || '').replace(/\\s+/g,' ').trim().slice(0,180);
        const links=root=>[...new Set(rootsUnder(root).flatMap(r=>[...r.querySelectorAll('a[href],ha-list-item-button')]))].map(node=>{
          const href=node.getAttribute('href') || node.href || node.shadowRoot?.querySelector('a')?.getAttribute('href');
          if(!href) return null;return {name:label(node),href:String(href).replace(location.origin,''),visible:shown(node),disabled:!!node.disabled || node.getAttribute('aria-disabled')==='true'};
        }).filter(Boolean);
        const buttons=content?[...content.querySelectorAll('button,ha-button,[role="button"]')].map(node=>({name:label(node),disabled:!!node.disabled || node.getAttribute('aria-disabled')==='true',action:node.dataset.action || null,value:node.dataset.value || node.value || null,pressed:node.getAttribute('aria-pressed'),selected:node.getAttribute('aria-selected')})):[];
        const groups=content?[...content.querySelectorAll('.mode-group,.modes,[role="group"],[data-mode-group]')].map(node=>({name:node.getAttribute('aria-label') || node.dataset.modeGroup || node.querySelector('legend,h2,h3')?.textContent || '',text:renderedText(node,700),selected:[...node.querySelectorAll('[aria-pressed="true"],[aria-selected="true"],button.selected,button.active')].map(label)})):[];
        const overflowing=content?[...content.querySelectorAll('*')].filter(node=>node.clientWidth>0 && node.scrollWidth>node.clientWidth+2 && !['auto','scroll'].includes(getComputedStyle(node).overflowX)).slice(0,12).map(node=>({tag:node.localName,class:typeof node.className==='string'?node.className:'',clientWidth:node.clientWidth,scrollWidth:node.scrollWidth})):[];
        return {actualPath:location.pathname,documentTitle:document.title,user:{name:document.querySelector('home-assistant')?.hass?.user?.name,isAdmin:document.querySelector('home-assistant')?.hass?.user?.is_admin},headings:content?[...content.querySelectorAll('h1,h2,h3')].map(label):[],text:renderedText(content),bodyOverflow:document.documentElement.scrollWidth>innerWidth+2,cardOverflow:container?container.scrollWidth>container.clientWidth+2:null,overflowingElements:overflowing,buttons,modeGroups:groups,links:content?links(content):[],sidebar:sidebar?{present:true,expanded:sidebar.hasAttribute('expanded'),narrow:sidebar.hasAttribute('narrow'),links:links(sidebar)}:{present:false}};
      })()`)));
      // Focus/render tests should not leave the viewport scrolled for screenshots.
      await evaluate('window.scrollTo(0,0)');
      const layout=await send('Page.getLayoutMetrics',{},pageSession);
      const size=layout.cssContentSize || layout.contentSize;
      const clip={x:0,y:0,width:Math.max(check.width,Math.ceil(size.width)),height:Math.max(check.height,Math.ceil(size.height)),scale:1};
      const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip},pageSession,20000);
      await fs.writeFile(path.join(output,check.name+'.png'),Buffer.from(shot.data,'base64'));
      result.screenshot=check.name+'.png';
    } catch(error) {
      result.error=clean(error.message).slice(0,1600);
    }
    result.jsErrors=currentErrors;
    results.push(result);
  }
  await fs.writeFile(path.join(output,'role-browser-qa.json'),JSON.stringify(results,null,2));
  console.log(JSON.stringify(results));
  if(results.some(result=>!result.ready || result.error || result.jsErrors.some(error=>error.kind==='exception'))) process.exitCode=1;
  await send('Browser.close');
} catch(error) {
  console.error(clean(error.message));
  process.exitCode=1;
} finally {
  for(const request of pending.values()) clearTimeout(request.timeout);
  pending.clear();
  if(socket?.readyState===WebSocket.OPEN) socket.close();
  await pause(700);
  if(chrome.exitCode===null) chrome.kill();
  const resolved=path.resolve(profile);
  if(path.dirname(resolved)!==temp || !path.basename(resolved).startsWith('codex-role-qa-')) throw new Error('Unexpected isolated profile path');
  await fs.rm(resolved,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
