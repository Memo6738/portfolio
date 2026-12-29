import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {speechPlan,spokenText,mouthTrack,frenchVoices,configure} from '../assets/mica-parole.js?v=timbre-1';
import {createVoice} from '../assets/mica-voice.js';
import {prepareFast,instantAudio} from '../assets/mica-rapide.js?v=direct-1';
import {installPack,packSize} from '../assets/mica-pack.js';

const voices=[
  {name:'France compact',default:true,lang:'fr-FR',localService:true},
  {name:'France HD en ligne',lang:'fr-FR',localService:false},
  {name:'Sans statut',lang:'fr-FR'},
  {name:'English HD',lang:'en-US',localService:true},
  {name:'Claire Premium',lang:'fr_FR',localService:true}
];

test('La liste privilégie une voix enrichie et refuse les voix sans garantie locale',()=>{
  const selected=frenchVoices({getVoices:()=>voices});
  assert.deepEqual(selected.map(v=>v.name),['Claire Premium','France compact']);
  assert.deepEqual(frenchVoices({getVoices:()=>voices.slice(1,4)}),[]);
});

test('Les sigles, les heures et les liens ne sont préparés que pour la lecture',()=>{
  const raw='Mica, tu utilises ChatGPT et n8n pour lire un PDF à 14h30 ?';
  const sound=spokenText(raw);
  assert.match(sound,/Tchat gé pé té et enne huit enne/);
  assert.match(sound,/pé dé èfe à 14 heures 30\?/);
  assert.equal(raw.endsWith('PDF à 14h30 ?'),true);
  assert.doesNotMatch(spokenText('Voir https://example.org/a?q=X33.'),/example|X33/);
  assert.equal(spokenText('1 semaine et 1 jour'),'une semaine et un jour');
});

test('L’intonation et les silences varient avec la phrase, le débit est réglable',()=>{
  const script='Très bien. On prépare le brouillon ensemble ?';
  const plan=speechPlan(script);
  assert.equal(plan.length,2);
  assert.ok(plan[1].pitch>plan[0].pitch);
  assert.ok(plan[1].question);
  assert.ok(plan[1].pause>plan[0].pause);
  assert.ok(speechPlan(script,'calm')[0].rate<plan[0].rate);
  assert.ok(speechPlan(script,'brisk')[0].rate>plan[0].rate);
  const long='une tâche à traiter, '.repeat(24)+'on vérifie ?';
  const split=speechPlan(long);
  assert.ok(split.every(p=>p.text.length<=155));
  assert.equal(split.map(p=>p.text).join(' '),spokenText(long));
  const track=mouthTrack('Mica, oui.',1);
  assert.equal(track[0].shape,1);
  assert.equal(track[4].shape,0);
  assert.ok(track[5].time-track[4].time>100);
  assert.equal(track.at(-1).shape,0);
});

function stub(t,key,value){
  const before=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key];});
}

test('Une interruption dans un silence empêche la phrase suivante et les appels distants',async t=>{
  const parts=[];
  stub(t,'document',{hidden:false});
  stub(t,'fetch',()=>assert.fail('Pas de requête pendant la lecture locale'));
  stub(t,'SpeechSynthesisUtterance',class {constructor(text){this.text=text;}});
  stub(t,'speechSynthesis',{getVoices:()=>voices,speak:u=>{parts.push(u);u.onstart();},cancel(){}});
  configure({mode:'device',speed:'normal'});
  const voice=createVoice({guided:true,change(){}});
  await voice.speak('Bonjour. On commence ?',false,true);
  assert.equal(parts[0].voice.name,'Claire Premium');
  assert.equal(voice.pose().talk,1);
  parts[0].onend();
  voice.stop();
  parts[0].onend();
  await new Promise(resolve=>setTimeout(resolve,160));
  assert.equal(parts.length,1);
  assert.equal(voice.playing(),false);
});

test('Le module HD ne télécharge que des ressources fixes et de la taille annoncée',async t=>{
  const files=[];
  stub(t,'caches',{open:async()=>({
    match:async url=>{
      files.push(new URL(url));
      return true;
    }
  })});
  stub(t,'fetch',()=>assert.fail('Cache déjà rempli'));
  await installPack(new AbortController().signal,()=>{});
  assert.equal(files.length,7);
  assert.ok(files.every(file=>file.pathname.includes('/vendor/speech/')&&!file.search));
  assert.equal(Math.round(files.reduce((sum,file)=>sum+statSync(file).size,0)/1e6),packSize);
  const wav=readFileSync(new URL('../assets/voix/extrait-mica-hd.wav',import.meta.url));
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  assert.equal(wav.readUInt32LE(24),24000);
  assert.equal(wav.readUInt32LE(40),wav.length-44);
});

test('Un chargement interrompu est nettoyé sans laisser de voix à moitié installée',async t=>{
  const ctl=new AbortController();
  ctl.abort();
  let cleared=false;
  stub(t,'caches',{open:async()=>({}),delete:async()=>{cleared=true;}});
  stub(t,'fetch',()=>assert.fail('Chargement annulé'));
  await assert.rejects(installPack(ctl.signal,()=>{}),{name:'AbortError'});
  assert.equal(cleared,true);
});

const rapidFiles=ext=>new URL('../assets/voix/rapide.'+ext,import.meta.url);
test('Les extraits HD et leurs repères labiaux tiennent dans moins de 5 Mo',()=>{
  const audio=readFileSync(rapidFiles('bin'));
  const book=readFileSync(rapidFiles('json'));
  assert.ok(audio.length+book.length<5000000);
  const entries=Object.values(JSON.parse(book));
  assert.equal(entries.length,175);
  let offset=0;
  for(const [start,len,marks] of entries){
    assert.equal(start,offset);
    assert.equal(audio.toString('ascii',start,start+3),'ID3');
    assert.ok(len>0&&marks.length>=2&&marks.length%2===0);
    for(let i=0;i<marks.length;i+=2){
      assert.ok(marks[i]>=(marks[i-2]??0));
      assert.ok(Number.isInteger(marks[i+1])&&marks[i+1]>=0&&marks[i+1]<8);
    }
    offset+=len;
  }
  assert.equal(offset,audio.length);
});

test('HD rapide utilise deux fichiers fixes, y compris pour un échange personnalisé',async t=>{
  const calls=[];
  stub(t,'fetch',async(url,options)=>{
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.mode,'same-origin');
    calls.push(url.href);
    return new Response(readFileSync(url));
  });
  const ctx={decodeAudioData:async bits=>{
    assert.equal(Buffer.from(bits).toString('ascii',0,3),'ID3');
    return {getChannelData:()=>new Float32Array(2),duration:1};
  }};
  const ctl=new AbortController();
  const read=(text,state)=>instantAudio(ctx,text,state,ctl.signal);
  await Promise.all([prepareFast(),prepareFast()]);
  assert.deepEqual(calls,['json','bin'].map(ext=>rapidFiles(ext).href+'?v=direct-1'));
  const hi="Salut ! Qu'est-ce qui te prend le plus de temps en ce moment ?";
  assert.equal((await read(hi)).length,1);
  const question='Pour les 40 factures, dans quel cas faut-il bloquer la relance ?';
  const state={id:'free',slot:'block',facts:{follow:true,item:'factures'},question};
  const aside='On bloque la relance si la facture est réglée.';
  assert.equal((await read(question,state)).length,1);
  assert.equal((await read(aside+' '+question,{...state,aside})).length,2);
  assert.equal(await read(question,{...state,generated:true}),undefined);
  assert.equal(await read('On attend 23 jours. '+question,state),undefined);
  assert.equal(await read('Texte inédit à conserver en entier.'),undefined);
  ctl.abort();
  assert.equal(await read(hi),undefined);
  assert.equal(calls.length,2);
});
