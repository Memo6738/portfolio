import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const load=()=>import('../assets/mica-souffle.js');
const hz=24000;
const demo='Vous voulez en savoir plus sur Mehmet ? Je peux vous présenter son parcours et ses activités.';
const [,,marks]=JSON.parse(readFileSync(new URL('../assets/voix/rapide.json',import.meta.url)))[demo];
const clip=(duration=5)=>{
  const samples=new Float32Array(hz*duration).fill(.14);
  return {start:0,rate:1,buffer:{duration,sampleRate:hz},marks,samples};
};

test('Le débit s’allège avant une pause et reprend après, sans dérive de durée',async()=>{
  const {contour}=await import('../assets/mica-expression.js');
  const samples=[0,0,120,5,280,2,340,4,540,0,705,3,830,6,1040,4,1450,0];
  const curve=contour('On vérifie, puis on envoie.',samples,1.45,1);
  const {beats}=curve.spans[0];
  assert.ok(beats.some(p=>p.at<.55&&p.change<0));
  assert.ok(beats.some(p=>p.at>.69&&p.change>0));
  assert.ok(Math.abs(curve.positions.at(-1)-1.45)<.00001);
});

test('Un souffle seulement dans une vraie pause, ni sur un son ni en début ou fin de réponse',async()=>{
  const {windows}=await load();
  const c=clip();
  assert.deepEqual(windows(c),[]);
  c.samples.fill(0,0,.2*hz);c.samples.fill(0,4.7*hz);
  c.samples.fill(0,2.13*hz,2.39*hz);
  const openings=windows(c);
  assert.equal(openings.length,1);
  assert.ok(openings[0].from>=2.13&&openings[0].to<=2.39);
  assert.equal(windows({...c,marks:[0,0,500,3,4800,0]}).length,0);
  c.samples.fill(.18,2.22*hz,2.28*hz);
  assert.deepEqual(windows(c),[]);
});

test('Le souffle est court, discret, irrégulier, fondu aux deux bords',async()=>{
  const {air}=await load();
  const a=air(.18,14),b=air(.18,91);
  assert.notDeepEqual(a,b);
  assert.equal(a.length,Math.round(.18*16000));
  assert.ok(Math.abs(a[0])<1e-6&&Math.abs(a.at(-1))<1e-6);
  assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<.035));
  const rms=Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
  assert.ok(rms>.0025&&rms<.006);
});

test('Une virgule tôt dans la réponse ou deux pauses rapprochées ne font pas haleter Mica',async()=>{
  const {breathe}=await load();
  const {contour,frameAt}=await import('../assets/mica-expression.js');
  const c=clip(8);
  c.marks=[0,3,1790,0,2020,4,3830,0,4070,3,5210,0,5480,4,7990,0];
  for(const ms of [1790,3830,5210])c.samples.fill(0,ms*24,(ms+220)*24);
  c.envelope=contour('Pour le premier essai, on écrit un message, on le relit, puis on en parle.',c.marks,8,1);
  c.duration=8;
  const breaths=[];
  const ctx={currentTime:0,createBufferSource:()=>({connect(){},start(){}}),
    createBuffer:(_,n,sr)=>({duration:n/sr,copyToChannel(){}})};
  breathe(ctx,c,null,0,breaths);
  assert.equal(breaths.length,1);
  assert.ok(frameAt(c.envelope,breaths[0].start).time>3.83);
  assert.ok(frameAt(c.envelope,breaths[0].end).time<4.05);
});

test('Les pauses suivent la ponctuation et tiennent compte du silence déjà enregistré',async()=>{
  const {spacing}=await load();
  const gap=(end,silence=.08,lead=.08)=>spacing({end,tail:silence,duration:3},lead,1);
  assert.ok(gap('?')>gap('.'));
  assert.ok(gap('.')>gap(','));
  assert.ok(gap('.',.12)<gap('.',.06));
  assert.ok(gap('?',0,0)<=.19);
  assert.ok(gap('.',.22,.25)>=.02);
});

test('Une phrase avec prise de souffle conserve la même durée et s’interrompt avec le chat',async t=>{
  const {createVoice}=await import('../assets/mica-voice.js');
  const {configure}=await import('../assets/mica-parole.js?v=souffle-1');
  const {prepareFast}=await import('../assets/mica-rapide.js?v=souffle-1');
  const {initialize,setVoice}=await import('../assets/vendor/speech/espeak-phonemizer/dist/espeak.mjs');
  await initialize();await setVoice('fr');
  t.mock.method(globalThis,'fetch',async url=>new Response(readFileSync(url)));
  await prepareFast(true);
  const initial=fetch.mock.callCount(),nodes=[];
  const base={connect(){},disconnect(){this.off=true;},start(at){this.at=at;},stop(){this.stopped=true;}};
  const param=()=>({setValueCurveAtTime(samples,at,duration){this.duration=duration;}});
  globalThis.AudioContext=class{
    state='running';currentTime=1;sampleRate=hz;
    createBufferSource(){const source={...base,playbackRate:param()};nodes.push(source);return source;}
    createGain(){return {...base,gain:param()};}
    createBuffer(_,len,sampleRate){return {sampleRate,duration:len/sampleRate,copyToChannel(){}};}
    async decodeAudioData(){
      const c=clip();c.samples.fill(0,2.13*hz,2.39*hz);
      return {...c.buffer,getChannelData:()=>c.samples};
    }
  };
  t.after(()=>delete globalThis.AudioContext);
  configure({mode:'auto',breaths:true});
  const voice=createVoice({guided:true,change(){}});
  await voice.speak(demo);
  assert.equal(nodes.length,2);
  assert.equal(nodes[0].at,1.015);
  assert.equal(nodes[0].playbackRate.duration,5);
  assert.ok(nodes[1].at>=1.015+2.10&&nodes[1].at+nodes[1].buffer.duration<1.015+2.46);
  voice.stop();
  assert.ok(nodes.every(n=>n.stopped&&n.off));
  configure({breaths:false});
  await voice.speak(demo);
  assert.equal(nodes.length,3);
  assert.equal(nodes[2].playbackRate.duration,5);
  voice.stop();
  assert.equal(fetch.mock.callCount(),initial);
});
