// Seuls les fichiers statiques de la voix sont mis en cache à la demande.
const cacheName='portfolio-mica-kokoro-fr-v1';
const base=new URL('./vendor/speech/',import.meta.url);
export const fileURL=file=>new URL(file,base).href;
const sizes={
  'mica.bin':522240,
  'vocab.json':1424,
  'espeak-phonemizer/dist/wasm/espeak-ng.wasm':305592,
  'espeak-phonemizer/dist/data/manifest.json':9015,
  'espeak-phonemizer/dist/data/data.data':5634073,
  'ort-wasm-simd-threaded.wasm':11210254,
  'kokoro-q8.bin':92361157
};
const bytes=Object.values(sizes).reduce((a,b)=>a+b,0);
export const packSize=Math.round(bytes/1000000);
export const forgetPack=()=>caches.delete(cacheName);
export async function hasPack(){
  try{
    if(!await caches.has(cacheName))return false;
    const stored=await (await caches.open(cacheName)).keys();
    return Object.keys(sizes).every(file=>stored.some(req=>req.url===fileURL(file)));
  }catch{return false;}
}
export async function cachedFile(file){
  if(!Object.hasOwn(sizes,file))throw Error('Fichier vocal inconnu');
  const response=await (await caches.open(cacheName)).match(fileURL(file));
  if(!response)throw Error('Voix effacée du navigateur');
  return response;
}
export async function installPack(signal,report){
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
    await forgetPack().catch(()=>{});
    throw error;
  }
}
