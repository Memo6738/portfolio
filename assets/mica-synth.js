// Synthèse locale. Le moteur, les poids et la voix sont chargés à la demande dans ce worker.
import * as ort from './vendor/speech/ort.wasm.min.mjs';
import {initialize,setVoice,getPhonemes} from './vendor/speech/espeak-phonemizer/dist/espeak.mjs';
const path=file=>new URL('./vendor/speech/'+file,import.meta.url).href;
const get=async file=>{
  const response=await fetch(path(file));
  if(!response.ok)throw Error('Ressource vocale indisponible');
  return response;
};
async function init(){
  ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||2):1;
  ort.env.wasm.proxy=false;
  ort.env.wasm.wasmPaths=path('');
  const blob=file=>get('espeak-phonemizer/dist/'+file).then(res=>res.blob());
  const [wasm,manifest,data,voice,vocab,model]=await Promise.all([
    blob('wasm/espeak-ng.wasm'),blob('data/manifest.json'),blob('data/data.data'),
    get('mica.bin').then(res=>res.arrayBuffer()),get('vocab.json').then(res=>res.json()),
    get('kokoro-q8.bin').then(res=>res.arrayBuffer())
  ]);
  await initialize({wasm,manifest,data});
  await setVoice('fr');
  const session=await ort.InferenceSession.create(new Uint8Array(model),{executionProviders:['wasm']});
  return {session,vocab,style:new Float32Array(voice)};
}
const substitutions={'Mehmet Can Aslan':'Mèhmette Djane Aslane',Mehmet:'Mèhmette',ChatGPT:'Tchat gé pé té',Gemini:'Gémini',Copilot:'Copilote',n8n:'enne huit enne',Perplexity:'Perplexiti',LinkedIn:'Linnke dine',IA:'i a',BTS:'bé té ès',SIO:'ès i o',AIS:'a i ès',IP:'i pé',PDF:'pé dé èfe','Wi-Fi':'wifi',Instagram:'Instagrame',Netz:'Nètse'};
function pronunciation(text){
  return text.replace(/[*#_]/g,'').replace(/’/g,"'").replace(/\b(Mehmet Can Aslan|Mehmet|ChatGPT|Gemini|Copilot|n8n|Perplexity|LinkedIn|IA|BTS|SIO|AIS|IP|PDF|Wi-Fi|Instagram|Netz)\b/g,m=>substitutions[m]);
}
const phones=['^$.,!?:;','pbm','fv','ouɔœøwyɥʊ','eɛijɪ','aɑæɐ','tdnlszɲʃʒ','əɜʁkɡgŋx'];
const ready=init();
ready.catch(()=>postMessage({error:true}));
let current=0;
async function talk({id,text}){
  current=id;
  const {session,vocab,style}=await ready;
  if(current!==id||!text)return;
  const parts=[];
  for(const item of getPhonemes(pronunciation(text))){
    const ipa=Array.from(item.phonemes+(item.terminator||'')).filter(c=>Object.hasOwn(vocab,c)).join('');
    for(const word of ipa.split(/\s+/)){
      if(!word)continue;
      if(!parts.length||parts.at(-1).length+word.length>158)parts.push(word.slice(0,480));
      else parts[parts.length-1]+=' '+word;
    }
    if(item.isSentenceEnd&&parts.at(-1)?.length>32)parts.push('');
  }
  const sentences=parts.filter(Boolean);
  if(!sentences.length)throw Error('Phrase vide');
  for(const [index,sounds] of sentences.entries()){
    if(id!==current)return;
    const tokens=[0,...Array.from(sounds,c=>vocab[c]),0],offset=sounds.length*256;
    const out=await session.run({
      input_ids:new ort.Tensor('int64',BigInt64Array.from(tokens,BigInt),[1,tokens.length]),
      style:new ort.Tensor('float32',style.slice(offset,offset+256),[1,256]),
      speed:new ort.Tensor('float32',Float32Array.of(sounds.endsWith('?')?1.01:1.035),[1])
    });
    if(id!==current)return;
    const audio=out.waveform.data,frames=out['/encoder/Gather_output_0'].data;
    let first=audio.findIndex(x=>Math.abs(x)>.006),end=audio.length-1;
    if(first<0)throw Error('Audio vide');
    while(end>first&&Math.abs(audio[end])<=.006)end--;
    first=Math.max(0,first-1650);end=Math.min(audio.length,end+2400);
    const samples=audio.slice(first,end),marks=[];
    let tick=-first,peak=.56;
    for(const v of samples)peak=Math.max(peak,Math.abs(v));
    for(let i=0;i<samples.length;i++)samples[i]*=.96/peak;
    const chars=Array.from('^'+sounds+'$');
    for(let i=0;i<frames.length;i++){
      const code=phones.findIndex(s=>s.includes(chars[i])),size=Number(frames[i])*600;
      if(code>=0&&tick<samples.length&&tick+size>0&&marks.at(-1)!==code)marks.push(Math.max(0,Math.round(tick/24)),code);
      tick+=size;
    }
    marks.push(samples.length/24,0);
    postMessage({id,samples,marks,question:sounds.endsWith('?'),last:index===sentences.length-1},[samples.buffer]);
  }
}
onmessage=({data})=>talk(data).catch(e=>postMessage({id:data.id,error:true,reason:e.message}));
