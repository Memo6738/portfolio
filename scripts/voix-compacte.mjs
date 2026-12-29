// Exécuter depuis la racine du portfolio, avec Node 22+. Sources locales uniquement.
// Les tenseurs int8/uint8 sont codés séparément par rANS, sans requantification.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const base='assets/vendor/speech/',out=base+'compact/';
mkdirSync(out,{recursive:true});
const read=f=>readFileSync(base+f);
function write(name,bytes){
  writeFileSync(out+name,bytes);
  console.log(name,bytes.length);
}
const graph=read('kokoro-q8.bin');
const chunks=[];
function fields(start,end,callback){
  let p=start;
  function integer(){
    let n=0,factor=1;
    while(p<end){
      const b=graph[p++];
      n+=factor*(b&127);
      if(b<128)return n;
      factor*=128;
    }
    throw Error('Entier incomplet');
  }
  while(p<end){
    const tag=integer(),id=tag>>>3;
    switch(tag&7){
      case 0:callback(id,integer(),0);break;
      case 1:p+=8;break;
      case 2:{
        const n=integer();
        callback(id,p,n);
        p+=n;
        break;
      }
      case 5:p+=4;break;
      default:throw Error('Champ ONNX inconnu');
    }
    if(p>end)throw Error('Limite dépassée');
  }
}
fields(0,graph.length,(tag,begin,len)=>{
  if(tag!==7)return; // ModelProto.graph
  fields(begin,begin+len,(id,start,size)=>{
    if(id!==5)return; // GraphProto.initializer
    let type,offset,length;
    fields(start,start+size,(key,val,n)=>{
      if(key===2)type=val;
      if(key===9){offset=val;length=n;}
    });
    if((type===2||type===3)&&length>=4096)chunks.push({offset,length});
  });
});
if(!chunks.length)throw Error('Tenseurs introuvables');
const scale=4096,lo=1<<23;
function encode({offset,length}){
  const source=graph.subarray(offset,offset+length);
  const freq=new Uint32Array(256),cdf=new Uint32Array(256);
  for(const x of source)freq[x]++;
  // Répartir les 4096 valeurs et conserver au moins une valeur par symbole.
  const used=freq.filter(Boolean).length;
  let total=0,sum=0;
  for(let i=0;i<256;i++){
    cdf[i]=sum;
    if(!freq[i])continue;
    const before=Math.floor(total*(scale-used)/length);
    total+=freq[i];
    freq[i]=1+Math.floor(total*(scale-used)/length)-before;
    sum+=freq[i];
  }
  const dest=Buffer.alloc(length*2+1024);
  let p=dest.length,state=lo;
  for(let i=length-1;i>=0;i--){
    const x=source[i],f=freq[x];
    while(state>=524288*f){dest[--p]=state&255;state>>>=8;}
    state=(Math.floor(state/f)*scale)+(state%f)+cdf[x];
  }
  const header=Buffer.alloc(12+512);
  header.writeUInt32LE(offset);header.writeUInt32LE(length,4);header.writeUInt32LE(state,8);
  for(let i=0;i<256;i++)header.writeUInt16LE(freq[i],12+i*2);
  source.fill(0);
  return Buffer.concat([header,dest.subarray(p)]);
}
const prefix=Buffer.from('MCA1....');
prefix.writeUInt32LE(chunks.length,4);
write('poids.bin',Buffer.concat([prefix,...chunks.map(encode)]));
write('structure.bin',gzipSync(graph,{level:6}));
// Paquet du lecteur avec uniquement les ressources linguistiques utiles en français.
const root='espeak-phonemizer/dist/';
const files={};
for(const name of ['ort-wasm-simd-threaded.wasm','mica.bin','vocab.json',root+'wasm/espeak-ng.wasm'])files[name]=read(name);
const es=JSON.parse(read(root+'data/manifest.json')),all=read(root+'data/data.data');
const parts=[];
let size=0;
for(const [file,row] of Object.entries(es.data.files)){
  if((file.endsWith('_dict')&&!['fr_dict','en_dict'].includes(file))||
     (file.startsWith('lang/')&&!['lang/roa/fr','lang/gmw/en-US','lang/gmw/en-GB-x-rp'].includes(file))){
    delete es.data.files[file];continue;
  }
  parts.push(all.subarray(row.offset,row.offset+row.length));
  row.offset=size;size+=row.length;
}
es.voices=['fr'];
delete es.ru;
files[root+'data/manifest.json']=Buffer.from(JSON.stringify(es));
files[root+'data/data.data']=Buffer.concat(parts);
const layout=Object.entries(files).map(([name,bytes])=>[name,bytes.length]);
const header=Buffer.from(JSON.stringify(layout)+'\n');
write('moteur.bin',gzipSync(Buffer.concat([header,...Object.values(files)]),{level:9}));
