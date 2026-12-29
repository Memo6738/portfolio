// Compatibilité avec les installations précédentes. Pas d’URL de téléchargement.
const bytes=219312832;
const checksum='3d10b6ab8fc91a919534b9558e266255aca0bbc7f6d015963599aa9e74e05b1d';
const cacheName='portfolio-mica-lfm-v1';
const asset=file=>new URL('./vendor/generation/'+file,import.meta.url).href;

export async function savedModel(){
  try{
    if(!('caches' in globalThis)||!await caches.has(cacheName))return null;
    const cache=await caches.open(cacheName);
    const key=(await cache.keys()).find(r=>new URL(r.url).pathname.endsWith('/LFM2.5-350M-QAD-Q4_0.gguf'));
    return key?{cache,key}:null;
  }catch{return null;}
}
async function load({cache,key}){
  const found=await cache.match(key);
  if(!found)throw Error('Copie absente');
  const file=await found.blob();
  if(file.size!==bytes)throw Error('Copie incomplète');
  const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==checksum)
    throw Error('Copie non vérifiée');
  const {Wllama}=await import('./vendor/generation/wllama.js');
  const quiet=()=>{};
  const engine=new Wllama({default:asset('wllama.wasm')},{noWebGPU:true,
    logger:{log:quiet,warn:quiet,error:quiet,debug:quiet}});
  try{
    engine.setCompat({wasm:asset('compat.wasm')});
    await engine.loadModel([file],{n_ctx:1536,n_threads:1,n_gpu_layers:0});
    return engine;
  }catch(error){try{await engine.exit();}catch{}throw error;}
}

function promptFor(guide,task,{names,outline,descriptions}){
  const key=guide.context?.key;
  if(task&&key!=='n8n'){
    const tool=names[key];
    return 'Tu es formateur en IA. Explique en français comment faire la tâche demandée à l’aide de '+tool+'. Commence par « Demandez à '+tool+' de » puis donne un conseil pour vérifier le résultat. Deux phrases au total.';
  }
  const detail=key==='n8n'?descriptions.auto:outline[key]?'Formation à '+names[key]+' pour '+outline[key]+'.':
    descriptions[key]||'Mehmet est technicien informatique et formateur IA en Alsace. Ses services sont la formation, le réseau, le web, le marketing digital, l’automatisation et la mise en relation.';
  return 'Réponds au visiteur en français, en deux phrases courtes. Adapte cette fiche à sa situation sans ajouter de service : '+detail;
}

let shared;
export function reader(copy){
  if(shared?.url===copy.key.url)return shared.engine;
  const engine=makeReader(copy);
  shared={url:copy.key.url,engine};
  return engine;
}

function makeReader(copy){
  let loaded,queue=Promise.resolve();
  return function compose(current,guide,task,facts,signal,system=''){
    const next=queue.then(async()=>{
      signal.throwIfAborted();
      loaded??=load(copy);
      const engine=await loaded;
      signal.throwIfAborted();
      const messages=[{role:'system',content:system||promptFor(guide,task,facts)},{role:'user',content:current}];
      const result=await engine.createChatCompletion({messages,max_tokens:system?155:85,temperature:0,top_p:0.9,top_k:40,abortSignal:signal});
      const raw=result.choices[0].message.content;
      return (task&&raw.trim().match(/^.+?[.!?](?=\s|$)/s)?.[0])||raw;
    });
    queue=next.catch(()=>{});
    return next;
  };
}
