// Préférences locales communes au radar et à la discussion. Aucun texte n'est enregistré.
const key='portfolio-mica-voix-v1';
export const speeds={calm:.91,normal:1,brisk:1.10};
let current;
export function preference(){
  if(!current){
    let saved;
    try{saved=JSON.parse(localStorage.getItem(key));}catch{}
    current={
      mode:['neural','device'].includes(saved?.mode)?saved.mode:'auto',
      voice:typeof saved?.voice==='string'?saved.voice:'',
      breaths:saved?.breaths!==false,
      speed:Object.hasOwn(speeds,saved?.speed)?saved.speed:'normal'
    };
  }
  return current;
}
export function configure(changes){
  current={...preference(),...changes};
  try{localStorage.setItem(key,JSON.stringify(current));}catch{}
}

export function frenchVoices(synth=globalThis.speechSynthesis){
  const rank=v=>{
    const name=v.name.toLowerCase();
    let score=/^fr[-_]fr$/i.test(v.lang)?8:0;
    if(v.default)score+=2;
    if(/premium|supérieure|haute qualité|enhanced|améliorée|natural|neural|neuronal|(?:^|[-_ ])hd\b/.test(name))score+=12;
    if(/compact|espeak|miniature|legacy|basic/.test(name))score-=10;
    return score;
  };
  return (synth?.getVoices?.()||[]).filter(v=>v.localService===true&&/^fr(?:[-_]|$)/i.test(v.lang))
    .sort((a,b)=>rank(b)-rank(a));
}
export const voiceKey=v=>v.voiceURI||v.lang+' '+v.name;

const dictionary={
  'mehmet can aslan':'Mèhmette Djane Aslane',mehmet:'Mèhmette',chatgpt:'Tchat gé pé té',
  gemini:'Gémini',copilot:'Copilote',n8n:'enne huit enne',perplexity:'Perplexiti',
  linkedin:'Linkédine',ia:'i a',bts:'bé té ès',sio:'ès i o',ais:'a i ès',ip:'i pé',
  pdf:'pé dé èfe',pdfs:'pé dé èfe',crm:'cé erre ème',csv:'cé ès vé',url:'u erre elle',
  'wi-fi':'wifi',instagram:'Instagrame',netz:'Nètse','google sheets':'Gougueul chits',
  'e-mail':'mail','e-mails':'mails'
};
const names=new RegExp('\\b('+Object.keys(dictionary).join('|')+')\\b','gi');
export function spokenText(value){
  return value.normalize('NFC').replace(/https?:\/\/\S+|www\.\S+/gi,'le lien à l’écran')
    .replace(/[’‘]/g,"'").replace(/[«»“”"*#_<>]/g,' ')
    .replace(/\b(\d{1,2})\s?h\s?(\d{2})\b/gi,(_,h,m)=>h+' heures'+(m==='00'?'':' '+m))
    .replace(/\b(\d+)\s?h\b/gi,'$1 heures')
    .replace(/\b1 (heure|semaine|place|minute|facture)\b/g,'une $1')
    .replace(/\b1 (jour|mois|client|document)\b/g,'un $1')
    .replace(names,m=>dictionary[m.toLowerCase()])
    .replace(/\s*[→➜›]\s*/g,', puis ').replace(/\s+[—–•·]\s+/g,', ')
    .replace(/\s*&\s*/g,' et ').replace(/\s*%/g,' pour cent')
    .replace(/[\t \u00a0\u202f]+/g,' ').replace(/ *\n+ */g,'. ')
    .replace(/ +([.?!,:;])/g,'$1').replace(/([.?!])\.+/g,'$1')
    .replace(/\s+/g,' ').trim();
}

// On s'arrête sur la ponctuation, puis sur une proposition si la phrase est très longue.
// Le texte présenté à l'écran reste inchangé.
export function speechPlan(value,speed='normal'){
  const text=spokenText(value);
  const items=[];
  const base=speeds[speed]||1;
  function append(phrase){
    const question=phrase.endsWith('?');
    const clause=/[,;:]$/.test(phrase);
    const pace=question ? .968 : clause ? 1.012 : phrase.length<32 ? .98 : 1;
    const rate=Number((base*pace).toFixed(3));
    const pitch=question?1.045:phrase.endsWith('!')?1.025:1;
    items.push({text:phrase,rate,pitch,question,pause:question?185:clause?60:phrase.length<28?85:125});
  }
  for(let sentence of text.split(/(?<=[.!?…])\s+/u)){
    while(sentence.length>155){
      const section=sentence.slice(0,151);
      const boundary=Math.max(section.lastIndexOf(', '),section.lastIndexOf('; '),section.lastIndexOf(': '));
      const cut=boundary>=55?boundary+1:section.lastIndexOf(' ');
      const index=cut>0?cut:151;
      const start=sentence.slice(0,index).trim();
      append(/[,;:]$/.test(start)?start:start+',');
      sentence=sentence.slice(index).trim();
    }
    if(sentence)append(sentence);
  }
  return items;
}

// Les moteurs qui indiquent les mots lus recalent la bouche à chaque frontière.
// Entre deux repères, la position est estimée à partir des syllabes et des silences.
export function mouthTrack(text,rate){
  const marks=[];
  let time=0;
  for(let i=0;i<text.length;i++){
    const c=text[i].toLowerCase();
    const shape=/[pbm]/.test(c)?1:/[fv]/.test(c)?2:/[oôuûùwœ]/.test(c)?3:/[ieéèêëïîy]/.test(c)?4:
      /[aàâä]/.test(c)?5:/[tdnlszçj]/.test(c)?6:/[rckgqhx]/.test(c)?7:0;
    marks.push({index:i,time,shape});
    time+=(shape===0?(/[,;:!?…]/.test(c)?145:28):shape>=3&&shape<=5?77:49)/rate;
  }
  marks.push({index:text.length,time,shape:0});
  return marks;
}
