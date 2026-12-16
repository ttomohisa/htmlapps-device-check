// Runs actual application functions with synthetic media boundaries. No devices or permissions are used.
// Removing generation guards, operation cleanup, or setup-error handling must fail these tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const nodeTest = require('node:test');
const test = (name, fn) => nodeTest(name, { timeout: 1000 }, fn);
let html = fs.readFileSync(process.env.DEVICE_CHECK_HTML || path.join(__dirname, '../src/index.template.html'), 'utf8');
const payload = html.match(/<script id="self-extract-payload"[^>]*>([A-Za-z0-9+/=\s]+)<\/script>/);
if(payload) html = require('node:zlib').gunzipSync(Buffer.from(payload[1], 'base64')).toString('utf8');
const translations = html.slice(html.indexOf('    const translations='), html.indexOf('    const $='));
const state = html.slice(html.indexOf('    const testState='), html.indexOf('    const uniqueKeys='));
const quickState = html.split('\n').find(line=>line.startsWith('    const quickTests='));
const actualFunctions = html.slice(html.indexOf('    function friendlyMediaError('), html.indexOf('    async function playTone(')) + '\n' + ['t','setStatus','updateSummary','applyLanguage'].map(name=>html.split('\n').find(line=>line.startsWith('    function '+name+'('))).join('\n');
const bindings = html.split('\n').filter(line=>line.includes("$('#cameraStart').addEventListener")||line.includes("$('#micStart').addEventListener")||line.includes("$('#stopCapture').addEventListener")).join('\n');
const pagehide = html.split('\n').find(line=>line.includes("addEventListener('pagehide',()=>{stopCamera()"));
const deferred = () => { let resolve, reject; const promise = new Promise((a,b) => { resolve=a;reject=b; }); return {promise,resolve,reject}; };
const tick = async () => { for(let i=0;i<15;i++) await Promise.resolve(); };
const error = name => Object.assign(new Error('Synthetic '+name), {name});
function stream(name, kind='video') {
  const track={name,kind,readyState:'live',stops:0,listeners:{},removeEventListener(type,fn){if(this.listeners[type]===fn)delete this.listeners[type]},end(){this.readyState='ended';this.listeners.ended?.()},stop(){this.stops++;this.readyState='ended';},getSettings(){return kind==='video'?{width:640,height:480,frameRate:30,deviceId:name}:{sampleRate:48000,channelCount:2,deviceId:name};},addEventListener(type,fn){this.listeners[type]=fn;}};
  return {name,track,getTracks(){return [track]},getVideoTracks(){return kind==='video'?[track]:[]},getAudioTracks(){return kind==='audio'?[track]:[]}};
}
function harness(config={}) {
  const nodes=new Map(), requests=[], enums=[], contexts=[], raf=new Map(), listeners={}, toasts=[];
  let nextRaf=0;
  function node(id) {
    if(nodes.has(id))return nodes.get(id);
    const classes=new Set();
    const n={id,value:'',textContent:'',style:{},dataset:{},disabled: /Stop$/.test(id),options:[],srcObject:null,clientWidth:720,clientHeight:118,listeners:{},addEventListener(type,fn){this.listeners[type]=fn},
      classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c),toggle(c,on){on?classes.add(c):classes.delete(c)}},setAttribute(k,v){this[k]=v},pause(){},
      play:()=>config.play?config.play():Promise.resolve(),
      append(o){this.options.push(o)},getContext(){return {clearRect(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}}}};
    Object.defineProperty(n,'innerHTML',{set(){n.options=[]}});nodes.set(id,n);return n;
  }
  class AudioContext {
    constructor(){if(config.constructFails)throw error('NotSupportedError');this.state=config.contextState||'running';this.nodes=[];this.sampleRate=48000;this.closed=0;this.destination={};contexts.push(this);}
    resume(){return config.resume?config.resume():Promise.resolve()}
    close(){this.closed++;return Promise.resolve()}
    createMediaStreamSource(s){if(config.sourceFails)throw error('InvalidStateError');assert.ok(s);return this.makeNode()}
    makeNode(extra={}){const n={connect(){},disconnect(){this.disconnected=true},...extra};this.nodes.push(n);return n}
    createAnalyser(){return this.makeNode({fftSize:2048,getFloatTimeDomainData(a){a.fill(.01)}})}
    createChannelSplitter(){return this.makeNode()}
    createGain(){if(config.gainFails)throw error('InvalidStateError');return this.makeNode({gain:{value:1}})}
  }
  const ctx=vm.createContext({console,Float32Array,Intl,devicePixelRatio:1,
    navigator:{mediaDevices:{getUserMedia(constraints){const d=deferred();requests.push({...d,constraints});return d.promise;},enumerateDevices(){const d=deferred();enums.push(d);if(!config.deferEnumeration){config.enumerationError?d.reject(error(config.enumerationError)):d.resolve([]);}return d.promise;}}},
    window:{isSecureContext:config.secure!==false,...(config.noAudioContext?{}:{AudioContext})},
    document:{documentElement:{},createElement:()=>({value:'',textContent:'',dataset:{}})},
    $:node,$$:selector=>selector==='[data-i18n]'?[...nodes.values()].flatMap(n=>n.options.filter(opt=>opt.dataset.i18n)):[],language:'en',APP_CONFIG:{name:'Device Check',nameJa:'Device Check'},updateEnvironment(){},renderCapabilities(){},renderKeyboardMap(){},updateQuickDiagnosis(){},updateGamepadHapticState(){},fmt:(v,n=0)=>Number(v).toFixed(n),showToast:(...a)=>toasts.push(a),
    requestAnimationFrame(fn){const id=++nextRaf;raf.set(id,fn);return id;},cancelAnimationFrame(id){raf.delete(id)},
    addEventListener(type,fn){listeners[type]=fn},stopSensors(){},stopScreenMotion(){},
  });
  if(config.noCapture)ctx.navigator.mediaDevices=undefined;
  vm.runInContext(`${translations}\n${state}\n${quickState}\n${actualFunctions}\n${pagehide}\n${bindings}\nthis.api={startCamera,stopCamera,startMic,stopMic,getMediaStreamWithFallback,changeLanguage:(value)=>{language=value;applyLanguage()},startQuick:()=>{quickIndex=0;quickCompleted.clear();quickWarned.clear()},snapshot:()=>({cameraStream,micStream,micAudioContext,micRaf,testState:{...testState},quickCompleted:[...quickCompleted],quickWarned:[...quickWarned]})};`,ctx);
  return {api:ctx.api,requests,enums,contexts,raf,nodes,node,listeners,toasts};
}

const begin = (h,kind='camera') => kind==='camera'?h.api.startCamera():h.api.startMic();
const stop = (h,kind='camera') => kind==='camera'?h.api.stopCamera():h.api.stopMic();
const acquired = async(h,kind='camera',name='current',confirmMic=true) => {const p=begin(h,kind),s=stream(name,kind==='camera'?'video':'audio');h.requests.at(-1).resolve(s);await p;if(kind==='mic'&&confirmMic&&h.api.snapshot().micStream&&!h.node('#micResponded').disabled)h.node('#micResponded').listeners.click();return s};
for(const kind of ['camera','mic']) {
 test(`${kind}: pending Start disables repeats in UI and exposes Stop immediately`,async()=>{const h=harness(),p=begin(h,kind);assert.equal(h.node(`#${kind}Start`).disabled,true);assert.equal(h.node(`#${kind}Stop`).disabled,false);stop(h,kind);h.requests[0].resolve(stream('late',kind==='camera'?'video':'audio'));await p});
 test(`${kind}: overlapping starts release every obsolete resource`,async()=>{const h=harness(),a=stream('old',kind==='camera'?'video':'audio'),b=stream('new',kind==='camera'?'video':'audio');const p=begin(h,kind),q=begin(h,kind);h.requests[1].resolve(b);await q;h.requests[0].resolve(a);await p;assert.equal(a.track.readyState,'ended');assert.equal(b.track.readyState,'live');stop(h,kind);assert.equal(b.track.readyState,'ended');assert.ok(h.contexts.every(c=>c.closed===1));assert.equal(h.raf.size,0)});
 test(`${kind}: pagehide invalidates pending acquisition`,async()=>{const h=harness(),a=stream('late',kind==='camera'?'video':'audio'),p=begin(h,kind);h.listeners.pagehide();h.requests[0].resolve(a);await p;assert.equal(a.track.readyState,'ended');assert.notEqual(h.api.snapshot().testState[kind],'pass');assert.equal(h.node(`#${kind}Stop`).disabled,true);assert.equal(h.raf.size,0);assert.ok(h.contexts.every(c=>c.closed===1));if(kind==='camera')assert.equal(h.node('#cameraVideo').srcObject,null)});
 test(`${kind}: stale failure cannot overwrite newer success`,async()=>{const h=harness(),p=begin(h,kind);await acquired(h,kind);h.requests[0].reject(error('NotAllowedError'));await p;assert.equal(h.api.snapshot().testState[kind],'pass');assert.equal(h.node(`#${kind}Stop`).disabled,false)});
 test(`${kind}: enumeration failure is recoverable and capture remains stoppable`,async()=>{const h=harness({enumerationError:'NotReadableError'}),s=await acquired(h,kind);assert.equal(h.api.snapshot().testState[kind],'pass');assert.equal(h.node(`#${kind}Stop`).disabled,false);assert.match(h.node(`#${kind}Hint`).textContent,/device list/i);stop(h,kind);assert.equal(s.track.readyState,'ended');assert.ok(h.contexts.every(c=>c.closed===1));assert.equal(h.raf.size,0)});
 test(`${kind}: Stop while enumerating cannot be undone by completion`,async()=>{const h=harness({deferEnumeration:true}),p=begin(h,kind),s=stream('current',kind==='camera'?'video':'audio');h.requests[0].resolve(s);await tick();assert.equal(h.enums.length,1);stop(h,kind);h.enums[0].resolve([{kind:kind==='camera'?'videoinput':'audioinput',deviceId:'obsolete',label:'Old'}]);await p;assert.equal(s.track.readyState,'ended');assert.equal(h.node(`#${kind}Stop`).disabled,true);assert.notEqual(h.api.snapshot().testState[kind],'pass');assert.equal(h.node(`#${kind}Select`).options.length,0)});
 test(`${kind}: stale selected-device rejection cannot start fallback after pagehide`,async()=>{const h=harness();h.node(`#${kind}Select`).value='selected';const p=begin(h,kind);h.listeners.pagehide();h.requests[0].reject(error('OverconstrainedError'));await tick();assert.equal(h.requests.length,1);await p;assert.equal(h.node(`#${kind}Select`).value,'selected')});
 test(`${kind}: current selected-device fallback requests only its media type`,async()=>{const h=harness();h.node(`#${kind}Select`).value='missing';const p=begin(h,kind);h.requests[0].reject(error('OverconstrainedError'));await tick();assert.equal(h.requests.length,2);assert.equal(h.requests[1].constraints[kind==='camera'?'audio':'video'],false);assert.equal(h.requests[1].constraints[kind==='camera'?'video':'audio'],true);h.requests[1].resolve(stream('default',kind==='camera'?'video':'audio'));await p;if(kind==='mic'){assert.equal(h.api.snapshot().testState.mic,'active');h.node('#micResponded').listeners.click()}assert.equal(h.api.snapshot().testState[kind],'pass');stop(h,kind)});
 test(`${kind}: current ended event cleans up and allows retry; stale ended is ignored`,async()=>{const h=harness(),a=await acquired(h,kind,'old'),oldEnded=a.track.listeners.ended,b=await acquired(h,kind,'new');oldEnded?.();assert.equal(b.track.readyState,'live');assert.equal(h.api.snapshot().testState[kind],'pass');b.track.end();assert.equal(h.node(`#${kind}Stop`).disabled,true);assert.equal(h.node(`#${kind}Start`).disabled,false);assert.equal(h.api.snapshot().testState[kind],'warn');assert.equal(h.raf.size,0);await acquired(h,kind,'retry');assert.equal(h.api.snapshot().testState[kind],'pass');stop(h,kind)});
 test(`${kind}: repeat start/stop cycles leave no tracks, contexts, graph nodes, or frames`,async()=>{const h=harness();for(let i=0;i<4;i++){const s=await acquired(h,kind);stop(h,kind);stop(h,kind);assert.equal(s.track.readyState,'ended');assert.equal(h.raf.size,0)}assert.ok(h.contexts.every(c=>c.closed===1&&c.nodes.every(n=>n.disconnected)));assert.equal(h.api.snapshot().testState[kind],'pass');assert.match(h.node(`#${kind}Hint`).textContent,/stopped/i)});
 test(`${kind}: language changes preserve pending and stopped hints`,async()=>{const h=harness(),p=begin(h,kind);h.api.changeLanguage('ja');assert.match(h.node(`#${kind}Hint`).textContent,/開始|準備|許可/);stop(h,kind);h.api.changeLanguage('en');assert.match(h.node(`#${kind}Hint`).textContent,/stopped/i);h.requests[0].resolve(stream('late',kind==='camera'?'video':'audio'));await p;assert.match(h.node(`#${kind}Hint`).textContent,/stopped/i)});
}
test('camera: rejected preview playback releases track and never marks checked',async()=>{const h=harness({play:()=>Promise.reject(error('NotAllowedError'))}),s=await acquired(h);assert.equal(s.track.readyState,'ended');assert.equal(h.node('#cameraVideo').srcObject,null);assert.equal(h.api.snapshot().testState.camera,'warn');assert.equal(h.node('#cameraStop').disabled,true);assert.ok(!h.toasts.some(t=>t[1]==='success'))});
test('camera: Stop while playback waits clears attachment and late completion is inert',async()=>{const d=deferred(),h=harness({play:()=>d.promise}),p=begin(h),s=stream('late');h.requests[0].resolve(s);await tick();stop(h);d.resolve();await p;assert.equal(s.track.readyState,'ended');assert.equal(h.node('#cameraVideo').srcObject,null);assert.equal(h.api.snapshot().testState.camera,'idle')});
test('mic: missing Web Audio never requests permission or acquires a track',async()=>{const h=harness({noAudioContext:true}),p=begin(h,'mic');await tick();assert.equal(h.requests.length,0);await p;assert.equal(h.api.snapshot().testState.mic,'unsupported');assert.equal(h.node('#micStop').disabled,true)});
test('mic: rejected resume releases tracks and context and never marks checked',async()=>{const h=harness({resume:()=>Promise.reject(error('NotAllowedError'))}),s=await acquired(h,'mic');assert.equal(s.track.readyState,'ended');assert.equal(h.contexts[0].closed,1);assert.equal(h.api.snapshot().testState.mic,'warn');assert.equal(h.raf.size,0)});
test('mic: Stop while resume waits closes operation context and late completion is inert',async()=>{const d=deferred(),h=harness({resume:()=>d.promise}),p=begin(h,'mic'),s=stream('late','audio');h.requests[0].resolve(s);await tick();stop(h,'mic');d.resolve();await p;assert.equal(s.track.readyState,'ended');assert.equal(h.contexts[0].closed,1);assert.equal(h.raf.size,0);assert.equal(h.api.snapshot().testState.mic,'idle')});
for(const config of [{constructFails:true},{sourceFails:true}])test(`mic: setup failure ${Object.keys(config)[0]} releases all owned resources`,async()=>{const h=harness(config),s=await acquired(h,'mic');assert.equal(s.track.readyState,'ended');assert.ok(h.contexts.every(c=>c.closed===1&&c.nodes.every(n=>n.disconnected)));assert.equal(h.raf.size,0);assert.equal(h.api.snapshot().testState.mic,'warn')});
test('camera and mic generations are independent',async()=>{const h=harness(),cam=await acquired(h),mic=await acquired(h,'mic');stop(h);assert.equal(cam.track.readyState,'ended');assert.equal(mic.track.readyState,'live');assert.equal(h.api.snapshot().testState.mic,'pass');assert.equal(h.raf.size,1);await acquired(h);stop(h,'mic');assert.ok(h.node('#cameraVideo').srcObject);assert.equal(h.api.snapshot().testState.camera,'pass');stop(h)});

for(const kind of ['camera','mic']) {
 test(`${kind}: device change while pending invalidates earlier selection`,async()=>{const h=harness();const p=begin(h,kind);h.node(`#${kind}Select`).value='new-device';h.node(`#${kind}Select`).listeners.change();assert.equal(h.requests.length,2);assert.equal(h.requests[1].constraints[kind==='camera'?'video':'audio'].deviceId.exact,'new-device');const newer=stream('new-device',kind==='camera'?'video':'audio');h.requests[1].resolve(newer);await tick();const older=stream('old-device',kind==='camera'?'video':'audio');h.requests[0].resolve(older);await p;assert.equal(older.track.readyState,'ended');assert.equal(newer.track.readyState,'live');if(kind==='mic'){assert.equal(h.api.snapshot().testState.mic,'active');h.node('#micResponded').listeners.click()}assert.equal(h.api.snapshot().testState[kind],'pass');stop(h,kind)});
 test(`${kind}: earlier request resolving first cannot leak while newer is pending`,async()=>{const h=harness(),p=begin(h,kind),q=begin(h,kind),a=stream('old',kind==='camera'?'video':'audio');h.requests[0].resolve(a);await p;assert.equal(a.track.readyState,'ended');assert.equal(h.api.snapshot().testState[kind],'active');const b=stream('new',kind==='camera'?'video':'audio');h.requests[1].resolve(b);await q;stop(h,kind);assert.equal(b.track.readyState,'ended');assert.equal(h.raf.size,0)});
 test(`${kind}: empty capture result fails honestly and releases all returned tracks`,async()=>{const h=harness(),p=begin(h,kind),s=stream('wrong-kind',kind==='camera'?'audio':'video');h.requests[0].resolve(s);await p;assert.equal(s.track.readyState,'ended');assert.equal(h.api.snapshot().testState[kind],'warn');assert.equal(h.node(`#${kind}Stop`).disabled,true)});
 test(`${kind}: default-device fallback rejection never loops or leaves checking`,async()=>{const h=harness();h.node(`#${kind}Select`).value='missing';const p=begin(h,kind);h.requests[0].reject(error('OverconstrainedError'));await tick();h.requests[1].reject(error('OverconstrainedError'));await p;assert.equal(h.requests.length,2);assert.equal(h.api.snapshot().testState[kind],'warn');assert.equal(h.node(`#${kind}Start`).disabled,false)});
 test(`${kind}: language changes preserve a recoverable list warning`,async()=>{const h=harness({enumerationError:'NotReadableError'});await acquired(h,kind);h.api.changeLanguage('ja');assert.match(h.node(`#${kind}Hint`).textContent,/一覧/);h.api.changeLanguage('en');assert.match(h.node(`#${kind}Hint`).textContent,/device list/i);assert.equal(h.node(`#${kind}Hint`).classList.contains('warning'),true);stop(h,kind)});
}
test('mic: resolved resume that remains suspended is not a successful test',async()=>{const h=harness({contextState:'suspended'}),s=await acquired(h,'mic');assert.equal(s.track.readyState,'ended');assert.equal(h.contexts[0].closed,1);assert.equal(h.api.snapshot().testState.mic,'warn')});
test('mic: partial graph setup failure disconnects all earlier nodes',async()=>{const h=harness({gainFails:true}),s=await acquired(h,'mic');assert.equal(s.track.readyState,'ended');assert.ok(h.contexts[0].nodes.length>0);assert.ok(h.contexts[0].nodes.every(n=>n.disconnected));assert.equal(h.contexts[0].closed,1);assert.equal(h.raf.size,0)});
test('mic: an already queued stale animation cannot duplicate the newer meter loop',async()=>{const h=harness();await acquired(h,'mic');const staleFrame=[...h.raf.values()][0];await acquired(h,'mic');assert.equal(h.raf.size,1);staleFrame();assert.equal(h.raf.size,1);stop(h,'mic');staleFrame();assert.equal(h.raf.size,0)});
test('initial default selections use empty device IDs rather than localized option labels',()=>{for(const kind of ['camera','mic']){const option=html.match(new RegExp(`<select[^>]+id="${kind}Select"[^>]*>\\s*(<option[^>]*>)`));assert.ok(option,kind);assert.match(option[1],/value=""/,'Default must not request an exact device with its translated label')}});
test('mic: application-owned startup failure rerenders fully after a language change',async()=>{const h=harness({contextState:'suspended'});h.api.changeLanguage('ja');await acquired(h,'mic');assert.match(h.node('#micHint').textContent,/音声解析/);h.api.changeLanguage('en');assert.match(h.node('#micHint').textContent,/Audio analysis could not start/);assert.doesNotMatch(h.node('#micHint').textContent,/音声解析/)});

test('mic: acquired silent stream stays checking until the user verifies meter response',async()=>{
  const h=harness(),s=await acquired(h,'mic','silent',false);
  assert.equal(s.track.readyState,'live');
  assert.equal(h.api.snapshot().testState.mic,'active');
  assert.equal(h.node('#micResponded').disabled,false);
  assert.equal(h.node('#micNotResponded').disabled,false);
  h.node('#micNotResponded').listeners.click();
  assert.equal(h.api.snapshot().testState.mic,'warn');
  h.node('#micResponded').listeners.click();
  assert.equal(h.api.snapshot().testState.mic,'pass');
  stop(h,'mic');
  assert.equal(h.node('#micResponded').disabled,true);
  assert.equal(h.node('#micNotResponded').disabled,true);
});

test('unexpected track ending revokes an active quick-check pass; normal Stop retains it',async()=>{
  for(const kind of ['camera','mic']){
    const h=harness();
    h.api.startQuick();
    const track=await acquired(h,kind,'initial');
    assert.equal(h.api.snapshot().quickCompleted.includes(kind),true,kind+': guided step passed');
    const previousEnded=track.track.listeners.ended;
    track.track.end();
    const afterEnd=h.api.snapshot();
    assert.equal(afterEnd.testState[kind],'warn',kind+': input ended unexpectedly');
    assert.equal(afterEnd.quickCompleted.includes(kind),false,kind+': interrupted step not counted');
    assert.equal(afterEnd.quickWarned.includes(kind),true,kind+': interrupted step reported as warning');
    const retry=await acquired(h,kind,'retry');
    assert.equal(h.api.snapshot().quickCompleted.includes(kind),true,kind+': new check may pass');
    previousEnded?.();
    assert.equal(h.api.snapshot().quickCompleted.includes(kind),true,kind+': stale ended callback ignored');
    stop(h,kind);
    assert.equal(retry.track.readyState,'ended');
    assert.equal(h.api.snapshot().quickCompleted.includes(kind),true,kind+': intentional Stop preserves result');
  }
});

for (const kind of ['camera','mic']) {
  test(kind + ': switching language relabels defaults and unnamed inputs without restarting capture', async () => {
    const h=harness({ deferEnumeration:true });
    const pending=begin(h,kind);
    const type=kind==='camera'?'video':'audio';
    const input=stream('selected',type);
    h.requests[0].resolve(input);
    await tick();
    h.enums[0].resolve([
      {kind:type+'input',deviceId:'selected',label:'Fixture A'},
      {kind:type+'input',deviceId:'unnamed',label:''}
    ]);
    await pending;
    const select=h.node('#'+kind+'Select');
    const labels=()=>select.options.map(option=>option.textContent);
    assert.deepEqual(labels(),['Default device','Fixture A','Device 2']);
    select.value='selected';
    h.api.changeLanguage('ja');
    assert.deepEqual(labels(),['既定のデバイス','Fixture A','デバイス 2']);
    if(kind==='mic')assert.match(h.node('#micChannelMode').textContent,/モノラル|ステレオ/);
    h.api.changeLanguage('en');
    assert.deepEqual(labels(),['Default device','Fixture A','Device 2']);
    assert.equal(select.value,'selected');
    assert.equal(input.track.readyState,'live');
    assert.equal(h.requests.length,1);
    stop(h,kind);
  });
}

// The global indicator describes device ownership, not the success of a check.
const stopCapture = h => h.node('#stopCapture').listeners.click();
const activity = (h, kind) => h.node('#'+kind+'Activity').textContent;
test('joint stop during a mixed live/pending session preserves earlier checks and rejects every late track', async()=>{
  const h=harness();
  h.api.startQuick();
  const camera=await acquired(h,'camera'), pending=begin(h,'mic');
  assert.equal(h.node('#captureBar').hidden,false);
  assert.match(activity(h,'camera'),/Camera on/i);
  assert.match(activity(h,'mic'),/Mic starting/i);
  assert.equal(h.node('#stopCapture').textContent,'Stop both');
  h.api.changeLanguage('ja');
  assert.match(activity(h,'camera'),/カメラ.*使用中/);
  assert.match(activity(h,'mic'),/マイク.*準備中/);
  assert.equal(h.node('#stopCapture').textContent,'まとめて停止');
  stopCapture(h);
  const a=stream('late','audio'), b=stream('other','audio');
  h.requests[1].resolve({...a,getTracks:()=>[a.track,b.track]});
  await pending;
  assert.deepEqual([camera,a,b].map(s=>s.track.stops),[1,1,1]);
  assert.equal(h.api.snapshot().testState.camera,'pass');
  assert.equal(h.api.snapshot().testState.mic,'idle');
  assert.equal(h.node('#captureBar').hidden,true);
  assert.equal(h.node('#cameraVideo').srcObject,null);
  assert.equal(h.contexts.length,0);
  assert.equal(h.requests.length,2);
});

test('both inputs report on while play/resume are unresolved; stop then restart cannot revive either old input',async()=>{
  const play=deferred(), resume=deferred(), h=harness({play:()=>play.promise,resume:()=>resume.promise});
  const a=begin(h), b=begin(h,'mic'), cam=stream('old'), mic=stream('old','audio');
  h.requests[0].resolve(cam);h.requests[1].resolve(mic);await tick();
  assert.match(activity(h,'camera'),/Camera on/i);
  assert.match(activity(h,'mic'),/Mic on/i);
  stopCapture(h);
  assert.deepEqual([cam.track.stops,mic.track.stops,h.contexts[0].closed],[1,1,1]);
  const newer=begin(h,'camera');
  play.resolve();resume.resolve();await Promise.all([a,b]);
  assert.match(activity(h,'camera'),/Camera starting/i);
  assert.equal(activity(h,'mic'),'');
  assert.equal(h.node('#stopCapture').textContent,'Stop');
  const c=stream('new');
  h.requests[2].resolve(c);await newer;
  assert.equal(c.track.readyState,'live');
  assert.equal(h.raf.size,0);
  stopCapture(h);
  assert.equal(c.track.stops,1);
});

test('joint stop cleans graph and meter and preserves successful results; a disconnected input keeps its recovery note',async()=>{
  const h=harness(),cam=await acquired(h),mic=await acquired(h,'mic');
  cam.track.end();
  assert.equal(activity(h,'camera'),'');
  assert.match(activity(h,'mic'),/Mic on/i);
  const hint=h.node('#cameraHint').textContent;
  assert.match(hint,/connection/i);
  stopCapture(h);
  assert.equal(h.node('#cameraHint').textContent,hint);
  assert.equal(h.node('#captureBar').hidden,true);
  assert.equal(h.api.snapshot().testState.mic,'pass');
  assert.equal(mic.track.stops,1);
  assert.equal(h.raf.size,0);
  assert.ok(h.contexts.every(c=>c.closed===1&&c.nodes.every(n=>n.disconnected)));
  assert.equal(h.node('#micLevel').textContent,'0');
});

for(const kind of ['camera','mic']){
  test(kind+': a replacement in progress is not a completed step and a stale failure cannot trigger fallback after joint stop',async()=>{
    const h=harness();
    h.api.startQuick();await acquired(h,kind);
    h.node('#'+kind+'Select').value='different';
    const pending=begin(h,kind);
    assert.equal(h.api.snapshot().quickCompleted.includes(kind),false);
    stopCapture(h);h.requests[1].reject(error('OverconstrainedError'));await pending;
    assert.equal(h.requests.length,2);
    assert.equal(h.node('#captureBar').hidden,true);
    assert.equal(h.api.snapshot().testState[kind],'idle');
  });
  for(const [name,en,ja] of [
    ['NotAllowedError',/permission.*(browser|site).*OS/i,/許可.*ブラウザー.*OS/],
    ['SecurityError',/blocked|restricted/i,/制限/],
    ['NotFoundError',/not found.*connect/i,/見つかりません.*接続/],
    ['OverconstrainedError',/default device/i,/既定/],
    ['NotReadableError',/another app.*connection/i,/ほかのアプリ.*接続/],
    ['AbortError',/could not start.*try again/i,/開始できません.*もう一度/],
    ['PrivateException',/could not start.*try again/i,/開始できません.*もう一度/],
  ]){
    test(kind+': '+name+' gives actionable, translatable recovery without exposing raw diagnostics',async()=>{
      const h=harness(), pending=begin(h,kind);
      h.requests[0].reject(Object.assign(new Error('Private error / device 0x7777'),{name}));await pending;
      const hint=h.node('#'+kind+'Hint');
      assert.match(hint.textContent,en);
      assert.doesNotMatch(hint.textContent,/Private|0x7777|is being used/i);
      assert.equal(h.node('#captureBar').hidden,true);
      h.api.changeLanguage('ja');
      assert.match(hint.textContent,ja);
      assert.doesNotMatch(hint.textContent,/Private|0x7777|使用中です/);
      assert.equal(h.requests.length,1);
      await acquired(h,kind);
      assert.equal(hint.classList.contains('warning'),false);
      stop(h,kind);
    });
  }
  test(kind+': insecure origins and missing APIs give distinct local advice without a media request',async()=>{
    for(const [config,en,ja] of [[{secure:false},/HTTPS/,/HTTPS/],[{noCapture:true},/another browser/i,/別のブラウザー/]]){
      const h=harness(config);await begin(h,kind);
      assert.equal(h.api.snapshot().testState[kind],'unsupported');
      assert.equal(h.requests.length,0);
      assert.match(h.node('#'+kind+'Hint').textContent,en);
      h.api.changeLanguage('ja');
      assert.match(h.node('#'+kind+'Hint').textContent,ja);
      assert.equal(h.node('#captureBar').hidden,true);
    }
  });
  test(kind+': a rejected playback / audio setup does not falsely report a denied device permission',async()=>{
    const rejected=()=>Promise.reject(error('NotAllowedError'));
    const h=harness({play:rejected,resume:rejected});
    const s=await acquired(h,kind);
    assert.match(h.node('#'+kind+'Hint').textContent,kind==='camera'?/preview/i:/audio analysis/i);
    assert.doesNotMatch(h.node('#'+kind+'Hint').textContent,/permission/i);
    assert.equal(s.track.stops,1);
    assert.equal(h.node('#captureBar').hidden,true);
  });
}

// Exercise the same preview, explicit copy, and stale-result handlers as the page.
function reportHarness(writeText,language='en'){
  const fields=new Map();
  const $=selector=>{
    if(!fields.has(selector))fields.set(selector,{
      value:'',textContent:'',open:false,disabled:false,selected:false,focused:false,
      showModal(){this.open=true},close(){this.open=false},focus(){this.focused=true},select(){this.selected=true}
    });
    return fields.get(selector);
  };
  const ctx=vm.createContext({language,$,navigator:writeText?{clipboard:{writeText}}:{}});
  const body=html.match(/    \/\/ REPORT:BEGIN([\s\S]+?)    \/\/ REPORT:END/);
  assert.ok(body,'report and copy implementation must exist');
  const translate=html.split('\n').find(line=>line.startsWith('    function t('));
  vm.runInContext([translations,translate,state,body[1],
    'this.api={testState,openReport,copyReport,resetReport};'].join('\n'),ctx);
  return {...ctx.api,$};
}

test('report shows a read-only, explicit preview dialog with a single write-only copy action',()=>{
  const dialog=html.match(/<dialog id="reportDialog"[\s\S]*?<\/dialog>/)?.[0];
  assert.ok(dialog);
  assert.match(dialog,/<textarea[^>]*id="reportPreview"[^>]*readonly/);
  assert.match(dialog,/<button[^>]*id="copyReport"[^>]*type="button"/);
  assert.match(html,/\$\('#showReport'\)\.addEventListener\('click',openReport\)/);
  assert.match(html,/\$\('#copyReport'\)\.addEventListener\('click',copyReport\)/);
  assert.doesNotMatch(html,/clipboard\.read|execCommand\(/);
});
for(const language of ['ja','en']){
  test(language+': preview and copied text contain only a frozen allowlist of eight statuses',async()=>{
    const writes=[],h=reportHarness(async text=>writes.push(text),language);
    Object.assign(h.testState,{camera:'pass',mic:'warn',speaker:'active',screen:'unsupported',keyboard:'pass',pointer:'pass',sensor:'raw-key-314',arbitrary:'secret'});
    for(const selector of ['#browserValue','#platformValue','#screenValue','#cameraSelect','#micSelect','#gamepadName','#keyCode','#sensorAlpha','#micPeakDb','#cameraHint']){
      h.$(selector).value=h.$(selector).textContent='PRIVATE-0x7777';
    }
    h.openReport();
    assert.deepEqual(writes,[]);
    const preview=h.$('#reportPreview').value;
    assert.equal(preview.split('\n').length,9);
    assert.match(preview,/3 \/ 8/);
    assert.match(preview,language==='ja'?/カメラ：確認済み\nマイク：要確認\nスピーカー：確認中\n画面：非対応/:/Camera: Checked\nMicrophone: Needs attention\nSpeakers?: Checking\nDisplay: Unsupported/);
    assert.doesNotMatch(preview,/PRIVATE|secret|raw-key|arbitrary|0x7777/);
    h.testState.camera='warn';
    await h.copyReport();
    assert.deepEqual(writes,[preview]);
    assert.match(h.$('#copyFeedback').textContent,language==='ja'?/コピーしました/:/Copied/i);
    h.resetReport();
    assert.equal(h.$('#reportPreview').value,'');
    h.openReport();
    assert.match(h.$('#reportPreview').value,/2 \/ 8/);
  });
  for(const mode of ['rejected','unsupported']){
    test(language+': '+mode+' clipboard selects preview and offers manual copy without a false success',async()=>{
      const h=reportHarness(mode==='rejected'?async()=>{throw Error('Private error')}:null,language);
      h.openReport();
      await h.copyReport();
      assert.ok(h.$('#reportPreview').selected&&h.$('#reportPreview').focused);
      assert.equal(h.$('#copyReport').disabled,false);
      assert.match(h.$('#copyFeedback').textContent,language==='ja'?/手動/:/manually/i);
      assert.doesNotMatch(h.$('#copyFeedback').textContent,/Private|Copied|コピーしました/i);
    });
  }
}
test('closing or reopening the report while a clipboard request is pending cannot steal focus or update another preview',async()=>{
  const first=deferred(),second=deferred(),requests=[first,second];
  const h=reportHarness(()=>requests.shift().promise);
  h.openReport();const old=h.copyReport();
  assert.equal(h.$('#copyReport').disabled,true);
  h.resetReport();h.openReport();const current=h.copyReport();
  first.reject(Error('blocked'));await old;
  assert.equal(h.$('#copyReport').disabled,true);
  assert.equal(h.$('#copyFeedback').textContent,'');
  assert.equal(h.$('#reportPreview').focused,false);
  second.resolve();await current;
  assert.match(h.$('#copyFeedback').textContent,/Copied/i);
});
