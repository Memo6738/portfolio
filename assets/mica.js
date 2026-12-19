import {answer,names,tools,conversationAnswer} from './mica-answers.js?v=generatif';
import {createVoice} from './mica-voice.js?v=generatif';

import {brain} from './mica-intelligence.js?v=atelier-2';
const root=new URL('../',import.meta.url);
const course=document.querySelector('.course-orb')?.dataset.tool;
const portfolio=document.body.classList.contains('portfolio');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const own=id=>document.getElementById('mica-'+id);
const icon=d=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
const entry=document.createElement('button');
entry.type='button';entry.id='mica-launch';
entry.setAttribute('aria-label','Poser une question à Mica, assistant IA de Mehmet');
entry.setAttribute('aria-haspopup','dialog');entry.setAttribute('aria-expanded','false');
entry.setAttribute('aria-controls','mica-panel');
entry.innerHTML=`<span id="mica-orbit" aria-hidden="true"><span id="mica-face">
  <svg class="mica-backup" viewBox="0 0 84 85" fill="none">
    <path d="M32 23L28 10" stroke="#90d5db" stroke-width="3"/><circle cx="27" cy="8" r="4" fill="#79ffdc"/>
    <g fill="#e1f4ff"><rect x="25" y="52" width="34" height="23" rx="11"/><rect x="12" y="20" width="60" height="39" rx="14"/><rect x="7" y="29" width="8" height="20" rx="4"/><rect x="69" y="29" width="8" height="20" rx="4"/><ellipse cx="16" cy="65" rx="6" ry="10"/><ellipse cx="68" cy="65" rx="6" ry="10"/></g>
    <rect x="17" y="25" width="50" height="29" rx="10" fill="#081930"/>
    <path d="M31 34v7m22-7v7" stroke="#75ffdd" stroke-width="3.5" stroke-linecap="round"/>
    <path id="mica-lips" d="M37 45q5 5 10 0" stroke="#75ffdd" stroke-width="3.5" stroke-linecap="round"/>
  </svg>
  <canvas aria-hidden="true"></canvas></span></span>
  <span id="mica-tag">Mica <b>IA</b></span>
  <span id="mica-hint">Une question ?</span>`;
const panel=document.createElement('dialog');
panel.id='mica-panel';panel.setAttribute('aria-labelledby','mica-title');
panel.innerHTML=`<div class="mica-shell">
  <div class="mica-head">
    <div id="mica-portrait" aria-hidden="true"></div>
    <div class="mica-name"><h2 id="mica-title">Mica</h2><p><i></i><span id="mica-status" aria-live="polite">Assistant IA de Mehmet</span></p></div>
    <button type="button" class="mica-icon" id="mica-reset" aria-label="Nouvelle discussion" title="Nouvelle discussion">${icon('M4 5v6h6M4 11a8 8 0 118 9')}</button>
    <button type="button" class="mica-icon" id="mica-close" aria-label="Fermer la conversation" title="Fermer">${icon('M6 6l12 12M18 6 6 18')}</button>
  </div>
  <div id="mica-feed" role="log" aria-label="Conversation avec Mica" aria-live="polite" tabindex="0"></div>
  <div class="mica-foot">
    <div class="mica-audio">
      <button type="button" id="mica-play" title="Écouter la dernière réponse"></button>
      <button type="button" id="mica-sound" aria-pressed="false" title="Lire automatiquement les réponses de Mica">Voix auto<span></span></button>
      <div id="mica-meter" aria-hidden="true">${'<i></i>'.repeat(17)}</div>
      <span id="mica-live">Conversation</span>
      <button type="button" id="mica-cancel">${icon('M2 14c4-5 16-5 20 0l-2 4-5-2v-3H9v3l-5 2z')} Raccrocher</button>
    </div>
    <div id="mica-guide">Avec « Parler », le micro se réactive après chaque réponse.</div>
    <div id="mica-note" role="status"></div>
    <form id="mica-form" autocomplete="off">
      <button type="button" id="mica-mic" aria-label="Parler à Mica" title="Parler à Mica · 48 Mo au premier usage"></button>
      <textarea id="mica-input" autofocus rows="1" maxlength="480" aria-label="Votre question à Mica" placeholder="Posez votre question…" required></textarea>
      <button id="mica-send" type="submit" disabled aria-label="Envoyer la question">${icon('M12 20V4m-7 7 7-7 7 7')}</button>
    </form>
    <div class="mica-privacy"><span id="mica-privacy" role="status">Échanges sur cet appareil</span>
      <button type="button" id="mica-ai-toggle" hidden></button></div>
  </div>
</div>`;
document.body.append(entry,panel);

const feed=own('feed'),input=own('input'),face=own('face'),send=own('send');
if(innerWidth<=640){input.autofocus=false;feed.autofocus=true;}
let context={},pending=0,greeting=true,section='',waveAt=performance.now(),lastHover=0;
const play=own('play'),mic=own('mic'),sound=own('sound'),note=own('note');
const soundwave=[...own('meter').children];
const statuses={waiting:'Je réfléchis…',returning:'À vous…',idle:'Guide du portfolio',engine:'Préparation du micro…',permission:'Accès au micro…',
  listening:'Je vous écoute…',final:'Je réfléchis…',loading:'Je prépare ma voix…',speaking:'Je vous réponds'};
const stopIcon=icon('M6 6h12v12H6z'),micIcon=icon('M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6');
let voiceState='idle',autoVoice=false,draft='',lastAnswer='',lastReply,request=0;
const intelligence=brain(({enabled,loading,label,failed,saved})=>{
  const toggle=own('ai-toggle');
  toggle.hidden=false;
  toggle.title=loading?'Annuler le chargement':enabled?'Revenir au guide':'Modèle de 220 Mo depuis Hugging Face. Les questions restent sur cet appareil.';
  toggle.setAttribute('aria-pressed',String(enabled));
  toggle.textContent=loading?'Annuler':enabled?'Désactiver l’IA':failed?'Réessayer':'Activer l’IA';
  statuses.idle=enabled?'IA sur cet appareil':'Guide du portfolio';
  own('privacy').textContent=loading?label:failed?'IA indisponible · guide actif':
    enabled?'L’IA peut se tromper':saved?'IA sur cet appareil':'IA sur cet appareil · 220 Mo';
  if(voiceState==='idle')own('status').textContent=statuses.idle;
});
own('ai-toggle').onclick=()=>{interrupt();intelligence.toggle();};
function toggleAuto(value){
  autoVoice=value;
  sound.setAttribute('aria-pressed',String(value));
}
// Le vumètre reste utilisable même si le navigateur n'offre pas de rendu 3D.
let pulse=0;
function pulseFrame(now){
  if(!panel.open||(!voice.capturing()&&!voice.playing())){pulse=0;return;}
  pulse=requestAnimationFrame(pulseFrame);
  if(calm())return;
  const backup=!face.classList.contains('rendered');
  if(voice.playing()&&!backup)return;
  const pose=voice.pose();
  if(voice.capturing())soundwave.forEach((bar,i)=>{
    const amplitude=(.45+.55*Math.abs(Math.sin(now*.007+i*.79)))*(1-Math.abs(i-8)/12);
    bar.style.height=(3+(pose.level||0)*25*amplitude)+'px';
  });
  if(backup){
    const w=9*(pose.width||.56),h=19*(pose.open||0);
    own('lips').setAttribute('d','M'+(42-w)+' 45q'+w+' '+(4+h)+' '+w*2+' 0q-'+w+' '+(4-h)+' -'+w*2+' 0');
  }
}
function updateVoice(state,info){
  const wasCapture=input.readOnly;
  voiceState=state;
  if(state==='idle')own('lips').setAttribute('d','M37 45q5 5 10 0');
  else if(!pulse)pulse=requestAnimationFrame(pulseFrame);
  const capture=voice.capturing(),reading=voice.playing(),live=state==='listening';
  const talking=voice.conversation();
  panel.dataset.voice=state;
  panel.classList.toggle('mica-call',talking);
  panel.classList.toggle('mica-record',capture);
  panel.classList.toggle('mica-vocal',talking||capture||reading||autoVoice);
  own('status').textContent=statuses[state];
  note.textContent=info||({engine:intelligence.active()?'Premier usage · micro 48 Mo et voix de l’IA 110 Mo':'Reconnaissance locale · 48 Mo au premier usage',permission:'Autorisez le micro dans votre navigateur.',
    listening:'Dites « au revoir » pour terminer la conversation.'})[state]||(talking?'Micro en pause. L’écoute reprend après ma réponse.':'');
  play.innerHTML=reading?stopIcon+' Arrêter':icon('M7 4l12 8-12 8z')+' Écouter';
  play.title=reading?'Arrêter la lecture':'Écouter la dernière réponse';
  mic.innerHTML=live?stopIcon:talking&&reading?micIcon+'<span>À moi</span>':capture?icon('M6 6l12 12M18 6 6 18'):micIcon+'<span>Parler</span>';
  const label=live?'Envoyer maintenant':talking&&reading?'Interrompre Mica et reprendre la parole':talking?'Raccrocher':'Parler à Mica en continu';
  mic.setAttribute('aria-label',label);
  own('guide').hidden=!!(talking||info||reading);
  mic.title=label+(talking?'':' · 48 Mo au premier usage');
  mic.setAttribute('aria-pressed',String(live));
  input.readOnly=capture;
  if(wasCapture&&!capture)input.value=draft;
  if(!wasCapture&&capture){draft=input.value;input.value='';}
  input.placeholder=live?'Je vous écoute…':talking?'Écrire à la place…':'Posez votre question…';
  sizeInput();
}
const voice=createVoice({
  change:updateVoice,
  partial:text=>{input.value=text;sizeInput();input.scrollTop=input.scrollHeight;},
  submit:text=>{
    ask(text,true);
    input.value=draft;sizeInput();
  }
});
function interrupt(){
  request++;
  if(pending){
    pending.abort();pending=null;feed.querySelector('.mica-thinking')?.remove();
  }
  voice.stop();sizeInput();
}
sound.onclick=()=>{
  toggleAuto(!autoVoice);
  if(autoVoice){
    try{voice.prepare();}catch{}
    if(!pending)voice.speak(lastAnswer);
  }else interrupt();
};
play.onclick=()=>voice.playing()?interrupt():voice.speak(lastAnswer);
mic.onclick=()=>{
  if(voiceState==='listening'){voice.finish();return;}
  if(voice.conversation()){
    if(voice.playing())voice.skip();else interrupt();
    return;
  }
  input.blur();voice.listen();
  if(intelligence.active())try{voice.prime();}catch{}
};
own('cancel').onclick=()=>{interrupt();mic.focus({preventScroll:true});};
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
window.addEventListener('pagehide',()=>{interrupt();voice.dispose();intelligence.reset();});
const clock=()=>performance.now();
const calm=()=>reduced.matches||window.MCA?.paused;
function wave(){waveAt=clock();}
entry.onpointerenter=()=>{if(clock()-lastHover>1700)wave();lastHover=clock();};
entry.onfocus=wave;
const courseTopic=()=>course||tools[window.MCA?.radarIndex]||'';
function locationKey(){
  if(!portfolio)return course?'course':'home';
  const sections=[...document.querySelectorAll('#contenu > section')];
  let nearest=Infinity,anchor='';
  for(const el of sections){
    const box=el.getBoundingClientRect();
    const d=Math.abs(box.top+box.height*.5-innerHeight*.5);
    if(d<nearest){nearest=d;anchor=el.id;}
  }
  return anchor;
}
function intro(){
  section=locationKey();panel.classList.add('mica-welcome');
  const focus=courseTopic();
  const selected=['training','auto','network','web','business'][window.MCA?.service||0];
  const pages={
    home:['Quelle formation choisir ?','Quels services ?','Contacter Mehmet','Quel tarif ?'],
    formations:['Quelle formation choisir ?','Quels services ?','Je débute en IA','Quel tarif ?'],
    services:['Quels services ?','Quel tarif ?','Demander un devis'],
    reseau:['Tester le réseau','Dépannage informatique','Demander un devis'],
    apropos:['Quel est son parcours ?','Consulter le CV','Contacter Mehmet'],
    contact:['Demander un devis','Quelle durée ?','Comment le contacter ?']
  };
  let key='',text='Bonjour, moi c’est Mica ! Vous voulez découvrir les formations de Mehmet ? Ou vous avez déjà un projet en tête ?',chips=pages[section]||pages.home;
  if(focus&&(section==='course'||section==='formations')){
    key=focus;text='Vous explorez '+names[key]+' ? Je peux vous montrer un exemple d’atelier, expliquer le programme ou comparer cet outil à un autre.';
    chips=['Voir le programme','Un exemple avec '+names[key]+' ?','Je débute, est-ce adapté ?','Quel tarif ?'];
  }else if(section==='services'){
    key=selected;
    text='Vous regardez « '+names[key]+' ». Expliquez-moi votre projet et je vous orienterai vers le bon service.';
    chips=[key==='training'?'Quelle formation choisir ?':key==='network'?'Tester le réseau':key==='auto'?'Apprendre n8n':'Quels services ?','Quel tarif ?','Contacter Mehmet'];
  }else if(section==='reseau'){
    key='network';text='Vous avez une panne à résoudre ou vous voulez comprendre le réseau ? Je peux vous expliquer les interventions de Mehmet et son simulateur.';
  }else if(section==='apropos')text='Vous voulez en savoir plus sur Mehmet ? Je peux vous présenter son parcours et ses activités.';
  else if(section==='contact')text='Je peux vous aider à préciser votre besoin. Vous pouvez appeler Mehmet ou lui envoyer votre message sur LinkedIn.';
  context={key};
  feed.replaceChildren();
  addBot({text,links:[],chips});feed.scrollTop=0;greeting=true;
}
function focusForm(){
  if(course&&location.hash==='#demande'){
    const disclosure=document.querySelector('.enquiry-disclosure');
    if(disclosure)disclosure.open=true;
  }
  if(portfolio&&location.hash==='#contact'){
    const key=new URLSearchParams(location.search).get('service');
    if(Object.hasOwn(names,key))fillService(key);
  }
}
function fillService(key){
  const value=Object.hasOwn(names,key)?names[key]:'';
  const field=document.getElementById('besoin'),selected=document.getElementById('selected-service');
  if(field)field.value=value;
  if(selected){selected.textContent=value;selected.hidden=!value;}
}
focusForm();
function makeLink([label,path,key]){
  const a=document.createElement('a');
  const hash=path.startsWith('#');
  const dest=new URL(hash?'index.html'+path:path,root);
  if(hash&&key)dest.searchParams.set('service',key);
  const local=(portfolio&&hash)||(course&&path==='formations/'+course+'/#demande');
  a.href=local?dest.hash:dest.href;
  a.textContent=label;a.append(document.createTextNode(' ↗'));
  a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    closePanel();
    if(!local)return;
    e.preventDefault();
    if(path==='#contact')fillService(key);
    if(course)document.querySelector('.enquiry-disclosure').open=true;
    const target=document.getElementById(dest.hash.slice(1));
    if(!target)return;
    // Utiliser les mêmes commandes que la navigation, y compris si l’ancre est déjà active.
    if(/^#s[1-5]$/.test(path)){
      const row=target.querySelector('h3 button');
      if(row?.getAttribute('aria-expanded')==='false')row.click();
      document.getElementById('services').scrollIntoView({behavior:calm()?'instant':'smooth'});
    }else{
      if(location.hash!==dest.hash)location.hash=dest.hash;
      else target.scrollIntoView({behavior:calm()?'instant':'smooth'});
    }
  };
  return a;
}
function message(text,kind){
  const line=document.createElement('div');line.className='mica-line '+kind;
  const p=document.createElement('p');
  p.textContent=kind==='mica-reply'?text.replace(/ ([?!])/g,'\u00a0$1'):text;
  line.append(p);
  feed.append(line);return line;
}
function addBot(response){
  lastAnswer=response.text;lastReply=response;
  const line=message(response.text,'mica-reply');
  if(response.generated)line.dataset.origin='ai';
  if(response.links.length){
    const links=document.createElement('div');links.className='mica-links';
    for(const spec of response.links)links.append(makeLink(spec));
    line.append(links);
  }
  const chips=document.createElement('div');chips.className='mica-options';
  for(const text of response.chips){
    const b=document.createElement('button');b.type='button';b.textContent=text;
    b.onclick=()=>ask(text);chips.append(b);
  }
  feed.append(chips);
  while(feed.children.length>42){feed.firstElementChild.remove();}
  return line;
}
function sizeInput(){
  input.style.height='auto';
  input.style.height=Math.min(98,input.scrollHeight)+'px';
  send.disabled=!!pending||input.readOnly||!input.value.trim();
  play.disabled=mic.disabled=!!pending;
}
async function ask(raw,spoken=false){
  const q=raw.trim().slice(0,480);
  if(!q||pending)return;
  if(!spoken)interrupt();
  const turn=request;
  if(autoVoice){try{voice.prepare();if(intelligence.active())voice.prime();}catch{}}
  greeting=false;panel.classList.remove('mica-welcome');
  feed.querySelector('.mica-options')?.remove();
  message(q,'mica-user');
  const dots=message('•••','mica-thinking');
  dots.setAttribute('aria-label','Mica réfléchit');
  input.value='';feed.scrollTop=feed.scrollHeight;
  const controller=new AbortController();
  pending=controller;
  sizeInput();
  if(innerWidth>640&&!autoVoice&&!spoken)input.focus({preventScroll:true});
  // Les commandes de fin d'appel et de relecture restent immédiates et locales.
  const backup=spoken?conversationAnswer(q,context,lastReply):answer(q,context);
  const repeat=lastReply&&!lastReply.end&&/^(?:tu peux |peux.tu )?(?:r[eé]p[eè]te|encore une fois|redis|j.ai pas entendu)/i.test(q);
  const slow=setTimeout(()=>{if(pending===controller)dots.querySelector('p').textContent='Je prépare ma réponse…';},3600);
  let response,unavailable=false;
  try{
    if(backup.end)response=backup;
    else if(repeat)response={...lastReply,context:lastReply.context||context,end:false};
    else response=await intelligence.ask(q,context,controller.signal,backup);
  }catch{unavailable=true;}
  clearTimeout(slow);
  if(controller.signal.aborted||turn!==request||pending!==controller)return;
  pending=null;dots.remove();
  if(!response)response=backup;
  context=response.context||{};
  try{
    if(context.key)sessionStorage.setItem('mica-topic',context.key);
    else sessionStorage.removeItem('mica-topic');
  }catch{}
  if(response.end)voice.stop();
  if(panel.open&&!document.hidden&&(spoken||autoVoice))voice.speak(response.text,spoken&&!response.end);
  const line=addBot(response);
  if(unavailable){
    const small=document.createElement('small');
    small.className='mica-backup-note';small.textContent='IA indisponible. Réponse du guide local.';
    line.prepend(small);
  }
  feed.scrollTop=Math.min(feed.scrollHeight-feed.clientHeight,line.offsetTop-12);
  sizeInput();
}
own('form').onsubmit=e=>{e.preventDefault();if(!input.readOnly)ask(input.value);};
input.oninput=()=>{if(voice.conversation())interrupt();sizeInput();};
input.onkeydown=e=>{
  if(!input.readOnly&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(input.value);}
};
function reset(){
  interrupt();
  intelligence.reset();
  try{sessionStorage.removeItem('mica-topic');}catch{}
  input.value='';sizeInput();intro();wave();
  input.focus({preventScroll:true});
}
own('reset').onclick=reset;
function fitWindow(){
  const vv=window.visualViewport;
  if(!panel.open||!vv)return;
  panel.style.setProperty('--mica-available',vv.height+'px');
  panel.style.setProperty('--mica-bottom',Math.max(0,innerHeight-vv.height-vv.offsetTop)+'px');
}
function openPanel(){
  if(panel.open)return;
  own('portrait').append(face);
  if(greeting)panel.classList.add('mica-welcome');
  panel.showModal();intelligence.discover();
  fitWindow();wave();
  entry.setAttribute('aria-expanded','true');
  if(greeting){
    intro();
    let last='';
    try{last=sessionStorage.getItem('mica-topic');}catch{}
    if(!context.key&&Object.hasOwn(names,last)){
      context.key=last;
      const resume=document.createElement('button');resume.type='button';
      resume.textContent='Reprendre avec '+names[last];
      resume.onclick=()=>ask(names[last]);
      feed.querySelector('.mica-options').prepend(resume);
    }
  }
  sizeInput();
  if(innerWidth<=640)feed.focus({preventScroll:true});
}
function closePanel(){
  if(!panel.open)return;
  interrupt();panel.close();
  own('orbit').append(face);entry.setAttribute('aria-expanded','false');
  wave();
}
updateVoice('idle');
entry.onclick=openPanel;own('close').onclick=closePanel;
if(new URLSearchParams(location.search).get('mica')==='1')window.addEventListener('pageshow',()=>requestAnimationFrame(openPanel),{once:true});
panel.oncancel=e=>{e.preventDefault();closePanel();};
panel.onclick=e=>{if(e.target===panel)closePanel();};
panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();closePanel();}});
window.visualViewport?.addEventListener('resize',fitWindow);
window.visualViewport?.addEventListener('scroll',fitWindow);
window.addEventListener('pageshow',()=>{if(panel.open)closePanel();});

// Si un bouton ou un champ occupe le coin de l’écran, placer Mica juste au-dessus.
let settle=0;
function avoidControls(){
  if(panel.open||document.hidden)return;
  const x=entry.offsetLeft,y=entry.offsetTop,h=entry.offsetHeight;
  const blockers=[];
  const controls=document.querySelectorAll('main :is(a,button,input,textarea,summary),footer a');
  for(const node of controls){
    if(node.id==='core-toggle'||node.closest('.offstage,[hidden],[inert]'))continue;
    const rect=node.getBoundingClientRect();
    if(rect.right<=x||rect.left>=x+entry.offsetWidth||rect.top>=y+h||rect.bottom<=76||!rect.height)continue;
    if(getComputedStyle(node).visibility!=='visible')continue;
    blockers.push(rect);
  }
  let spot=y;
  for(const b of blockers.sort((a,b)=>b.top-a.top)){
    if(b.bottom>spot-6&&b.top<spot+h+6)spot=Math.floor(b.top-h-8);
  }
  entry.style.setProperty('--lift',(spot>=78?spot-y:0)+'px');
  const sectionName=locationKey();
  own('hint').textContent=({services:'Quel service choisir ?',reseau:'Une question sur le réseau ?',apropos:'Découvrir son parcours ?',contact:'Besoin d’aide ?',course:'Une question sur la formation ?'})[sectionName]||'Une question ?';
}
function planPosition(){
  clearTimeout(settle);settle=setTimeout(avoidControls,240);
}
window.addEventListener('scroll',planPosition,{passive:true});
window.addEventListener('resize',planPosition);
document.addEventListener('click',planPosition);
document.addEventListener('focusin',planPosition);
new ResizeObserver(planPosition).observe(document.body);
planPosition();

// Le regard suit les mouvements, la main salue et les yeux signalent la réflexion.
let cursorX=0,cursorY=0,lastMove=0;
window.addEventListener('pointermove',e=>{
  cursorX=e.clientX;cursorY=e.clientY;lastMove=clock();
},{passive:true});
let scrollMoment=0;
if(innerWidth>985&&portfolio&&!location.hash&&!calm()){
  try{
    if(!sessionStorage.getItem('mica-hello')){
      sessionStorage.setItem('mica-hello','1');
      entry.classList.add('mica-hi');
      setTimeout(()=>entry.classList.remove('mica-hi'),5400);
      window.addEventListener('scroll',()=>entry.classList.remove('mica-hi'),{once:true,passive:true});
    }
  }catch{}
}
window.addEventListener('scroll',()=>{scrollMoment=clock();},{passive:true});
async function animate(){
  try{
    const {makeCompanion}=await import('./studio.js?v=voix');
    const canvas=face.querySelector('canvas'),render=makeCompanion(canvas);
    let last=0,idle=false,visible=true;
    const frame=now=>{
      if(!visible)return;
      requestAnimationFrame(frame);
      const frozen=calm();
      if((frozen&&idle)||document.hidden||document.body.classList.contains('xp-active'))return;
      if(now-last<(panel.open&&voice.playing()?15:panel.open||now-waveAt<2000?32:53))return;
      if(!panel.open&&now-scrollMoment<85&&!frozen)return;
      last=now;idle=frozen;
      const t=frozen?0:now/1000;
      const greeting=frozen?0:Math.sin(Math.PI*Math.min(1,Math.max(0,now-waveAt)/1850));
      const pose=panel.open&&!frozen?voice.pose():{};
      const look={x:0,y:0};
      if(!frozen){
        if(pose.talk||pose.listen){
          look.x=.17+.13*Math.sin(t*1.12);look.y=-.09+.08*Math.cos(t*2.35);
        }else if(panel.open&&(input.value||pending)){
          look.x=.24;look.y=.79;
        }else if(lastMove>0&&now-lastMove<4500){
          const box=face.getBoundingClientRect();
          look.x=Math.tanh((cursorX-box.left-box.width*.5)/255);
          look.y=Math.tanh((cursorY-box.top-box.height*.5)/215);
        }else{
          look.x=.38*Math.sin(t*.84);look.y=.23*Math.cos(t*1.35);
        }
      }
      render(t,look,{wave:pose.listen||pose.talk?0:greeting,thinking:Number(!frozen&&(!!pending||voiceState==='loading'||voiceState==='engine')),...pose});
      face.classList.add('rendered');
    };
    canvas.addEventListener('webglcontextlost',()=>{visible=false;face.classList.remove('rendered');});
    canvas.addEventListener('webglcontextrestored',()=>{visible=true;idle=false;requestAnimationFrame(frame);});
    requestAnimationFrame(frame);
  }catch{ /* Le portrait vectoriel et la conversation restent disponibles sans WebGL. */ }
}
if('requestIdleCallback' in window)requestIdleCallback(animate,{timeout:1500});
else setTimeout(animate,560);
