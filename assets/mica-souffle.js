// Les temps sont en secondes. Pas d'enregistrement du micro ni de fichier de souffle.
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const quiet=.004;
const hz=16000;

// Un flux d'air irrégulier filtré par trois résonances larges.
// L'ouverture puis le relâchement de la bouche déplacent doucement ces bandes.
export function air(seconds,seed){
  const out=new Float32Array(Math.round(hz*seconds));
  let state=seed+1;
  function noise(){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/2147483648-1;
  }
  const shade=noise(),pace=4+noise();
  let first=0,second=0,third=0,a=0,b=0,c=0,flicker=0,energy=0,peak=0;
  for(let i=0;i<out.length;i++){
    const t=i/(out.length-1);
    const open=t*(1-t)*4;
    const x=noise();
    flicker+=.003*(x-flicker);
    // Filtres à variable d'état, mis à jour à 16 kHz.
    const f=.23+.065*open+.025*shade,g=.62-.09*open+.04*shade;
    first+=f*a; a+=f*(x-first-.65*a);
    second+=g*b; b+=g*(x-second-.48*b);
    third+=.98*c; c+=.98*(x-third-.52*c);
    const level=open*(1-t)*(.87+2.6*flicker+.10*Math.sin(t*pace*Math.PI));
    const y=level*(first*.77+second*.47+third*.16);
    out[i]=y;energy+=y*y;peak=Math.max(peak,Math.abs(y));
  }
  const gain=Math.min(.028/(peak||1),(.0045+.00055*shade)/Math.sqrt(energy/out.length||1));
  for(let i=0;i<out.length;i++)out[i]*=gain;
  return out;
}

// Temps d'un repère dans l'enregistrement -> temps de sortie après modulation.
function heard(clip,t){
  const pos=clip.envelope?.positions;
  if(!pos)return t/clip.rate;
  let lo=0,hi=pos.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(pos[mid]<t)lo=mid;else hi=mid;
  }
  const f=clamp((t-pos[lo])/(pos[hi]-pos[lo]),0,1);
  return clip.envelope.duration*(lo+f)/(pos.length-1);
}

// Le repère labial est approximatif. Vérifier le silence dans le signal lui-même,
// et ne parcourir que les petits intervalles autour des fermetures de bouche.
export function windows(clip){
  const {buffer,marks,samples,start}=clip;
  const rate=buffer.sampleRate,result=[];
  if(!rate||buffer.duration<1.9)return result;
  for(let j=0;j+2<marks.length;j+=2){
    const left=marks[j]/1000,right=marks[j+2]/1000;
    if(marks[j+1]||left<.6||right>buffer.duration-.45||right-left<.095)continue;
    const limit=Math.min(samples.length,Math.floor((right+.14)*rate));
    let begin=Math.max(0,Math.floor((left-.24)*rate)),length=0,best=0;
    for(let i=begin;i<=limit;i++){
      if(i<limit&&Math.abs(samples[i])<quiet)continue;
      if(i-begin>length&&begin/rate<right&&i/rate>left){
        length=i-begin;best=begin;
      }
      begin=i+1;
    }
    if(length/rate<.15)continue;
    const at=best/rate,until=(best+length)/rate;
    const sentence=clip.envelope?.spans.some(s=>s.end>=at-.12&&s.end<=until+.12);
    result.push({from:start+heard(clip,at),to:start+heard(clip,until),sentence});
  }
  return result;
}

export function silence(clip,leading){
  const {samples,buffer}=clip;
  const rate=buffer.sampleRate;
  if(!rate)return 0;
  const limit=Math.min(samples.length,Math.floor(.22*rate));
  let n=0;
  while(n<limit&&Math.abs(samples[leading?n:samples.length-1-n])<quiet)n++;
  return leading?heard(clip,n/rate):clip.duration-heard(clip,buffer.duration-n/rate);
}

// On vise l'écart entre les deux sons audibles. Les enregistrements ont déjà
// du silence en tête et en queue, qu'il faut déduire avant de les enchaîner.
export function spacing(previous,lead,speed){
  const {end,tail,duration}=previous;
  const target=/[,;:]$/.test(end) ? .148 : end==='?' ? .318 : end==='…' ? .35 :
    duration<1.35 ? .208 : end==='!' ? .235 : duration>3 ? .293 : .263;
  return clamp(target/speed-tail-lead,.028,.18);
}

export function breathe(ctx,clip,previous,first,breaths){
  const gaps=windows(clip);
  if(previous&&!previous.continuation){
    const end=previous.start+previous.duration;
    if(clip.start-end<.38)gaps.unshift({from:end-previous.tail,to:clip.start+clip.lead,
      sentence:!/[,:;]$/.test(previous.end)});
  }
  for(const {from,to,sentence} of gaps){
    const last=breaths.at(-1);
    // Une virgule dans un groupe court reste une simple pause.
    if(to-from<.16||from-first<(sentence?1.6:3.1)||last&&from-last.end<3.6)continue;
    if(to>clip.start+clip.duration-.45||from<ctx.currentTime+.012)continue;
    const seconds=Math.min(.225,(to-from)-.045);
    const at=from+.55*(to-from-seconds);
    const samples=air(seconds,Math.round((from-first)*10000));
    const buffer=ctx.createBuffer(1,samples.length,hz);
    buffer.copyToChannel(samples,0);
    const node=ctx.createBufferSource();
    node.buffer=buffer;node.connect(ctx.destination);
    node.start(at);
    breaths.push({node,start:at,end:at+buffer.duration});
  }
}
