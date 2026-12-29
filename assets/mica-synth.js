import {speechPlan} from './mica-parole.js?v=souffle-1';
import {cachedFile,packMode} from './mica-pack.js?v=continue-1';
import {expandModel,expandReader} from './mica-compact.js?v=continue-1';
import './vendor/speech/ort-wasm-simd-threaded.mjs';
// Synthèse locale. Le moteur, les poids et la voix sont chargés à la demande dans ce worker.
import * as ort from './vendor/speech/ort.wasm.min.mjs';
import {initialize,setVoice,getPhonemes} from './vendor/speech/espeak-phonemizer/dist/espeak.mjs';
const path=file=>new URL('./vendor/speech/'+file,import.meta.url).href;
async function init(){
  const mode=await packMode();
  if(!mode)throw Error('Voix absente de ce navigateur');
  const compact=mode==='compact',load=name=>cachedFile('compact/'+name);
  const files=compact?await expandReader(load):cachedFile;
  const get=async file=>files(file);

  ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||2):1;
  ort.env.wasm.proxy=false;
  ort.env.wasm.wasmPaths=path('');
  const blob=file=>get('espeak-phonemizer/dist/'+file).then(res=>res.blob());
  const [wasm,manifest,data,voice,vocab,model]=await Promise.all([
    blob('wasm/espeak-ng.wasm'),blob('data/manifest.json'),blob('data/data.data'),
    get('mica.bin').then(res=>res.arrayBuffer()),get('vocab.json').then(res=>res.json()),
    compact?expandModel(load):get('kokoro-q8.bin').then(res=>res.arrayBuffer()).then(buf=>new Uint8Array(buf))
  ]);
  ort.env.wasm.wasmBinary=await (await get('ort-wasm-simd-threaded.wasm')).arrayBuffer();
  await initialize({wasm,manifest,data});
  await setVoice('fr');
  const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
  return {session,vocab,style:new Float32Array(voice)};
}
const phones=['^$.,!?:;','pbm','fv','ouɔœøwyɥʊ','eɛijɪ','aɑæɐ','tdnlszɲʃʒ','əɜʁkɡgŋx'];
let ready;
let current=0;
async function talk({id,text,speed}){
  current=id;
  const {session,vocab,style}=await (ready??=init());
  if(current!==id||!text)return;
  const sentences=[];
  for(const plan of speechPlan(text,speed)){
    const ipa=getPhonemes(plan.text).map(part=>part.phonemes+(part.terminator||'')).join(' ');
    const sounds=Array.from(ipa).filter(c=>Object.hasOwn(vocab,c)).join('').trim();
    if(!sounds)continue;
    let chunk='';
    for(const word of sounds.split(/\s+/)){
      if(chunk.length+word.length>200&&chunk){
        sentences.push({...plan,sounds:chunk,question:false,pause:25});
        chunk='';
      }
      chunk=(chunk+' '+word.slice(0,480)).trim();
    }
    if(chunk)sentences.push({...plan,sounds:chunk});
  }
  if(!sentences.length)throw Error('Phrase vide');
  for(const [index,{sounds,rate,pause,question,text:phrase}] of sentences.entries()){
    if(id!==current)return;
    const tokens=[0,...Array.from(sounds,c=>vocab[c]),0],offset=sounds.length*256;
    const out=await session.run({
      input_ids:new ort.Tensor('int64',BigInt64Array.from(tokens,BigInt),[1,tokens.length]),
      style:new ort.Tensor('float32',style.slice(offset,offset+256),[1,256]),
      speed:new ort.Tensor('float32',Float32Array.of(rate*1.012),[1])
    });
    if(id!==current)return;
    const audio=out.waveform.data,frames=out['/encoder/Gather_output_0'].data;
    let first=audio.findIndex(x=>Math.abs(x)>.006),end=audio.length-1;
    if(first<0)throw Error('Audio vide');
    while(end>first&&Math.abs(audio[end])<=.006)end--;
    first=Math.max(0,first-1650);end=Math.min(audio.length,end+1750);
    const samples=audio.slice(first,end),marks=[];
    let tick=-first,peak=.56;
    for(const v of samples)peak=Math.max(peak,Math.abs(v));
    // Fondus courts pour couper dans le silence sans clic au raccord.
    for(let i=0;i<samples.length;i++)samples[i]*=.94/peak*Math.min(1,i/144,(samples.length-i-1)/192);
    const chars=Array.from('^'+sounds+'$');
    for(let i=0;i<frames.length;i++){
      const code=phones.findIndex(s=>s.includes(chars[i])),size=Number(frames[i])*600;
      if(code>=0&&tick<samples.length&&tick+size>0&&marks.at(-1)!==code)marks.push(Math.max(0,Math.round(tick/24)),code);
      tick+=size;
    }
    marks.push(samples.length/24,0);
    postMessage({id,samples,marks,question,pause,phrase,last:index===sentences.length-1},[samples.buffer]);
  }
}
onmessage=({data})=>{
  if(data.warm){
    if(!ready){
      ready=init();
      ready.catch(()=>{ready=null;});
    }
    return;
  }
  talk(data).catch(e=>postMessage({id:data.id,error:true,reason:e.message}));
};
