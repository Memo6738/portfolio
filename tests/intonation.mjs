import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {configure} from '../assets/mica-parole.js?v=souffle-1';

const expression=()=>import('../assets/mica-expression.js');
const book=JSON.parse(readFileSync(new URL('../assets/voix/rapide.json',import.meta.url)));

test('La vraie file de lecture module deux extraits hors ligne et s’arrête immédiatement',async t=>{
  const {createVoice}=await import('../assets/mica-voice.js');
  const {prepareFast}=await import('../assets/mica-rapide.js?v=souffle-1');
  const {initialize,setVoice}=await import('../assets/vendor/speech/espeak-phonemizer/dist/espeak.mjs');
  await initialize();await setVoice('fr');
  const sources=[],gains=[];
  t.mock.method(globalThis,'fetch',async url=>new Response(readFileSync(url)));
  await prepareFast(true);
  const initial=fetch.mock.callCount();
  const param=()=>({setValueCurveAtTime(values,start,duration){Object.assign(this,{values,start,duration});}});
  const stub={connect(){},disconnect(){this.off=true;},start(at){this.at=at;},stop(){this.stopped=true;}};
  globalThis.AudioContext=class{
    state='running';currentTime=1;sampleRate=24000;
    createBufferSource(){const node={...stub,playbackRate:param()};sources.push(node);return node;}
    createGain(){const node={...stub,gain:param()};gains.push(node);return node;}
    async decodeAudioData(){return {duration:2,sampleRate:24000,getChannelData:()=>new Float32Array(48000)};}
  };
  t.after(()=>{delete globalThis.AudioContext;configure({speed:'normal'});});
  configure({mode:'auto',speed:'brisk'});
  const voice=createVoice({guided:true,change(){}});
  await voice.speak('Avec plaisir ! Vous voulez essayer ?');
  assert.equal(sources.length,2);
  assert.equal(gains.length,2);
  assert.equal(sources[0].at,1.015);
  // Les deux extraits fictifs sont silencieux, seule la marge minimale est ajoutée.
  assert.equal(sources[1].at,1.015+2/1.1+.028);
  assert.equal(gains[1].gain.duration,2/1.1);
  assert.ok(Math.max(...gains[0].gain.values)>Math.max(...gains[1].gain.values));
  assert.notDeepEqual(sources[0].playbackRate.values,sources[1].playbackRate.values);
  assert.equal(fetch.mock.callCount(),initial);
  voice.stop();
  assert.ok(sources.every(node=>node.off&&node.stopped)&&gains.every(node=>node.off));
  assert.equal(voice.playing(),false);
  // Un ancien navigateur peut exposer la méthode mais refuser la programmation.
  globalThis.AudioContext.prototype.createGain=()=>({...stub,gain:{setValueCurveAtTime(){throw Error('Non pris en charge');}}});
  await voice.speak('Avec plaisir !');
  assert.equal(voice.playing(),true);
  assert.equal(sources.at(-1).playbackRate.value,1.1);
  assert.equal(fetch.mock.callCount(),initial);
  voice.stop();
});

test('Le sens de la phrase prime sur un simple point d’exclamation',async()=>{
  const {delivery}=await expression();
  for(const [text,style] of [
    ['Bonjour, Chloé !','accueil'],['Avec plaisir !','joie'],['Votre parcours est prêt.','joie'],
    ['Je n’ai pas bien saisi.','soutien'],['Pas de souci !','soutien'],['On pourra y revenir.','soutien'],
    ['Attention, ne publiez pas ces informations !','prudence'],['Le paiement a échoué !','prudence'],
    ['On vérifie ensemble ?','invitation'],['Comment ça marche ?','question'],
    ['On passe de 23 jours à 37 jours.','precision'],['Je vous propose deux ateliers.','explication'],
    ['C’est un bon début.','joie'],['Je suis là.','soutien'],['Ce n’est pas grave !','soutien'],
    ['On bloque l’envoi si un champ manque.','prudence'],['On attend 13 jours avant de continuer.','precision']
  ])assert.equal(delivery(text).style,style,text);
});

test('Un encouragement suivi d’une question change de ton même à la virgule',async()=>{
  const {contour}=await expression();
  const {spans}=contour('Très bien, on continue ?',[0,0,120,5,280,2,340,4,540,0,705,3,830,6,1040,4,1450,0],1.45,1);
  assert.deepEqual(spans.map(p=>p.style),['joie','invitation']);
  const hello=contour('Bonjour, Anaïs !',[0,0,100,5,430,0,510,4,980,0],.98,1);
  assert.equal(hello.spans.length,1);
});

test('Les variations suivent les syllabes et changent avec la fin de la phrase',async()=>{
  const {contour}=await expression();
  const marks=[0,0,100,5,220,1,320,3,510,6,620,4,800,7,880,5,1120,0];
  const shape=text=>contour(text,marks,1.15,1);
  const invitation=shape('On peut essayer ?'),answer=shape('On peut essayer.');
  const joy=shape('Super, on a réussi !'),gentle=shape('Pas de souci, on reprend.');
  assert.ok(invitation.rates.at(-5)>answer.rates.at(-5)+.055);
  assert.ok(Math.max(...joy.rates)-Math.min(...joy.rates)>.065);
  assert.ok(Math.max(...gentle.gains)<Math.max(...joy.gains));
  assert.notDeepEqual(joy.rates,gentle.rates);
  const shifted=contour('Super, on a réussi !',[0,0,170,3,240,7,610,4,830,6,920,3,1090,0],1.15,1);
  assert.notDeepEqual(joy.rates,shifted.rates);
});

test('Un seul enregistrement peut sourire puis poser une question et revenir au calme',async()=>{
  const {contour,frameAt}=await expression();
  const text='Bonjour, moi c’est Mica. On prend un exemple ensemble ?';
  const curve=contour(text,book[text][2],3.2,1);
  assert.ok(frameAt(curve,.85).smile>0);
  assert.equal(frameAt(curve,.85).lift,0);
  assert.ok(frameAt(curve,3).lift>.5);
  const [label,entry]=Object.entries(book).find(([s])=>s.startsWith('Vous explorez Claude ?'));
  const other=contour(label,entry[2],entry[2].at(-2)/1000,1);
  const firstPause=entry[2].find((v,i,m)=>i%2===0&&v>200&&m[i+1]===0&&m[i+2]-v>150);
  assert.ok(frameAt(other,firstPause/1000-.14).lift>.45);
  assert.equal(frameAt(other,other.duration-.1).lift,0);
});

test('Les 258 extraits gardent leur durée, leurs repères et les trois débits',async()=>{
  const {contour,frameAt}=await expression();
  for(const [text,[,,marks]] of Object.entries(book)){
    const seconds=marks.at(-2)/1000;
    for(const speed of [.91,1,1.10]){
      const {rates,gains,duration,...rest}=contour(text,marks,seconds,speed);
      assert.equal(duration,seconds/speed);
      assert.ok(gains.every(g=>g>=.74&&g<=1));
      assert.ok(rates.every(r=>r>=speed*.91&&r<=speed*1.09));
      let end=0;
      for(let i=1;i<rates.length;i++){
        end+=(rates[i-1]+rates[i])*.5*duration/(rates.length-1);
        assert.ok(Math.abs(rates[i]-rates[i-1])<.032,'Transition douce entre deux points');
      }
      assert.ok(Math.abs(end-seconds)<.00001);
      let last=-1;
      for(let t=0;t<=duration;t+=.08){
        const {time}=frameAt({rates,gains,duration,...rest},t);
        assert.ok(time>last&&time<=seconds+.001);
        last=time;
      }
    }
  }
});
