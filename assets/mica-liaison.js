// Lecture par sélection d'unités. Le texte n'est utilisé que pour sélectionner
// des portions des enregistrements français déjà disponibles sur la page.
import {speechPlan} from './mica-parole.js?v=souffle-1';
import {initialize,setVoice,getPhonemes} from './vendor/speech/espeak-phonemizer/dist/espeak.mjs';

const aliases={'ɑ':'a','ɡ':'g','ɹ':'ʁ','r':'ʁ','ɪ':'i','ɒ':'ɔ','ɜ':'ɛ','ʊ':'u','ɥ':'y','ŋ':'n','ɲ':'n','ʲ':'j','h':'ʁ','θ':'s','ð':'z','æ':'a','ø':'œ'};
const nasal={a:'A',ɔ:'O',ɛ:'E',œ:'E'};
const vowels='aeiouyAOEɔɛəœ';
const shapes=['','pbm','fv','ouɔœOwy','eɛijE','aA','tdnlszʃʒ','əʁkg'];
const shape=c=>Math.max(0,shapes.findIndex(x=>x.includes(c)));
const isVowel=c=>vowels.includes(c);
function sounds(ipa,start=0,ticks){
  if(!ticks)ipa=ipa.replace(/\([a-z-]+\)/giu,'');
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
      if(last&&/[,.;:!?]/.test(c))last.pause=c;
    }
  }
  return result;
}

function corpus(tracks){
  const pool=new Map();
  for(const [offset,len,parts] of tracks){
    for(const [ipa,begin,ticks,end,edges] of parts){
      const phones=sounds(ipa,begin,ticks);
      const positions=phones.map((x,i)=>{
        if(!i)return Math.max(0,begin-105);
        const prev=phones[i-1];
        const gap=x.start-prev.end;
        return Math.min(end-1,(x.start+prev.end)/2-41-(gap>85?10:0));
      });
      positions.push(end);
      const src={offset,len,phones,positions,edges,question:ipa.endsWith('?')};
      for(let j=0;j<phones.length;j++){
        const key=phones[j].c;
        if(!pool.has(key))pool.set(key,[]);
        pool.get(key).push({src,j});
      }
    }
  }
  return pool;
}

// Mesures des 30 ms de part et d’autre de chaque coupe, calculées une fois
// lors de la préparation des sons. Les consonnes n’ont pas toutes une hauteur.
function distance(a,b){
  if(a===undefined||b===undefined)return 0;
  const volume=Math.abs((a&63)-(b&63));
  const color=Math.abs(((a>>6)&31)-((b>>6)&31));
  const f=a>>11,g=b>>11;
  const pitch=f&&g?Math.min(3,Math.abs(f-g)*.19):0;
  return Math.min(4,Math.max(0,volume-4)*.19)+color*.044+pitch;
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
      if(!target[i].word)cost+=2.8;
      if(!j&&i&&!target[i-1].pause)cost+=2;
      if(!i&&j&&!p[j-1].pause)cost+=1.8;
      if(i&&j&&p[j-1].c===target[i-1].c)cost-=1.5;
      for(let k=1;i+k<=size&&j+k<=p.length;k++){
        const a=p[j+k-1],b=target[i+k-1];
        if(a.c!==b.c)break;
        if(k>1){
          if(!!p[j+k-2].pause!==!!target[i+k-2].pause)break;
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
        if(!!a.pause!==!!b.pause)value+=3;
        // Ne calculer le raccord que si cette possibilité peut l’emporter.
        if(value<costs[i]&&want&&!b.pause){
          const right=chain[i+k];
          if(right)value+=Math.min(3,.45*distance(src.edges?.[2*(j+k)],right.src.edges?.[2*right.j+1]));
        }
        if(value<costs[i]){
          chain[i]={src,j,k,pause:b.pause};costs[i]=value;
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

// Seules les salutations et les apostrophes emploient ce lexique. Un mot
// ordinaire comme « claire » au milieu d’une phrase garde sa prononciation.
const nameKey=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[‐‑–]/g,'-').replace(/\s+/g,' ').trim();
const named=/^(?:(bonjour|salut|merci|bienvenue|bonsoir|bravo|coucou|enchantée?|d['’]accord|à bientôt|très bien|parfait|dites-moi|dis-moi|bien sûr|avec plaisir|désolée?|je m['’]appelle|tu t['’]appelles|vous vous appelez)[,\s]+)?([\p{L}‐‑–-]+(?:\s+[\p{L}‐‑–-]+){0,2})(?=[,;:!?.\s]|$)/iu;
export function greeting(reader,text){
  const found=/^bonjour[,\s]+([\p{L}‐‑– -]+?)[\s!?.]*$/iu.exec(text.trim().replace(/\s+/gu,' '));
  return found&&reader?.greetings.get(nameKey(found[1]));
}

export async function makeReader(response){
  const data=await response.arrayBuffer();
  const length=new DataView(data).getUint32(0,true);
  const zipped=new Blob([new Uint8Array(data,4,length)]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(zipped).arrayBuffer());
  let start=bytes.indexOf(10)+1;
  const [tracks,layout,names={},openers={}]=JSON.parse(new TextDecoder().decode(bytes.subarray(0,start)));
  const files={};
  for(const [name,n] of layout){
    files[name]=new Blob([bytes.subarray(start,start+n)],{type:name.endsWith('wasm')?'application/wasm':'application/octet-stream'});
    start+=n;
  }
  await initialize({wasm:files['espeak-ng.wasm'],manifest:files['manifest.json'],data:files['data.data']});
  await setVoice('fr');
  const pool=corpus(tracks);
  const starter=new Map([...pool].map(([key,units])=>[key,units.filter(u=>u.src.offset<0)]));
  const greetings=new Map(Object.entries(names).map(([name,value])=>[nameKey(name),value]));
  for(const [text,entry] of Object.entries(openers))greetings.set(':'+nameKey(text),entry);
  return {pool,starter,greetings,extra:new Uint8Array(data,4+length)};
}

// Le moindre saut au bord d'une pause s'entend comme un clic.
const curve=x=>x*x*(3-2*x);
function fade(out,start,end,scale,opening){
  const n=Math.min(Math.round(scale*7),Math.floor((end-start)/2));
  for(let i=0;i<n;i++)out[opening?start+i:end-1-i]*=curve(i/n);
}

// Aligner les périodes voisées puis doser le fondu selon la ressemblance.
// Les consonnes brèves gardent leur attaque. Sur une voyelle on peut
// étaler davantage le mouvement sans effacer le début de la syllabe.
function splice(out,at,source,begin,window,search,scale){
  let best=-Infinity,where=begin,corr=0;
  const stride=Math.max(1,Math.round(scale/8));
  let xx=0;
  for(let i=0;i<window;i+=stride)xx+=out[at-window+i]**2;
  for(let delta=-search;delta<=search;delta+=stride){
    let yy=0,xy=0;
    for(let i=0;i<window;i+=stride){
      const a=out[at-window+i],b=source[begin+delta+i];
      yy+=b*b;xy+=a*b;
    }
    const similarity=xy/Math.sqrt(xx*yy+1e-10);
    const score=similarity-.12*Math.abs(delta)/(search||1)-.10*Math.abs(xx-yy)/(xx+yy+1e-8);
    if(score>best){best=score;where=begin+delta;corr=Math.max(0,similarity);}
  }
  for(let i=0;i<window;i++){
    const f=curve((i+1)/window);
    const gain=1/Math.sqrt(1-2*(1-corr)*f*(1-f));
    const k=at-window+i;
    out[k]=Math.max(-1,Math.min(1,gain*(out[k]*(1-f)+source[where+i]*f)));
  }
  return where+window;
}
function assemble(ctx,plan,clips,question){
  const hz=ctx.sampleRate,scale=hz/1000;
  const marks=[];
  const units=plan.map(({src,j,k,pause},i)=>{
    const x=clips[i].getChannelData(0),t=src.positions;
    let a=Math.max(0,Math.round(t[j]*scale));
    let b=Math.min(x.length,Math.round(t[j+k]*scale));
    if(b<=a)throw Error('Segment vide');
    // Une fin de prise peut inclure le silence du studio. Le raccourcir
    // avant de réutiliser ce son à l’intérieur d’une autre phrase.
    const pad=Math.floor(scale*4),safe=Math.min(Math.ceil(scale*22),Math.floor((b-a)/2));
    if(i&&j===0){
      const first=a;
      while(a<b-safe&&Math.abs(x[a])<.003)a++;
      a=Math.max(first,a-pad);
    }
    if(i+1<plan.length&&j+k===src.phones.length){
      const end=b;
      while(b>a+safe&&Math.abs(x[b-1])<.003)b--;
      b=Math.min(end,b+pad);
    }
    return {x,a,b,t,j,k,phones:src.phones,pause};
  });
  const result=new Float32Array(units.reduce((n,u)=>n+u.b-u.a+(u.pause?Math.ceil(hz*.15):0),0));
  let at=0,prev,groupStart=0;
  for(const {x,a,b,t,j,k,phones,pause} of units){
    let from=a;
    if(prev?.pause){
      fade(result,prev.start,at,scale,false);
      const length=(at-groupStart)/hz;
      const ms=prev.pause===':'?141:prev.pause===';'?126:Math.min(110,58+length*19);
      // Repos des lèvres pendant la pause, puis reprise sur la prochaine syllabe.
      while(marks.length&&marks.at(-2)>=at/scale)marks.length-=2;
      marks.push(at/scale,0);
      at+=Math.round(ms*scale);
      groupStart=at;
    }else if(at){
      const both=isVowel(prev.c)&&isVowel(phones[j].c);
      const duration=both?22:'ptkbdɡg'.includes(phones[j].c)?9:16;
      const overlap=Math.min(Math.floor(duration*scale),Math.floor((b-a)/3),Math.floor((at-prev.start)/2));
      const search=Math.min(Math.floor(6*scale),Math.floor(overlap/2));
      if(overlap>0)from=splice(result,at,x,a,overlap,Math.min(search,a),scale);
    }
    for(let z=0;z<k;z++){
      const time=Math.max(marks.at(-2)||0,groupStart/scale,Math.round((at-from)/scale+t[j+z]));
      const code=shape(phones[j+z].c);
      if(!marks.length||code!==marks.at(-1))marks.push(time,code);
    }
    const start=at;
    result.set(x.subarray(from,b),at);at+=b-from;
    if(!prev||prev.pause)fade(result,start,at,scale,true);
    prev={pause,start,c:phones[j+k-1].c};
  }
  fade(result,prev.start,at,scale,false);
  const samples=result.subarray(0,at);
  while(marks.length&&marks.at(-2)>=at/scale)marks.length-=2;
  marks.push(at/scale,0);
  const buffer=ctx.createBuffer(1,at,hz);
  buffer.copyToChannel(samples,0);
  return {buffer,marks,samples:buffer.getChannelData(0),index:0,question};
}

// Conserver une syllabe et ses voisines dans le même enregistrement lorsque
// le prénom est précédé d’une autre formule que « Bonjour ».
function nameUnit(entry,whole,pause){
  const [offset,len,marks,cut]=entry;
  const begin=whole?0:cut;
  const positions=[begin],phones=[];
  for(let i=0;i<marks.length-2;i+=2){
    if(marks[i]<begin)continue;
    if(phones.length)positions.push(marks[i]);
    phones.push({c:shapes[marks[i+1]]?.[0]||' '});
  }
  positions.push(marks.at(-2));
  return {src:{offset,len,positions,phones},j:0,k:phones.length,pause};
}
function phrase(pool,text,question,greetings){
  const planFor=(line,ask)=>{
    const ipa=getPhonemes(line).map(x=>x.phonemes+(x.terminator||'')).join(' ');
    return choose(pool,sounds(ipa),ask);
  };
  const match=named.exec(text);
  if(!match||!greetings)return planFor(text,question);
  // Après une salutation, accepter aussi « Bonjour Jean Pierre comment… »
  // en essayant d'abord le prénom composé. Ne jamais perdre les mots suivants.
  let candidate=match[2],found,rest;
  const prefix=match[0].length-candidate.length;
  while(candidate){
    const key=nameKey(candidate).replace(/^mehmette djane aslane$/,'mehmet can aslan')
      .replace(/^mehmette\b/,'mehmet');
    found=greetings.get(key);
    rest=text.slice(prefix+candidate.length);
    if(found)break;
    if(!match[1])break;
    candidate=candidate.slice(0,Math.max(0,candidate.lastIndexOf(' ')));
  }
  if(!found||(!match[1]&&/^\s/.test(rest)))return planFor(text,question);
  const whole=match[1]?.toLowerCase()==='bonjour';
  const separator=rest.trimStart().charAt(0);
  rest=rest.replace(/^[\s.,;:!?]+/,'');
  const opening=match[1]&&greetings.get(':'+nameKey(match[1]));
  const head=whole||!match[1]?[]:opening?[nameUnit(opening,true,false)]:planFor(match[1],false);
  const tail=rest?planFor(rest,question):[];
  if(!head||!tail)return planFor(text,question);
  if(head.length)head.at(-1).pause=match[0].includes(',');
  return [...head,nameUnit(found,whole,rest&&(/[,;:]/.test(separator)?separator:true)),...tail];
}

export async function compose(pool,ctx,text,decode,signal,greetings){
  const result=[];
  for(const part of speechPlan(text)){
    if(signal.aborted)return;
    const plan=phrase(pool,part.text,part.question,greetings);
    if(!plan?.length)return;
    const clips=await Promise.all(plan.map(({src})=>decode(src.offset,src.len)));
    if(signal.aborted)return;
    result.push({...assemble(ctx,plan,clips,part.question),phrase:part.text});
  }
  return result.length?result:undefined;
}
