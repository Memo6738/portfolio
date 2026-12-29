import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {speechPlan,spokenText,mouthTrack,frenchVoices,configure} from '../assets/mica-parole.js?v=souffle-1';
import {createVoice} from '../assets/mica-voice.js';
import {prepareFast,instantAudio} from '../assets/mica-rapide.js?v=continue-1';
import {expandModel,expandReader} from '../assets/mica-compact.js';
import {installPack,packSize,packMode,fileURL} from '../assets/mica-pack.js';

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
  assert.equal(files.length,3);
  assert.ok(files.every(file=>file.pathname.includes('/vendor/speech/compact/')&&!file.search));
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
test('Les extraits HD et leurs repères labiaux tiennent dans moins de 5,1 Mo',()=>{
  const audio=readFileSync(rapidFiles('bin'));
  const book=readFileSync(rapidFiles('json'));
  assert.ok(audio.length+book.length<5100000);
  const entries=Object.values(JSON.parse(book));
  assert.equal(entries.length,258);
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
  assert.deepEqual(calls,['json','bin'].map(ext=>rapidFiles(ext).href+'?v=continue-1'));
  const hi="Salut ! Qu'est-ce qui te prend le plus de temps en ce moment ?";
  assert.equal((await read(hi)).length,1);
  assert.equal((await read('On attend 23 jours avant de continuer.')).length,1);
  assert.equal((await read('On adapte le ton pour votre équipe.')).length,1);
  assert.equal((await read('La diffusion se fera sur Instagram.')).length,1);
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

test('Le modèle, le timbre et le lecteur sont restaurés sans perte à partir des 64 Mo',async t=>{
  stub(t,'fetch',()=>assert.fail('Toutes les données de synthèse doivent déjà être locales'));
  const load=async file=>new Response(readFileSync(new URL(fileURL('compact/'+file))));
  const original=file=>readFileSync(new URL(fileURL(file)));
  const graph=await expandModel(load);
  assert.ok(original('kokoro-q8.bin').equals(graph));
  const read=await expandReader(load);
  for(const name of ['mica.bin','vocab.json','ort-wasm-simd-threaded.wasm','espeak-phonemizer/dist/wasm/espeak-ng.wasm']){
    assert.ok(original(name).equals(new Uint8Array(await read(name).arrayBuffer())),name);
  }
  const dict='espeak-phonemizer/dist/data/';
  const master=JSON.parse(original(dict+'manifest.json')).data.files;
  const source=original(dict+'data.data');
  const current=(await read(dict+'manifest.json').json()).data.files;
  const fr=Buffer.from(await read(dict+'data.data').arrayBuffer());
  assert.ok(current.fr_dict&&current['lang/roa/fr']);
  for(const [name,{offset,length}] of Object.entries(current)){
    const before=master[name].offset;
    assert.ok(fr.subarray(offset,offset+length).equals(source.subarray(before,before+length)),name);
  }
  assert.equal(packSize,64);
});

test('Les anciens utilisateurs de Mica HD ne rechargent rien',async t=>{
  const original=['mica.bin','vocab.json','espeak-phonemizer/dist/wasm/espeak-ng.wasm',
    'espeak-phonemizer/dist/data/manifest.json','espeak-phonemizer/dist/data/data.data',
    'ort-wasm-simd-threaded.wasm','kokoro-q8.bin'];
  stub(t,'caches',{has:async name=>name.endsWith('-v1'),open:async()=>({
    keys:async()=>original.map(file=>({url:fileURL(file)}))
  })});
  stub(t,'fetch',()=>assert.fail('La voix est déjà installée'));
  assert.equal(await packMode(),'original');
  await installPack(new AbortController().signal,()=>assert.fail('Aucun téléchargement'));
});

test('Une erreur de synthèse en HD continue ne change jamais de voix',async t=>{
  stub(t,'document',{hidden:false});
  stub(t,'fetch',()=>assert.fail('La synthèse ne doit rien transmettre'));
  let systemCalls=0,workerCalls=0;
  stub(t,'speechSynthesis',{getVoices:()=>voices,speak:()=>systemCalls++,cancel(){}});
  stub(t,'SpeechSynthesisUtterance',class {});
  stub(t,'AudioContext',class {state='running';});
  stub(t,'Worker',class {
    postMessage(data){
      if(data.text){
        workerCalls++;
        queueMicrotask(()=>this.onmessage({data:{id:data.id,error:true}}));
      }
    }
    terminate(){}
  });
  const updates=[];
  configure({mode:'neural'});
  t.after(()=>configure({mode:'auto'}));
  const voice=createVoice({change:(state,note)=>updates.push([state,note])});
  await voice.speak('Mon texte entièrement inédit pour Victor.');
  assert.equal(workerCalls,1);
  assert.equal(systemCalls,0);
  assert.equal(voice.playing(),false);
  assert.match(updates.at(-1)[1],/indisponible/);
  voice.releaseVoice();
});

function audioContext(){
  return {
    sampleRate:24000,
    decodeAudioData:async bits=>{
      assert.equal(Buffer.from(bits).toString('ascii',0,3),'ID3');
      return {duration:20,getChannelData:()=>new Float32Array(20*24000).fill(.12)};
    },
    createBuffer(channels,length,hz){
      const samples=new Float32Array(length);
      return {duration:length/hz,getChannelData:()=>samples,copyToChannel:data=>samples.set(data)};
    }
  };
}

// Dans Node, le lecteur phonétique ouvre ses ressources locales avant que l'on coupe le réseau.
test('La voix par défaut lit un délai inédit et un prénom sans le moteur de 64 Mo',async t=>{
  const {initialize,setVoice}=await import('../assets/vendor/speech/espeak-phonemizer/dist/espeak.mjs');
  await initialize();await setVoice('fr');
  const files=[];
  stub(t,'fetch',async(url,options)=>{
    files.push(url.pathname.split('/').pop());
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    return new Response(readFileSync(url));
  });
  const reader=await import('../assets/mica-rapide.js?essai');
  await reader.prepareFast(true);
  const loaded=[...files];
  const ctx=audioContext();
  const ctl=new AbortController();
  const read=text=>reader.instantAudio(ctx,text,null,ctl.signal,true);
  const a=await read('Maëlle, rendez-vous vendredi à 18 h.');
  const b=await read('On passe de 52 jours à 79 jours.');
  for(const sentence of [a,b]){
    assert.ok(sentence?.length,'La phrase doit être composée dans la voix de Mica');
    for(const clip of sentence){
      assert.ok(clip.buffer.duration>.2&&clip.buffer.duration<12);
      assert.ok(clip.samples.some(x=>x>0)&&clip.samples.every(Number.isFinite));
      assert.ok(clip.marks.length>4&&clip.marks.at(-1)===0);
    }
  }
  assert.notEqual(a[0].samples.length,b[0].samples.length);
  assert.deepEqual(files,loaded);
  assert.ok(files.every(name=>['rapide.json','rapide.bin','liaison.bin'].includes(name)));
  ctl.abort();
  assert.equal(await read('Une nouvelle phrase pour Julien.'),undefined);
});

test('La lecture reste disponible pendant le chargement de la grande banque et reprend après une coupure',async t=>{
  const {initialize,setVoice}=await import('../assets/vendor/speech/espeak-phonemizer/dist/espeak.mjs');
  await initialize();await setVoice('fr');
  let attempt=0,release;
  const waiting=new Promise(resolve=>{release=resolve;});
  stub(t,'fetch',async url=>{
    if(url.pathname.endsWith('liaison.bin')&&++attempt===1)throw Error('Coupure');
    if(url.pathname.endsWith('rapide.bin'))await waiting;
    return new Response(readFileSync(url));
  });
  const reader=await import('../assets/mica-rapide.js?connexion-lente');
  const pending=reader.prepareFast(true);
  await new Promise(resolve=>setTimeout(resolve,10));
  const retry=reader.prepareFast(true);
  const ctx=audioContext();
  const ctl=new AbortController();
  const early=reader.instantAudio(ctx,'Bonjour Lucie, à vendredi !',null,ctl.signal,true);
  try{
    const clips=await Promise.race([early,new Promise(resolve=>{const timer=setTimeout(()=>resolve(null),1300);timer.unref();})]);
    assert.ok(clips?.length,'La banque principale est encore en cours de chargement');
    assert.equal(attempt,2);
  }finally{
    release();
    ctl.abort();
    await Promise.all([pending,retry]);
  }
});

test('Le prénom et le bonjour tiennent en une prise, y compris sans accents',async t=>{
  const {initialize,setVoice}=await import('../assets/vendor/speech/espeak-phonemizer/dist/espeak.mjs');
  await initialize();await setVoice('fr');
  const files=[];
  stub(t,'fetch',async url=>{
    files.push(url.pathname.split('/').pop());
    return new Response(readFileSync(url));
  });
  const reader=await import('../assets/mica-rapide.js?prenoms');
  await reader.prepareFast(true);
  const loaded=[...files];
  const ctx=audioContext();
  const inputs=[];
  const decode=ctx.decodeAudioData;
  ctx.decodeAudioData=bits=>{inputs.push(bits);return decode(bits);};
  const signal=new AbortController().signal;
  const read=text=>reader.instantAudio(ctx,text,null,signal,true);
  for(const name of ['Chloé','Ayşe','Raphaël','Jean-Baptiste','Mehmet Can','Nathan','Anaïs']){
    const count=inputs.length;
    const clips=await read('Bonjour, '+name+' !');
    assert.equal(inputs.length-count,1,name+' doit être prononcé sans raccord interne');
    assert.equal(clips.length,1);
    const plain=name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const same=await read('Bonjour '+plain+' !');
    assert.equal(same[0].buffer,clips[0].buffer);
  }
  assert.equal(new Set(inputs.map(b=>Buffer.from(b).toString('base64'))).size,7);
  const count=inputs.length;
  const [recall]=await read('Tu t’appelles Raphaël.');
  assert.equal(inputs.length-count,1,'Seule la formule doit être décodée, le prénom est déjà en mémoire');
  assert.ok(recall.marks.length>5);
  const [full]=await read('Merci, Chloé, rendez-vous vendredi matin.');
  assert.ok(full.buffer.duration>recall.buffer.duration,'Le texte suivant le prénom reste audible');
  assert.deepEqual(files,loaded);
});

test('Le silence vient de la ponctuation demandée et ses deux bords sont fondus',async()=>{
  const {initialize,setVoice}=await import('../assets/vendor/speech/espeak-phonemizer/dist/espeak.mjs');
  await initialize();await setVoice('fr');
  const {makeReader,compose}=await import('../assets/mica-liaison.js');
  const {gzipSync}=await import('node:zlib');
  // Deux mots issus de fins de phrase. Le signal constant révèle toute coupure
  // ajoutée au raccord, indépendamment du timbre de la source.
  const source=[
    [0,1,[['maʁˈi.',120,[3,3,3,1,6,2],560]]],
    [1,1,[['ʒylˈi.',120,[3,3,3,1,6,2],560]]]
  ];
  const payload=gzipSync(JSON.stringify([source,[]])+'\n');
  const header=Buffer.alloc(4);
  header.writeUInt32LE(payload.length);
  const {pool}=await makeReader(new Response(Buffer.concat([header,payload])));
  const pcm=new Float32Array(24000).fill(.25);
  const read=async text=>(await compose(pool,audioContext(),text,async()=>({getChannelData:()=>pcm}),new AbortController().signal))[0].samples;
  const linked=await read('Marie Julie.');
  assert.ok(linked.subarray(600,-600).every(x=>x>.18),'Pas de silence entre deux mots liés');
  const paused=await read('Marie, Julie.');
  assert.ok(paused.subarray(600,-600).some(x=>x===0),'Virgule respectée');
  const announced=await read('Marie : Julie.');
  assert.ok(announced.length>paused.length+.03*24000,'Une annonce laisse plus de temps qu’une simple virgule');
  for(const sample of [linked,paused]){
    let maxStep=0;
    for(let i=1;i<sample.length;i++)maxStep=Math.max(maxStep,Math.abs(sample[i]-sample[i-1]));
    assert.ok(maxStep<.01,'Aucun saut brusque au bord du silence');
  }
});

// La salutation et le message qui suit doivent être lus même sans virgule.
test('Un prénom sans virgule garde la même prise et la suite de la phrase',async t=>{
  const {initialize,setVoice}=await import('../assets/vendor/speech/espeak-phonemizer/dist/espeak.mjs');
  await initialize();await setVoice('fr');
  stub(t,'fetch',async url=>new Response(readFileSync(url)));
  const reader=await import('../assets/mica-rapide.js?apostrophe');
  await reader.prepareFast(true);
  const ctx=audioContext();
  let first=true;
  ctx.decodeAudioData=async()=>{
    const sample=first ? .18 : .04;
    first=false;
    const pcm=new Float32Array(20*24000).fill(sample);
    return {getChannelData:()=>pcm};
  };
  const read=text=>reader.instantAudio(ctx,text,null,new AbortController().signal,true);
  await read('Bonjour, Chloé !');
  const [utterance]=await read('Bonjour Chloe comment allez-vous ?');
  const pcm=utterance.samples;
  assert.ok(pcm[9000]>.15,'Le premier mot vient de la prise de Chloé');
  assert.ok(pcm.length>36000&&pcm.at(-3000)<.1,'La question n’est pas omise');
});
