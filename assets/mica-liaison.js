// Lecture par sélection d'unités. Le texte n'est utilisé que pour sélectionner
// des portions des enregistrements français déjà disponibles sur la page.
import {speechPlan} from './mica-parole.js?v=timbre-1';
import {initialize,setVoice,getPhonemes} from './vendor/speech/espeak-phonemizer/dist/espeak.mjs';

const aliases={'ɑ':'a','ɡ':'g','ɹ':'ʁ','r':'ʁ','ɪ':'i','ɒ':'ɔ','ɜ':'ɛ','ʊ':'u','ɥ':'y','ŋ':'n','ɲ':'n','ʲ':'j','h':'ʁ','θ':'s','ð':'z','æ':'a','ø':'œ'};
const nasal={a:'A',ɔ:'O',ɛ:'E',œ:'E'};
const vowels='aeiouyAOEɔɛəœ';
const shapes=['','pbm','fv','ouɔœOwy','eɛijE','aA','tdnlszʃʒ','əʁkg'];
const shape=c=>Math.max(0,shapes.findIndex(x=>x.includes(c)));
const isVowel=c=>vowels.includes(c);
function sounds(ipa,start=0,ticks){
  let word=true,nextStress=null,t=start;
  const result=[];
  for(let i=0;i<ipa.length;i++){
    const c=aliases[ipa[i]]||ipa[i],at=t;
    t+=ticks?ticks[i]*25:50;
    if(c==='ˈ'||c==='ˌ'){nextStress=at;continue;}
    const last=result.at(-1);
    if(c==='̃'||c==='ː'){
      if(last){last.end=t;if(c==='̃')last.c=nasal[last.c]||last.c;}
    }else if(shape(c)){
      result.push({c,word,start:nextStress??at,end:t});
      nextStress=null;word=false;
    }else{
      if(/\s|[,.;:!?]/.test(c))word=true;
      if(last&&/[,.;:!?]/.test(c))last.pause=true;
    }
  }
  return result;
}

function corpus(tracks){
  const pool=new Map();
  for(const [offset,len,parts] of tracks){
    for(const [ipa,begin,ticks,end] of parts){
      const phones=sounds(ipa,begin,ticks);
      const positions=phones.map((x,i)=>{
        if(!i)return Math.max(0,begin-105);
        const prev=phones[i-1];
        const gap=x.start-prev.end;
        return Math.min(end-1,(x.start+prev.end)/2-41-(gap>85?10:0));
      });
      positions.push(end);
      const src={offset,len,phones,positions,question:ipa.endsWith('?')};
      for(let j=0;j<phones.length;j++){
        const key=phones[j].c;
        if(!pool.has(key))pool.set(key,[]);
        pool.get(key).push({src,j});
      }
    }
  }
  return pool;
}

// Rechercher globalement les séquences les plus longues, en privilégiant les
// mots entiers, les mêmes sons voisins et la même fin de phrase.
function choose(pool,target,question){
  const size=target.length;
  const costs=new Float64Array(size+1).fill(Infinity),chain=[];
  costs[size]=0;
  for(let i=size-1;i>=0;i--){
    const candidates=pool.get(target[i].c);
    if(!candidates)return;
    for(const {src,j} of candidates){
      const p=src.phones;
      let cost=7+(p[j].word!==target[i].word?4:0);
      if(!target[i].word)cost+=2;
      if(!i&&j&&!p[j-1].pause)cost+=1.8;
      if(i&&j&&p[j-1].c===target[i-1].c)cost-=1.5;
      for(let k=1;i+k<=size&&j+k<=p.length;k++){
        const a=p[j+k-1],b=target[i+k-1];
        if(a.c!==b.c)break;
        if(k>1){
          if(p[j+k-2].pause&&!target[i+k-2].pause)break;
          if(a.word!==b.word)cost+=.7;
        }
        const next=p[j+k],want=target[i+k];
        let value=cost+costs[i+k];
        if(k===1)value+=4;
        if(!want){
          if(next&&!a.pause)value+=4;
          else if(question!==src.question)value+=2;
        }else{
          if(!next||a.pause)value+=b.pause?0:4;
          if(!!want.word!==(!next||next.word))value+=3;
          if(!want.word)value+=1.5;
          if(next?.c===want.c)value-=1.5;
        }
        if(a.pause!==b.pause)value+=2;
        if(value<costs[i]){
          chain[i]={src,j,k};costs[i]=value;
        }
      }
    }
  }
  const plan=[];
  for(let i=0;i<size;){
    const piece=chain[i];
    if(!piece)return;
    plan.push(piece);i+=piece.k;
  }
  return plan;
}

export async function makeReader(response){
  const data=await response.arrayBuffer();
  const length=new DataView(data).getUint32(0,true);
  const zipped=new Blob([new Uint8Array(data,4,length)]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(zipped).arrayBuffer());
  let start=bytes.indexOf(10)+1;
  const [tracks,layout]=JSON.parse(new TextDecoder().decode(bytes.subarray(0,start)));
  const files={};
  for(const [name,n] of layout){
    files[name]=new Blob([bytes.subarray(start,start+n)],{type:name.endsWith('wasm')?'application/wasm':'application/octet-stream'});
    start+=n;
  }
  await initialize({wasm:files['espeak-ng.wasm'],manifest:files['manifest.json'],data:files['data.data']});
  await setVoice('fr');
  const pool=corpus(tracks);
  const starter=new Map([...pool].map(([key,units])=>[key,units.filter(u=>u.src.offset<0)]));
  return {pool,starter,extra:new Uint8Array(data,4+length)};
}

// Aligner les deux signaux autour du raccord sur quelques millisecondes.
// Les fondus limitent les claquements sans déplacer les syllabes suivantes.
function splice(out,at,source,begin,window,search){
  let best=-Infinity,where=begin;
  for(let delta=-search;delta<=search;delta+=2){
    let xx=0,yy=0,xy=0;
    for(let i=0;i<window;i+=4){
      const a=out[at-window+i],b=source[begin+delta+i];
      xx+=a*a;yy+=b*b;xy+=a*b;
    }
    const score=2*xy/(xx+yy+1e-6)-.05*Math.abs(delta)/(search||1);
    if(score>best){best=score;where=begin+delta;}
  }
  for(let i=0;i<window;i++){
    const f=i/window;
    out[at-window+i]=out[at-window+i]*(1-f)+source[where+i]*f;
  }
  return where+window;
}
function assemble(ctx,plan,clips,question){
  const hz=ctx.sampleRate,scale=hz/1000;
  const marks=[];
  const units=plan.map(({src,j,k},i)=>{
    const x=clips[i].getChannelData(0),t=src.positions;
    const a=Math.max(0,Math.round(t[j]*scale));
    const b=Math.min(x.length,Math.round(t[j+k]*scale));
    if(b<=a)throw Error('Segment vide');
    return {x,a,b,t,j,k,phones:src.phones};
  });
  const result=new Float32Array(units.reduce((n,u)=>n+u.b-u.a+Math.ceil(hz*.09),0));
  let at=0,prev;
  for(const {x,a,b,t,j,k,phones} of units){
    let from=a;
    if(prev?.pause){
      at+=Math.round(65*scale);
    }else if(at){
      const overlap=Math.min(Math.floor(13*scale),Math.floor((b-a)/3),at);
      const search=Math.min(Math.floor(5*scale),Math.floor(overlap/2));
      if(overlap>0)from=splice(result,at,x,a,overlap,Math.min(search,a));
    }
    for(let z=0;z<k;z++){
      const time=Math.max(0,Math.round((at-from)/scale+t[j+z]));
      const code=shape(phones[j+z].c);
      if(!marks.length||code!==marks.at(-1))marks.push(time,code);
    }
    result.set(x.subarray(from,b),at);at+=b-from;
    prev=phones[j+k-1];
  }
  const samples=result.subarray(0,at);
  const fade=Math.min(Math.floor(8*scale),Math.floor(at/2));
  for(let i=0;i<fade;i++){samples[i]*=i/fade;samples[at-1-i]*=i/fade;}
  marks.push(at/scale,0);
  const buffer=ctx.createBuffer(1,at,hz);
  buffer.copyToChannel(samples,0);
  return {buffer,marks,samples:buffer.getChannelData(0),index:0,question};
}

export async function compose(pool,ctx,text,decode,signal){
  const result=[];
  for(const part of speechPlan(text)){
    if(signal.aborted)return;
    const ipa=getPhonemes(part.text).map(x=>x.phonemes+(x.terminator||'')).join(' ');
    const plan=choose(pool,sounds(ipa),part.question);
    if(!plan?.length)return;
    const clips=await Promise.all(plan.map(({src})=>decode(src.offset,src.len)));
    if(signal.aborted)return;
    result.push(assemble(ctx,plan,clips,part.question));
  }
  return result.length?result:undefined;
}
