// Une seule voix. Les profils décrivent la mélodie relative de chaque
// proposition (%), le niveau, la courbure du sourire et le ton sur l'appareil.
const profiles={
  accueil:    [[-1, 3.8,  .4, 2.7,-2.5],.97,.048,1.036],
  joie:       [[ 0, 6.4, 1.8, 4.4,-4.5],1,  .072,1.065],
  soutien:    [[ 0,  .7,-1.7,-1.1,-4.2],.87,.026,.973],
  prudence:   [[ 1, 2.6,-2.2,-1.8,-4.8],.95,   0,.982],
  question:   [[ 0, 3.8, -.5,-1.3, 2.6],.96,.014,1.038],
  invitation: [[ 0, 1.7,-1.2,-2.3, 6.6],.96,.028,1.05],
  precision:  [[ 0,  .9,-1.7, 2.7,-3.6],.97,.008,1],
  explication:[[ 0, 1.9, -.4,  .8,-3.2],.95,.012,1]
};
export function delivery(text){
  const words=text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[’‘]/g,"'").replace(/^[^\p{L}\d]+/u,'').trim();
  const question=/\?[\s!…»"’]*$/.test(words);
  let style='explication';
  if(question){
    style=/^(?:a |de |pour |dans |par |avec |apres )?(?:qui|que|quoi|quel(?:le)?s?|qu'est|comment|ou|pourquoi|quand|combien|lequel|laquelle)\b/.test(words)?'question':'invitation';
  }else if(/\b(?:attention|prudence|risque|erreur|echec|echoue|impossible|interdit|sensibles?|confidentiel(?:le)?s?)\b/.test(words)
    ||/^(?:on bloque |ne (?:partagez|publiez|donnez|communiquez))/.test(words))style='prudence';
  else if(/^(?:pas (?:de |d')|aucun (?:souci|probleme)|ne (?:vous|t')|rassurez|desole|ce n'est pas grave|prenez votre temps)/.test(words)
    ||/^je (?:suis la|comprends|n'ai pas|ne peux pas|veux etre sur)\b/.test(words)
    ||/^on (?:pourra y revenir|peut reprendre|va y aller|reprend|avance pas a pas|laisse cette)\b/.test(words))style='soutien';
  else if(/^(?:bravo|super|genial|tres bien|excellent|parfait|felicitations|avec plaisir|bonne nouvelle|bien joue|vous avez reussi)\b/.test(words)
    ||/^(?:c'est (?:pret|fait|parti|reussi|un bon debut)|votre parcours est pret)\b/.test(words))style='joie';
  else if(/^(?:bonjour|bienvenue|bonsoir|salut|coucou|merci|a bientot|enchante|oui, je vous entends|ca va, merci|je vous ecoute|moi, c'est mica|d'accord)\b/.test(words))style='accueil';
  else if(/^(?:on (?:passe de|attend|adapte le ton)|la diffusion se fera|je (?:remplace|retire|corrige)|seul|desormais|plutot|finalement|en fait)\b/.test(words))style='precision';
  const [melody,level,smile,pitch]=profiles[style];
  return {style,melody,level,smile,pitch,question};
}

const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>x*x*(3-2*x);
const weight=s=>Math.max(1,s.replace(/[^\p{L}\d]/gu,'').length);

// Certaines prises contiennent plusieurs phrases. Le repère 0 indique
// une fermeture de la bouche. On privilégie la pause longue la plus proche.
function sections(text,marks,seconds){
  const lines=text.trim().split(/(?<=[.!?…])\s+/).flatMap(line=>{
    const comma=line.indexOf(',');
    if(comma>0&&line.endsWith('?')){
      const before=line.slice(0,comma);
      if(['joie','accueil','soutien'].includes(delivery(before).style))return [before,line.slice(comma+1).trim()];
    }
    return [line];
  });
  const weights=lines.map(weight),spans=[];
  let remaining=weights.reduce((a,b)=>a+b),start=0;
  const gaps=[],vowels=[];
  for(let i=0;i<marks.length-2;i+=2){
    const t=marks[i]/1000,end=marks[i+2]/1000,shape=marks[i+1];
    if(!shape&&t>.08&&end-t>.065&&end<seconds-.07)gaps.push({at:(t+end)/2,width:end-t});
    if(shape>=3&&shape<=5&&end>t)vowels.push((t+end)/2);
  }
  for(const [i,line] of lines.entries()){
    const tone=delivery(line);
    let end=seconds;
    if(i<lines.length-1){
      const target=start+(seconds-start)*weights[i]/remaining;
      let best=.52;
      end=target;
      for(const gap of gaps){
        if(gap.at<=start+.09||gap.at>=seconds-.09)continue;
        const cost=Math.abs(gap.at-target)-Math.min(.32,gap.width)*1.8;
        if(cost<best){best=cost;end=gap.at;}
      }
    }
    const nuclei=vowels.filter(t=>t>=start&&t<end);
    // Viser la voyelle accentuée, même si la prise commence ou finit par du silence.
    const first=Math.max(start,(nuclei[0]??start)-.12);
    const last=Math.min(end,(nuclei.at(-1)??end)+.045);
    const emphasis=[],beats=[];
    // Ralentir sur la dernière voyelle d'un groupe puis relancer la suivante.
    // Le repère acoustique évite de donner le même rythme à toutes les phrases.
    let group=first;
    for(let n=0;n<nuclei.length;n++){
      const at=nuclei[n],next=nuclei[n+1];
      if(next&&next-at<.34&&at-group<1.38&&!gaps.some(g=>g.at>at&&g.at<next))continue;
      if(at-group<.24)continue;
      beats.push({at,change:tone.question&&!next ? -.75 : -1.85});
      if(next)beats.push({at:next,change:tone.style==='soutien' ? .85 : 1.65});
      group=next;
    }
    function accent(ratio,strength){
      const target=first+ratio*(last-first);
      if(!nuclei.length)return;
      const at=nuclei.reduce((a,b)=>Math.abs(a-target)<Math.abs(b-target)?a:b);
      if(Math.abs(at-target)<.25)emphasis.push({at,strength});
    }
    if(tone.style==='precision'){
      const number=Array.from(line.matchAll(/\d+/g)).at(-1);
      const focus=number?(weight(line.slice(0,number.index))+.5*number[0].length)/weights[i]:.76;
      accent(focus,2.4);
    }
    else if(tone.style==='joie'||tone.style==='accueil')accent(.32,1.65);
    else if(tone.style==='question'||tone.style==='prudence')accent(.14,1.55);
    // Dans une liste ou un choix, suspendre légèrement la voix avant la suite.
    for(const split of line.matchAll(/[,;:]|\s(?:ou|puis|mais)\s/gi)){
      const ratio=weight(line.slice(0,split.index))/weights[i];
      if(ratio>.08&&ratio<.87)accent(ratio,1.8);
    }
    spans.push({...tone,start,end,first,last,emphasis,beats});
    start=end;
    remaining-=weights[i];
  }
  return spans;
}

// Deux courbes Web Audio, sans parcourir ni recopier les échantillons.
// La moyenne intégrée du débit reste celle choisie par le visiteur.
export function contour(text,marks,seconds,speed){
  const spans=sections(text,marks,seconds);
  const duration=seconds/speed,n=Math.max(8,Math.ceil(seconds/.02));
  const rates=new Float32Array(n+1),gains=new Float32Array(n+1);
  const positions=new Float32Array(n+1);
  let k=0,mean=0,low=Infinity,high=-Infinity;
  for(let i=0;i<=n;i++){
    const t=i*seconds/n;
    while(k+1<spans.length&&t>=spans[k].end)k++;
    const {start,end,first,last,melody,level,emphasis,beats}=spans[k];
    const x=clamp((t-first)/Math.max(.15,last-first));
    const j=Math.min(3,Math.floor(x*4));
    let pitch=melody[j]+(melody[j+1]-melody[j])*smooth(4*x-j);
    for(const beat of beats)pitch+=beat.change*smooth(clamp(1-Math.abs(t-beat.at)/.165));
    let stress=0;
    for(const a of emphasis)stress=Math.max(stress,a.strength*smooth(clamp(1-Math.abs(t-a.at)/.18)));
    // Retour continu au timbre central à la jonction de deux phrases.
    const edge=smooth(clamp(Math.min(t-start,end-t)/.125));
    pitch=(pitch+stress)*edge*clamp((last-first)/.38);
    gains[i]=Math.min(1,.93+edge*(level-.93+.026*stress-.075*smooth(clamp((x-.72)/.28))));
    rates[i]=pitch;
    mean+=pitch*(!i||i===n ? .5 : 1);
    low=Math.min(low,pitch);high=Math.max(high,pitch);
  }
  mean/=n;
  const scale=Math.min(.01,.084/Math.max(.01,high-mean,mean-low));
  let elapsed=0;
  for(let i=0;i<=n;i++){
    rates[i]=speed*(1+scale*(rates[i]-mean));
    if(i)elapsed+=(rates[i-1]+rates[i])*.5*duration/n;
    positions[i]=elapsed;
  }
  return {rates,gains,duration,positions,spans};
}

// Recaler les lèvres et les sourcils sur le temps effectivement lu.
export function frameAt({positions,duration,spans,gains},elapsed){
  const x=clamp(elapsed/duration)*(positions.length-1);
  const i=Math.min(positions.length-2,Math.floor(x));
  const time=positions[i]+(positions[i+1]-positions[i])*(x-i);
  const span=spans.find(s=>time<s.end)||spans.at(-1);
  const fade=clamp(Math.min(time-span.start,span.end-time)/.12);
  return {time,volume:gains[i],smile:span.smile*fade,lift:span.question?clamp((time-span.last+.68)/.44)*fade:0};
}
