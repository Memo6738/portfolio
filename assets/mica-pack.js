// Seuls les fichiers statiques de la voix sont mis en cache à la demande.
const legacy='portfolio-mica-kokoro-fr-v1';
const cacheName='portfolio-mica-kokoro-fr-v2';
const base=new URL('./vendor/speech/',import.meta.url);
export const fileURL=file=>new URL(file,base).href;
const original={
  'mica.bin':522240,
  'vocab.json':1424,
  'espeak-phonemizer/dist/wasm/espeak-ng.wasm':305592,
  'espeak-phonemizer/dist/data/manifest.json':9015,
  'espeak-phonemizer/dist/data/data.data':5634073,
  'ort-wasm-simd-threaded.wasm':11210254,
  'kokoro-q8.bin':92361157
};
const sizes={
  'compact/moteur.bin':4007957,
  'compact/structure.bin':12223429,
  'compact/poids.bin':47705179
};
const bytes=Object.values(sizes).reduce((a,b)=>a+b,0);
export const packSize=Math.round(bytes/1000000);
export const forgetPack=()=>Promise.all([caches.delete(cacheName),caches.delete(legacy)]);
async function complete(name,files){
  if(!await caches.has(name))return false;
  const stored=await (await caches.open(name)).keys();
  return Object.keys(files).every(file=>stored.some(req=>req.url===fileURL(file)));
}
// Respecter les installations précédentes sans rien télécharger de nouveau.
export async function packMode(){
  try{
    if(await complete(cacheName,sizes))return 'compact';
    if(await complete(legacy,original))return 'original';
  }catch{}
  return '';
}
export async function hasPack(){return !!(await packMode());}
export async function cachedFile(file){
  const name=Object.hasOwn(sizes,file)?cacheName:Object.hasOwn(original,file)?legacy:null;
  if(!name)throw Error('Fichier vocal inconnu');
  const response=await (await caches.open(name)).match(fileURL(file));
  if(!response)throw Error('Voix effacée du navigateur');
  return response;
}
export async function installPack(signal,report){
  if(!signal.aborted&&await hasPack())return;
  const cache=await caches.open(cacheName);
  let loaded=0;
  try{
    for(const [file,size] of Object.entries(sizes)){
      signal.throwIfAborted();
      const url=fileURL(file);
      if(!await cache.match(url)){
        const res=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',mode:'same-origin'});
        if(!res.ok||!res.body)throw Error('Fichier indisponible');
        let seen=0;
        const stream=res.body.pipeThrough(new TransformStream({
          transform(chunk,ctrl){
            seen+=chunk.byteLength;
            if(seen>size)throw Error('Fichier inattendu');
            report(Math.floor(100*(loaded+seen)/bytes));
            ctrl.enqueue(chunk);
          },
          flush(){if(seen!==size)throw Error('Fichier incomplet');}
        }));
        const type=file.endsWith('.wasm')?'application/wasm':file.endsWith('.json')?'application/json':'application/octet-stream';
        await cache.put(url,new Response(stream,{headers:{'Content-Type':type}}));
      }
      loaded+=size;
    }
    signal.throwIfAborted();
  }catch(error){
    await caches.delete(cacheName).catch(()=>{});
    throw error;
  }
}
