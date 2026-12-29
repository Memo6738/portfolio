// Version compacte du modèle HD existant. Les octets du modèle décompressé
// sont identiques à ceux de kokoro-q8.bin. Générateur dans scripts/voix-compacte.mjs.
const modelSize=92361157;
function restore(graph,bytes){
  const view=new DataView(bytes);
  const input=new Uint8Array(bytes);
  if(view.getUint32(0)!==0x4d434131)throw Error('En-tête audio inconnu');
  const chunks=view.getUint32(4,true);
  const table=new Uint8Array(4096);
  const freq=new Uint16Array(256),cdf=new Uint16Array(256);
  let p=8,previous=0;
  for(let block=0;block<chunks;block++){
    const start=view.getUint32(p,true),end=start+view.getUint32(p+4,true);
    let state=view.getUint32(p+8,true);
    p+=12;
    if(start<previous||end>graph.length)throw Error('Position hors du modèle');
    previous=end;
    let sum=0;
    for(let i=0;i<256;i++){
      const n=view.getUint16(p,true);
      p+=2;freq[i]=n;cdf[i]=sum;
      table.fill(i,sum,sum+n);
      sum+=n;
    }
    if(sum!==4096)throw Error('Table de décodage invalide');
    for(let i=start;i<end;i++){
      const r=state&4095,x=table[r];
      graph[i]=x;
      state=freq[x]*(state>>>12)+r-cdf[x];
      if(state<8388608){
        state=state*256+input[p++];
        if(state<8388608)state=state*256+input[p++];
      }
    }
    if(state!==8388608)throw Error('Bloc incomplet');
  }
  if(p!==bytes.byteLength)throw Error('Fichier de voix incomplet');
  return graph;
}
const inflate=res=>res.body.pipeThrough(new DecompressionStream('gzip'));
export async function expandModel(load){
  // Écrire dans le tampon final pour ne pas doubler le pic de mémoire sur mobile.
  const graph=new Uint8Array(modelSize);
  const reader=inflate(await load('structure.bin')).getReader();
  let n=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    graph.set(value,n);n+=value.length;
  }
  if(n!==modelSize)throw Error('Structure incomplète');
  return restore(graph,await (await load('poids.bin')).arrayBuffer());
}
export async function expandReader(load){
  const data=new Uint8Array(await new Response(inflate(await load('moteur.bin'))).arrayBuffer());
  let offset=data.indexOf(10)+1;
  const header=JSON.parse(new TextDecoder().decode(data.subarray(0,offset)));
  const files=new Map();
  for(const [name,size] of header){
    files.set(name,data.subarray(offset,offset+size));
    offset+=size;
  }
  if(offset!==data.length)throw Error('Lecteur incomplet');
  return file=>{
    if(!files.has(file))throw Error('Ressource vocale absente');
    const mime=file.endsWith('.wasm')?'application/wasm':'application/octet-stream';
    return new Response(files.get(file),{headers:{'Content-Type':mime}});
  };
}
