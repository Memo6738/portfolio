import {makeReader,compose,greeting} from './mica-liaison.js?v=intonation-1';
// Ressources fixes, identiques pour tous les visiteurs. L'index et le choix
// des extraits sont locaux. Aucun chargement par phrase ou par sujet.
const staticFile=file=>new URL('./voix/rapide.'+file+'?v=continue-1',import.meta.url);
const clean=s=>s.trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/ +([?!.,])/g,'$1');
const shortQuestions={
  goal:'Qu’est-ce que vous voulez faire en premier ?',
  branch:'Quelle partie du projet voulez-vous tester en premier ?',
  priority:'Par quoi voulez-vous commencer ?',
  source:'Comment recevez-vous ces informations aujourd’hui ?',
  capacity:'Une fois toutes les places réservées, que doit-on faire des demandes suivantes ?',
  review:'Avant l’envoi, quel contrôle voulez-vous garder ?',
  audience:'À qui s’adresse le message ?',
  format:'Pour votre publication, faut-il aussi créer un visuel ?',
  compare:'Que faut-il repérer pour décider de la suite ?',
  destination:'Où faut-il regrouper les informations extraites ?',
  level:'On avance pas à pas ou on essaie un cas plus difficile ?'
};

// Pour l’oral uniquement, éviter de répéter les quantités, le canal et le nom du
// logiciel à chaque question. Une explication ou une correction reste intégrale.
function oralQuestion(state){
  if(state.generated||state.detour||state.recommend)return;
  const f=state.facts||{};
  switch(state.slot){
    case 'time':return f.follow?'Après quel délai voulez-vous préparer la relance ?':'Quand faut-il déclencher le traitement ?';
    case 'block':return f.follow?'Dans quel cas faut-il bloquer la relance ?':
      f.item==='réservations'?'Quand faut-il bloquer la confirmation ?':'Dans quel cas faut-il bloquer l’envoi ?';
    case 'review':return /publication/.test(state.question)?'Avant la publication, quel contrôle voulez-vous garder ?':
      /relance/.test(state.question)?'Avant la relance, quel contrôle voulez-vous garder ?':
      /confirmation/.test(state.question)?'Avant la confirmation, quel contrôle voulez-vous garder ?':shortQuestions.review;
    case 'audience':return f.oral?'À qui s’adresse la présentation ?':f.social?'À qui s’adresse votre contenu ?':shortQuestions.audience;
    default:return shortQuestions[state.slot];
  }
}
export function lookup(index,text,state){
  const one=label=>label&&index.get(clean(label));
  const exact=one(text);
  if(exact)return [exact];
  const parts=text.split(/(?<=[.!?…])\s+/).map(one);
  if(parts.length>1&&parts.every(Boolean))return parts;
  if(!state||state.id!=='free'||state.generated)return null;
  let question=text;
  const clips=[];
  if(state.aside){
    if(!text.startsWith(state.aside)||!one(state.aside))return null;
    clips.push(one(state.aside));
    question=text.slice(state.aside.length).trim();
  }
  const last=one(question)||(question===state.question&&one(oralQuestion(state)));
  return last?[...clips,last]:null;
}

let loading,index,data,received=0,reader,loadingReader;
const waiting=new Set(),recent=new Map();
function notify(){
  for(const wake of waiting)wake();
}
async function load(){
  received=0;index=undefined;data=undefined;
  const get=async extension=>{
    const response=await fetch(staticFile(extension),{mode:'same-origin',credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('Voix rapide indisponible');
    return response;
  };
  const [book,response]=await Promise.all([get('json').then(r=>r.json()),get('bin')]);
  const entries=Object.entries(book);
  const size=Math.max(...entries.map(([,v])=>v[0]+v[1]));
  if(!Number.isSafeInteger(size)||size<=0||size>12000000)throw Error('Index invalide');
  data=new Uint8Array(size);
  // Le radar emploie parfois une question abrégée à l’oral.
  index=new Map(entries.map(([label,entry])=>[clean(label),[...entry,label]]));
  notify();
  if(response.body?.getReader){
    const reader=response.body.getReader();
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      data.set(value,received);received+=value.length;
      notify();
    }
  }else{
    const bits=new Uint8Array(await response.arrayBuffer());
    data.set(bits);received=bits.length;
  }
  if(received!==size)throw Error('Audio incomplet');
  notify();
}
export function prepareFast(extend=false){
  if(extend&&!loadingReader&&globalThis.DecompressionStream&&globalThis.WebAssembly){
    // Le premier fichier contient aussi des sons utilisables indépendamment.
    reader=undefined;
    loadingReader=fetch(new URL('./voix/liaison.bin?v=liaison-1',import.meta.url),
      {mode:'same-origin',credentials:'omit',referrerPolicy:'no-referrer',priority:'high'})
      .then(res=>{if(!res.ok)throw Error('Ressource vocale absente');return makeReader(res);})
      .then(r=>{reader=r;notify();})
      .catch(()=>{loadingReader=null;reader=null;notify();});
  }
  loading??=load().catch(()=>{loading=null;index=null;notify();});
  return Promise.all([loading,loadingReader]);
}
function waitFor(ready,signal,timeout){
  if(ready()||signal.aborted)return;
  // Sur une connexion lente, la lecture peut être arrêtée dès le premier geste.
  return new Promise(resolve=>{
    const end=()=>{
      clearTimeout(timer);waiting.delete(check);
      signal.removeEventListener('abort',end);
      resolve();
    };
    const check=()=>{if(ready())end();};
    const timer=setTimeout(end,timeout);
    waiting.add(check);
    signal.addEventListener('abort',end,{once:true});
  });
}
const decoding=new Map();
async function decode(ctx,start,len){
  const key=ctx.sampleRate+':'+start;
  if(recent.has(key))return recent.get(key);
  if(decoding.has(key))return decoding.get(key);
  const bytes=start<0?reader.extra:data;
  const offset=start<0?-start-1:start;
  const raw=bytes.buffer.slice(bytes.byteOffset+offset,bytes.byteOffset+offset+len);
  const task=ctx.decodeAudioData(raw);
  decoding.set(key,task);
  try{
    const buffer=await task;
    // Uniquement des sons publics dans ce cache. Aucune phrase du visiteur.
    if(recent.size>=10)recent.delete(recent.keys().next().value);
    recent.set(key,buffer);
    return buffer;
  }finally{decoding.delete(key);}
}
function availableClips(text,state){
  const clips=index&&lookup(index,text,state);
  return clips&&clips.every(([start,len])=>start+len<=received)?clips:null;
}
async function recorded(ctx,parts,text){
  return Promise.all(parts.map(async([start,len,marks,label])=>{
    const buffer=await decode(ctx,start,len);
    const phrase=typeof label==='string'?label:text;
    return {buffer,marks,samples:buffer.getChannelData(0),index:0,phrase,question:phrase.endsWith('?')};
  }));
}
export async function instantAudio(ctx,text,state,signal,extend=false){
  let parts;
  const available=()=>{
    const hello=extend&&greeting(reader,text);
    parts=hello?[hello]:availableClips(text,state);
    if(parts||extend&&reader)return true;
    const pending=loading&&(!index||received<data.length&&lookup(index,text,state));
    return !pending&&!(extend&&loadingReader&&!reader);
  };
  await waitFor(available,signal,extend?30000:320);
  if(signal.aborted||!available())return;
  if(parts)return recorded(ctx,parts,text);
  if(!extend||!reader)return;
  // Une précision ou un prénom ne doit pas obliger à recomposer une question déjà prête.
  const chunks=[];
  const pieces=state?.aside&&text.startsWith(state.aside+' ')?
    [state.aside,text.slice(state.aside.length).trim()]:text.split(/(?<=[.!?…])\s+/);
  const pool=received===data?.length?reader.pool:reader.starter;
  for(const piece of pieces){
    if(signal.aborted)return;
    const hello=greeting(reader,piece);
    const known=hello?[hello]:availableClips(piece,piece===state?.question?{...state,aside:''}:null);
    const line=known?await recorded(ctx,known,piece):
      await compose(pool,ctx,piece,(offset,len)=>decode(ctx,offset,len),signal,reader.greetings);
    if(!line||signal.aborted)return;
    chunks.push(...line);
  }
  return chunks;
}
