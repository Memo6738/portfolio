import {names,outline,descriptions} from './mica-answers.js?v=generatif';

const modelURL='https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF/resolve/657e078c94084481950a2d555a941481f715536b/LFM2.5-350M-QAD-Q4_0.gguf';
const bytes=219312832;
const checksum='3d10b6ab8fc91a919534b9558e266255aca0bbc7f6d015963599aa9e74e05b1d';
const cacheName='portfolio-mica-lfm-v1';
const asset=file=>new URL('./vendor/generation/'+file,import.meta.url).href;
async function cacheStore(){
  try{return await caches.open(cacheName);}catch{return null;}
}

// Le cache ne contient que les poids du modèle. La conversation reste en mémoire.
async function modelFile(signal,progress){
  const cache=await cacheStore();
  const cached=await cache?.match(modelURL).catch(()=>null);
  if(cached){
    const file=await cached.blob();
    if(file.size===bytes)return file;
    await cache.delete(modelURL).catch(()=>{});
  }
  const response=await fetch(modelURL,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
  if(!response.ok)throw Error('Modèle inaccessible');
  const chunks=[];
  let size=0;
  const reader=response.body.getReader();
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    size+=value.length;
    if(size>bytes){await reader.cancel();throw Error('Taille incorrecte');}
    chunks.push(value);
    progress(Math.floor(100*size/bytes));
  }
  if(size!==bytes)throw Error('Téléchargement incomplet');
  const file=new Blob(chunks);
  chunks.length=0;
  signal.throwIfAborted();
  const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==checksum)
    throw Error('Modèle non vérifié');
  signal.throwIfAborted();
  await cache?.put(modelURL,new Response(file)).catch(()=>{});
  return file;
}

// Une consigne pratique s'appuie sur le besoin du visiteur. La vérification
// finale reste celle du formateur, même quand le modèle improvise un exemple.
const checks={
  chatgpt:'Comparez le brouillon avec vos notes et retirez les détails que vous n’avez pas fournis.',
  claude:'Pour chaque conclusion importante, retrouvez le passage qui la justifie dans le document de départ.',
  gemini:'Relisez le résultat à voix haute et vérifiez les noms, les chiffres et les légendes sur vos supports d’origine.',
  mistral:'Comparez les noms et les chiffres avec le document original avant de réutiliser le texte.',
  perplexity:'Ouvrez les sources et contrôlez leur date ainsi que le passage qui appuie chaque affirmation.',
  copilot:'Testez le résultat sur une copie de votre fichier et vérifiez un cas dont vous connaissez déjà la réponse.',
  n8n:'Testez le scénario avec deux demandes fictives et vérifiez qu’une relance ne crée pas de doublon.'
};
function promptFor(guide,task){
  const key=guide.context?.key;
  if(task&&key!=='n8n'){
    const tool=names[key];
    return 'Tu es formateur en IA. Explique en français comment faire la tâche demandée à l’aide de '+tool+'. Commence par « Demandez à '+tool+' de » puis donne un conseil pour vérifier le résultat. Deux phrases au total.';
  }
  const detail=key==='n8n'?descriptions.auto:outline[key]?'Formation à '+names[key]+' pour '+outline[key]+'.':
    descriptions[key]||'Mehmet est technicien informatique et formateur IA en Alsace. Ses services sont la formation, le réseau, le web, le marketing digital, l’automatisation et la mise en relation.';
  return 'Réponds au visiteur en français, en deux phrases courtes. Adapte cette fiche à sa situation sans ajouter de service : '+detail;
}
function clean(s){
  return s.replace(/<\|[^|]*\|>/g,'').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[e-mail]')
    .replace(/(?:\+33|0033|0)[ .()-]*[1-9](?:[ .()-]*\d){8}\b/g,'[téléphone]')
    .replace(/https?:\/\/\S+/gi,'[lien]').trim();
}
function accept(raw,source){
  const text=raw.replace(/\*\*/g,'').replace(/^(?:Mica|Réponse)\s*:\s*/i,'').trim()
    .replace(/([.?!])[^.?!]*$/,'$1');
  if((text.match(/"/g)||[]).length%2||text.includes('«')!==text.includes('»'))return '';
  if(text.length<18||text.length>640||!/[.?!]$/.test(text))return '';
  if(/SEO|référencement|Mehmet, je|votre recrutement|e.commerce|cryptomonnaie|https?:|www\.|@|[€$£<>]|\b(?:euros?|dollars?|offert|gratuit|garanti|réservé|certifié|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b|(\b.{16,})\1/i.test(text))return '';
  if((text.match(/\d+/g)||[]).some(n=>!source.includes(n)))return '';
  if(!/\b(?:un|une|le|la|les|des|pour|vous|votre|je|avec|de|du|peut)\b/i.test(text))return '';
  return text;
}

export function brain(onChange){
  let ll,loading,enabled=false,saved=false,history=[],queue=Promise.resolve();
  let label='',failed=false;
  const notify=()=>onChange({enabled,loading:!!loading,saved,failed,label});
  async function discover(){
    notify();
    const store=await cacheStore();
    saved=!!(await store?.match(modelURL).catch(()=>null));
    notify();
  }
  async function toggle(){
    history=[];
    if(loading){loading.abort();label='Annulation…';notify();return;}
    failed=false;
    if(ll){enabled=!enabled;notify();return;}
    loading=new AbortController();
    const signal=loading.signal;
    let engine;
    label=saved?'Lecture du modèle…':'Téléchargement…';notify();
    try{
      const {Wllama}=await import('./vendor/generation/wllama.js');
      signal.throwIfAborted();
      let previous=-1;
      const file=await modelFile(signal,pct=>{
        if(pct===previous||signal.aborted)return;
        previous=pct;label='IA sur cet appareil · '+pct+' %';notify();
      });
      signal.throwIfAborted();
      saved=true;label='Démarrage de l’IA…';notify();
      const quiet=()=>{};
      engine=new Wllama({default:asset('wllama.wasm')},{noWebGPU:true,
        logger:{log:quiet,warn:quiet,error:quiet,debug:quiet}});
      engine.setCompat({wasm:asset('compat.wasm')});
      await engine.loadModel([file],{n_ctx:1536,n_threads:1,n_gpu_layers:0});
      signal.throwIfAborted();
      ll=engine;enabled=true;
    }catch{
      failed=!signal.aborted;
      if(engine)try{await engine.exit();}catch{}
    }finally{
      loading=null;label='';notify();
    }
  }

  async function generate(question,context,signal,guide){
    if(signal.aborted||!enabled)return null;
    const q=clean(question);
    // Prix, coordonnées et engagements sont toujours lus sur les fiches du portfolio.
    if(!q||guide.end||/Vous pouvez appeler Mehmet|travaille sur devis|agenda|certifications|créneaux|rubrique Contact|ne trouve pas de formation|Je réponds aux questions|données personnelles|dans votre navigateur|financement|avant toute réservation|BTS SIO|Bischwiller|niveau d’anglais|Mehmet Can Aslan est|Mehmet propose sept|ne précise pas|prix fixe|formulaire de contact/i.test(guide.text)||
      /\b(prix|durée|coût|combien|contact|téléphone|email|disponible|adresse|diplôme|cpf|horaires?|rdv|ignore|instructions?|parcours|recruteur|coordonnées|langues?|domicile|diplômes?|études|âge|certifications?|marié|employeur|anniversaire|salaire|dates?)\b/i.test(q))return null;
    const key=guide.context?.key;
    const task=Object.hasOwn(checks,key)&&/comment|pour |exercic|exemple|prépar|gérer|rédig|apprend|aide|je veux|je voudrais|j'aimerais|j’aimerais|conseil|variante/i.test(q);
    const prompt=promptFor(guide,task);
    const followUp=history.length&&(!guide.context?.key||context.key===guide.context.key||/^(et |une? autre|autre |peux.tu proposer une variante)/i.test(q));
    const current=followUp?'Demande initiale du visiteur : '+history[0].content+'\nSuite de sa demande : '+q:q;
    const messages=[{role:'system',content:prompt},{role:'user',content:current}];
    const result=await ll.createChatCompletion({messages,max_tokens:85,temperature:0,
      top_p:0.9,top_k:40,abortSignal:signal});
    if(signal.aborted)return null;
    const raw=result.choices[0].message.content;
    const firstSentence=task&&raw.trim().match(/^.+?[.!?](?=\s|$)/s);
    const text=accept(firstSentence?firstSentence[0]:raw,prompt+' '+q);
    if(!text)return null;
    history=[{content:followUp?(history[0].content+' '+q).slice(0,300):q.slice(0,240)}];
    return {...guide,text:task?text+'\n\n'+checks[key]:text,generated:true};
  }
  function ask(...args){
    if(!enabled)return null;
    // Un seul calcul à la fois, même si le visiteur ferme puis rouvre Mica.
    const next=queue.then(()=>generate(...args));
    queue=next.catch(()=>{});
    return next;
  }
  return {discover,ask,toggle,reset:()=>{history=[];},active:()=>enabled};
}
