import {chooseVoice,voiceButton} from './mica-timbre.js?v=intonation-1';
import {asSpeech,followUp} from './mica-rebond.js?v=ecoute-2';
import {converse,previewPlan,isProject,labels,resumeBrief} from './projet-libre.js?v=ecoute-2';
import {radarPlan} from './mica-pathway.js?v=ecoute-2';
import {choices,refine,lines} from './entretien.js?v=ecoute-2';
import {createVoice} from './mica-voice.js?v=intonation-1';
import {downloadPlan} from './fiche-projet.js?v=libre-1';

const previous='M20 12H4m7-7-7 7 7 7',arrow='M4 12h16m-7-7 7 7-7 7';
const paths={
  volume:'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
  previous,arrow,send:'M12 20V4m-7 7 7-7 7 7',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  copy:'M9 8h11v13H9zM15 8V3H4v13h5',check:'m4 12 5 5L20 6',
  external:'M5 19 19 5M6 5h13v13',
  photo:'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  talk:'M9 6a3 3 0 116 0v6a3 3 0 11-6 0zM5 11v1a7 7 0 0014 0v-1M12 19v3',
  scan:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M7 9h10M7 12h7M7 15h5',
  follow:'M3 9h6v6H3zM15 3h6v6h-6zM15 15h6v6h-6zM9 12h1q2 0 2-3t3-3m-6 6h1q2 0 2 3t3 3',
  mica:'M12 2v4M4 6h16a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2zM8 10v3m8-3v3m-6 3h4'
};
const icon=key=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const examples=[
  ['photo','Créer un post Instagram'],
  ['follow','Automatiser mes relances'],
  ['talk','Préparer un oral'],
  ['scan','Comparer deux devis']
];
const shell=`
  <div class="guide-head">
    <button class="guide-restart" type="button" hidden>${icon('previous')} Autre projet</button>
    <button type="button" class="guide-refine">Affiner avec Mica</button>
    <p class="guide-host">${icon('mica')} Mica <span>Guide des formations</span></p>
  </div>
  <div class="guide-pick">
    <p class="guide-aside" hidden role="status"></p>
    <h2 tabindex="-1">Quel est votre <em>projet ?</em></h2>
    <p class="guide-intro">Racontez-moi ce que vous faites et ce qui vous prend du temps. On précisera la suite ensemble.</p>
    <div class="guide-brief" hidden></div>
    <p class="guide-heard" hidden></p>
    <div class="guide-audio">
      <button class="guide-mic" type="button" aria-describedby="mic-info">
        <span class="mic-lens">${icon('talk')}</span>
        <span class="mic-label">Parler à Mica</span>
        <span class="mic-wave" aria-hidden="true">${Array.from({length:29},(_,i)=>`<i style="--height:${[6,10,14,9,15,20,13,8,11,17,23,16,24,29,18,24,16,12,17,24,18,14,8,11,17,10,13,9,6][i]}px"></i>`).join('')}</span>
      </button>
      <button class="guide-timbre" type="button" aria-haspopup="dialog" aria-label="Régler la voix de Mica">${voiceButton}</button>
      <button class="guide-stop" type="button" hidden><span aria-hidden="true"></span> Arrêter</button>
    </div>
    <p class="guide-signal" role="status" id="mic-info"></p>
    <button class="guide-pack" type="button" hidden>Charger la dictée française (48 Mo)</button>
    <form class="guide-form" autocomplete="off">
      <label class="spoken" for="goal">Votre projet ou votre réponse</label>
      <textarea id="goal" rows="1" autocomplete="off" spellcheck="false" maxlength="1200" placeholder="Ex. Trier mes factures dans Excel" enterkeyhint="send" required></textarea>
      <button type="submit" aria-label="Trouver les étapes de mon projet">${icon('send')}</button>
    </form>
    <div class="guide-response" role="status" hidden></div>
    <div class="guide-dialog" hidden>
      <div class="guide-replies"></div>
      <div class="guide-shortcuts">
        <button class="guide-prev" type="button">${icon('previous')} Revenir</button>
        <button class="guide-advice" type="button">Un conseil ?</button>
        <button class="guide-done" type="button">Voir le parcours ${icon('arrow')}</button>
      </div>
    </div>
    <div class="guide-examples">${examples.map(([key,title],i)=>`<button type="button" data-example="${i}">${icon(key)}<span>${title}</span>${icon('arrow')}</button>`).join('')}</div>
    <p class="guide-local">Dictée locale. Le micro reprend après chaque question.</p>
  </div>
  <div class="guide-result" hidden>
    <div class="guide-final-brief" hidden></div>
    <div class="guide-options"><span class="guide-level"></span></div>
    <div class="guide-progress" role="group" aria-label="Étapes du projet"></div>
    <div class="guide-step" aria-live="polite">
      <h2 tabindex="-1"></h2>
      <p class="guide-action"></p>
      <div class="guide-tip">
        <p></p><button class="guide-copy" type="button"></button>
      </div>
    </div>
    <div class="guide-actions">
      <button type="button" class="guide-forward"></button>
      <button type="button" class="guide-download">${icon('download')} Ma fiche PDF</button>
    </div>
    <div class="guide-more"><a class="guide-course"></a><button type="button" class="guide-lab">Essayer au labo ${icon('external')}</button></div>
    <p class="guide-alert" role="status"></p>
  </div>`;

// Les traces reprennent la position exacte des boutons du radar.
function trace(route,count) {
  const pos=i=>[50+36*Math.sin(2*Math.PI*i/count),50-36*Math.cos(2*Math.PI*i/count)];
  return route.slice(1).map((idx,i)=>{
    const a=route[i],b=idx+(idx-a>count/2?-count:idx-a<-count/2?count:0);
    const [x,y]=pos((a+b)/2);
    const d=`M${pos(a).join(' ')} Q${50+(x-50)*.98} ${50+(y-50)*.98} ${pos(idx).join(' ')}`;
    return `<path d="${d}" class="route-track"/><path d="${d}" class="route-signal" pathLength="100"/>`;
  }).join('');
}
// Tracés fixes, leur mouvement lent est suspendu avec le radar.
function drawSky(sky){
  if(!sky)return;
  const paths=Array.from({length:38},(_,i)=>
    `<path d="M-40 ${726+i*5} C410 ${1010-i*4} 660 ${703+i*5} 973 ${770-i*6} S1480 ${511-i*8} 1700 ${180+i*6}"/>`).join('');
  const dust=Array.from({length:138},(_,i)=>
    `<circle cx="${(i*1267+i*i*23)%1600}" cy="${(i*719+i*i*13)%960}" r="${i%4===0?1.2:.67}" opacity="${(i%8+2)/20}"/>`).join('');
  sky.innerHTML=`<svg viewBox="0 0 1600 960" preserveAspectRatio="none" focusable="false">
    <defs>
      <linearGradient id="sky-wave" class="wash" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop stop-color="#87a6ff"/><stop offset=".23" stop-color="#4686ff" stop-opacity=".5"/>
        <stop offset=".6" stop-color="currentColor"/><stop offset="1" stop-color="#72d9ff"/>
      </linearGradient>
    </defs>
    <g class="stars">${dust}</g>
    <g fill="none" stroke="url(#sky-wave)" stroke-width="1" stroke-opacity=".23" class="thread">${paths}</g>
  </svg>`;
}
export function connect({section,stage,stations,select,home,showPanel,cancelHover}){
  drawSky(section.querySelector('.sky-trails'));
  const card=section.querySelector('#project-guide');
  card.innerHTML=shell;
  const $=q=>card.querySelector(q);
  const copyLabel=step=>icon('copy')+(step.tool==='n8n'?'Copier le scénario':'Copier la consigne');
  const input=$('#goal'),info=$('.guide-response');
  const entry=section.querySelector('.guide-entry');
  entry.hidden=false;
  entry.addEventListener('click',e=>{
    if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
    e.preventDefault();open();
    $('.guide-pick h2').focus({preventScroll:true});
  });
  const help=section.querySelector('.radar-help');
  const byTool=help.querySelector('#mode-tools'),byProject=help.querySelector('#mode-project');
  const traces=stage.querySelector('.route-lines');
  const normalLabel=stage.getAttribute('aria-description');
  let active=false,plan=null,cursor=0,revision=0;
  let route=[];
  function mode(on){
    active=on;
    cancelHover();
    byTool.setAttribute('aria-pressed',String(!on));
    byProject.setAttribute('aria-pressed',String(on));
    card.hidden=!on;
    section.toggleAttribute('data-guide',on);
    stage.setAttribute('aria-description',on?'Utilisez les flèches pour explorer les outils et Entrée pour en choisir un.':normalLabel);
  }
  function focusStation(index){
    stations.forEach(({button},i)=>button.tabIndex=i===index?0:-1);
  }
  function highlight(indices=[]){
    route=indices;
    stage.classList.toggle('route-active',route.length>0);
    stations.forEach(({button,name},i)=>{
      const step=route.indexOf(i);
      if(step===-1)delete button.dataset.rank;
      else button.dataset.rank=String(step+1);
      button.setAttribute('aria-label',step===-1?'Découvrir la formation '+name:'Étape '+(step+1)+' avec '+name);
    });
    traces.innerHTML=trace(route,stations.length);
  }
  // Le même formulaire sert à la dictée, aux choix et aux corrections au clavier.
  const title=$('.guide-pick h2'),original=title.innerHTML,placeholder=input.placeholder;
  const mic=$('.guide-mic'),stop=$('.guide-stop'),pack=$('.guide-pack'),signal=$('.guide-signal');
  const heard=$('.guide-heard'),replies=$('.guide-replies'),done=$('.guide-done');
  const bars=[...mic.querySelectorAll('i')];
  let dialog=null,historyStack=[],listeningState='idle',raf=0,turnText='',spoken=false;
  let pending=null,usedMic=false;
  function fit(){
    input.style.height='auto';
    input.style.height=Math.min(116,Math.max(23,input.scrollHeight))+'px';
    input.scrollTop=input.scrollHeight;
  }
  function brief(node,facts){
    const summary=labels(facts);
    node.hidden=summary.length===0;
    node.replaceChildren(...summary.map(label=>{
      const tag=document.createElement('span');tag.textContent=label;return tag;
    }));
  }
  function busy(value){
    pending=value;
    card.toggleAttribute('data-pending',!!value);
    card.setAttribute('aria-busy',String(!!value));
    $('.guide-timbre').disabled=$('.guide-form button').disabled=!!value;
    if(value){
      mic.disabled=true;signal.hidden=false;
      signal.textContent='Mica réfléchit à votre projet…';
    }else if(!voice.conversation()&&!voice.playing()){
      mic.disabled=false;
      if(listeningState==='idle')status('idle');
    }
  }
  function cancel(){
    if(!pending)return;
    pending.abort();busy(null);
  }
  const voice=createVoice({
    guided:true,change:status,
    optional(kind,activate){
      if(kind!=='mic'||!dialog)return;
      pack.hidden=false;pack.onclick=()=>{input.blur();activate();};
      signal.textContent='La dictée locale n’est pas disponible ici. Continuez par écrit ou chargez le module français.';signal.hidden=false;
    },
    partial(text){
      if(!dialog)return;
      input.value=text.slice(0,1200);fit();
      preview(text);
    },
    submit(text){if(dialog)respond(text);}
  });
  const halted=()=>document.hidden||window.MCA.paused||matchMedia('(prefers-reduced-motion: reduce)').matches;
  function pulse(){
    raf=0;
    if(!active||!dialog||!['speaking','listening'].includes(listeningState))return;
    if(!halted()){
      const pose=voice.pose();
      window.MCA.guidePose=pose;
      const level=pose.level||0,t=performance.now()/160;
      bars.forEach((bar,i)=>bar.style.transform='scaleY('+(.16+Math.min(1,level*2)*(.54+.5*Math.sin(i*1.35+t)**2))+')');
    }else window.MCA.guidePose=null;
    raf=requestAnimationFrame(pulse);
  }
  function status(state,note){
    listeningState=state;
    pack.hidden=true;
    pack.onclick=null;
    const ongoing=state!=='idle';
    card.dataset.voice=state;
    $('.mic-lens').innerHTML=icon(voice.playing()?'volume':'talk');
    stop.hidden=!ongoing;
    mic.disabled=ongoing&&!['listening','speaking','loading'].includes(state);
    $('.mic-label').textContent=({
      engine:'Préparation…',permission:'Autoriser le micro',listening:'Je vous écoute',final:'Transcription…',
      waiting:'Un instant…',loading:'Préparation…',speaking:'Mica vous parle',returning:'À vous…'
    })[state]||(dialog&&usedMic?'Reprendre le micro':'Parler à Mica');
    const label=state==='listening'?'Terminer ma réponse':voice.playing()?'Passer la question et répondre':$('.mic-label').textContent;
    mic.setAttribute('aria-label',label);
    mic.title=label;
    signal.textContent=note||({
      engine:'Chargement de la dictée locale…',permission:'Autorisez le micro dans votre navigateur.',
      listening:'Parlez, puis marquez une pause. Dites « stop » pour couper le micro.',
      speaking:voice.conversation()?'Le micro reprendra après la question.':'Micro coupé.',loading:'Le micro est en pause.',
      idle:dialog&&usedMic?'Micro coupé. Vous pouvez écrire ou choisir une réponse.':''
    })[state]||'';
    signal.hidden=!signal.textContent;
    $('.guide-refine').textContent=!dialog&&voice.playing()?'Couper la voix':'Affiner avec Mica';
    cancelAnimationFrame(raf);
    window.MCA.guidePose=null;
    bars.forEach(el=>el.style.removeProperty('transform'));
    pulse();
  }
  function stopMic(note=''){
    cancel();spoken=false;
    voice.stop(note);
  }
  function resetDialog(){
    dialog=null;historyStack=[];turnText='';usedMic=false;
    stopMic();
    delete card.dataset.interview;
    input.placeholder=placeholder;input.style.height='';
    brief($('.guide-brief'));brief($('.guide-final-brief'));
    input.value='';heard.hidden=true;heard.textContent='';
    $('.guide-aside').hidden=true;$('.guide-aside').textContent='';
    title.innerHTML=original;
    $('.guide-dialog').hidden=true;
    $('.guide-examples').hidden=false;
    $('.guide-local').hidden=false;
    $('.guide-intro').hidden=false;
    replies.replaceChildren();
  }
  function light(suggestion){
    const indices=suggestion?.steps.map(s=>stations.findIndex(item=>item.slug===s.tool))||[];
    if(route.join()!==indices.join())highlight(indices);
  }
  function preview(text){
    const guess=text.trim()?previewPlan(dialog,text):null;
    light(guess||dialog?.plan);
  }
  function showQuestion(){
    card.dataset.interview=dialog.id;
    input.value='';input.style.height='';info.hidden=true;
    input.placeholder=dialog.id==='goal'?'Ou écrivez votre projet ici':'Ou écrivez votre réponse';
    title.setAttribute('aria-live','polite');
    const tip=$('.guide-aside');
    const question=followUp(dialog,lines[dialog.id]);
    tip.hidden=!dialog.aside||!question;
    tip.textContent=tip.hidden?'':dialog.aside;
    title.textContent=(dialog.id==='goal'?'Quel est votre projet ?':question||dialog.aside).replace(/ \?/g,'\u00a0?');
    $('.guide-advice').hidden=dialog.id==='goal'||!!dialog.recommend;
    brief($('.guide-brief'),dialog.facts);
    heard.textContent=turnText?'Vous  •  '+turnText:'';
    heard.hidden=!turnText||!!labels(dialog.facts).length;
    $('.guide-host').hidden=true;$('.guide-restart').hidden=false;
    $('.guide-dialog').hidden=false;
    $('.guide-examples').hidden=$('.guide-local').hidden=$('.guide-intro').hidden=true;
    done.hidden=!dialog.plan;
    $('.guide-prev').hidden=!historyStack.length;
    replies.replaceChildren();
    for(const choice of dialog.options||choices[dialog.id]||[]){
      const button=document.createElement('button');
      button.type='button';button.textContent=choice;
      if(dialog.recommend===choice)button.classList.add('is-suggested');
      button.onclick=()=>respond(choice);
      replies.append(button);
    }
    light(dialog.plan);
    if(matchMedia('(max-width:820px)').matches)requestAnimationFrame(()=>{
      if(!dialog)return;
      const view=window.visualViewport;
      const room=view?.height||innerHeight;
      const keyboard=document.activeElement===input&&room<innerHeight*.8;
      const top=$('.guide-pick').getBoundingClientRect().top-80;
      const bottom=$(keyboard?'.guide-form':'.guide-shortcuts').getBoundingClientRect().bottom+16;
      const delta=Math.min(top,bottom-room-(view?.offsetTop||0));
      if(delta>0)window.scrollBy({top:delta,behavior:halted()?'instant':'auto'});
    });
    if(dialog.retry){
      info.textContent=lines.retry;
      info.hidden=false;
    }
  }
  function begin(next){
    const start=input.value;
    if(plan)choose();
    dialog=next||{id:'goal'};
    showQuestion();status('idle');
    if(start&&dialog.id==='goal'){input.value=start;fit();preview(start);}
  }
  async function respond(raw){
    const text=raw.trim();
    if(!dialog||!text)return;
    const read=spoken&&voice.conversation()&&!['permission','engine'].includes(listeningState);
    if(spoken&&!read)stopMic();
    cancel();
    if(read)voice.hold();
    const owner=new AbortController();
    busy(owner);
    let next;
    try{
      next=await converse(dialog,text,{signal:owner.signal});
    }catch{
      if(pending!==owner)return;
      stopMic('Je n’ai pas pu préciser ce point. Reformulez-le ou revenez en arrière.');
      return;
    }
    if(pending!==owner||owner.signal.aborted||!active)return;
    busy(null);
    if(next.id==='stop'){
      input.value='';stopMic('Micro coupé. Vous pouvez continuer par écrit.');light(dialog.plan);return;
    }
    if(next.id==='ready'||next.id==='service'){
      resetDialog();
      if(next.plan)launch('',next.plan);
      else{
        choose();launch('',next.target);
        info.querySelector('a')?.focus({preventScroll:true});
      }
      if(read)voice.speak(lines[next.id],false,next);
      return;
    }
    if(next.id==='goal'){
      historyStack=[];turnText='';
    }else if(!next.retry&&!next.detour){
      historyStack.push({dialog,turnText});
      if(historyStack.length>5)historyStack.shift();
      turnText=text;
    }
    const repeated=dialog.retry&&next.retry;
    dialog=next;
    showQuestion();
    if(read&&!repeated&&dialog.id!=='goal')voice.speak(asSpeech(dialog,lines[dialog.retry?'retry':dialog.id]),true,dialog);
    else if(repeated)stopMic('Micro en pause. Choisissez une réponse ou reprenez la dictée.');
    else if(read){voice.stop();voice.listen();}
    else if(!pack.hidden)signal.textContent='Vous pouvez continuer par écrit.';
    if(!read&&document.activeElement!==input)title.focus({preventScroll:true});
  }
  $('.guide-timbre').onclick=()=>chooseVoice(voice);
  mic.onclick=()=>{
    if(listeningState==='listening'){voice.finish();return;}
    if(voice.playing()&&voice.conversation()){voice.skip();return;}
    if(!dialog)begin();
    input.blur();spoken=true;usedMic=true;voice.listen();
  };
  stop.onclick=()=>{stopMic();light(dialog?.plan);mic.focus({preventScroll:true});};
  $('.guide-advice').onclick=()=>respond('Un conseil ?');
  done.onclick=()=>respond('Voir mon parcours');
  $('.guide-prev').onclick=()=>{
    const previous=historyStack.pop();
    if(!previous)return;
    stopMic();dialog=previous.dialog;turnText=previous.turnText;showQuestion();
    title.focus({preventScroll:true});
  };
  $('.guide-refine').onclick=()=>{
    if(voice.playing()){stopMic();return;}
    begin(resumeBrief(plan)||refine(plan));title.focus({preventScroll:true});
    if(scrollY>0)window.scrollTo({top:0,behavior:'instant'});
  };
  function suspend(){
    if(pending||voice.conversation()||voice.playing()||!pack.hidden)stopMic();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
  window.addEventListener('pagehide',()=>{cancel();spoken=false;voice.dispose();});
  window.addEventListener('mica:open',suspend);
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-lab],.topbar a,.topbar button,.guide-course,.guide-forward,.guide-lab,.guide-download'))suspend();
  },true);
  // Le haut de la section suivante peut laisser une bande du radar sous la navigation.
  new IntersectionObserver(([view])=>{
    if(!view.isIntersecting&&voice.conversation())suspend();
  },{rootMargin:'-66px 0px 0px'}).observe($('.guide-pick'));
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!section.contains(e.target))suspend();
  });
  status('idle');
  function close(){
    if(!active)return;
    resetDialog();mode(false);
    input.value='';
    ++revision;
    plan=null;window.MCA.project=null;
    delete stage.dataset.pilot;
    highlight();
    home();focusStation(0);showPanel(false);
    if(location.hash==='#projet')history.replaceState(null,'',location.pathname+location.search);
  }
  function choose(){
    resetDialog();
    plan=null;window.MCA.project=null;
    stage.dataset.pilot='true';
    highlight();home();showPanel(false);focusStation(0);
    $('.guide-result').hidden=$('.guide-restart').hidden=true;
    $('.guide-pick').hidden=$('.guide-host').hidden=false;
    info.hidden=true;
    ++revision;
  }
  function open(){
    if(active)return;
    mode(true);choose();
    if(scrollY>0)window.scrollTo({top:0,behavior:'instant'});
  }
  function back(){
    if(plan||dialog){
      choose();window.scrollTo({top:0,behavior:'instant'});$('.guide-pick h2').focus({preventScroll:true});
    }else{
      close();byTool.focus({preventScroll:true});
    }
  }
  function frameStep(){
    // Sur téléphone, conserver autant du radar que possible au-dessus de la consigne.
    if(!matchMedia('(max-width:820px), (max-height:680px)').matches)return;
    const top=$('.guide-progress').getBoundingClientRect().top-80;
    const bottom=$('.guide-actions').getBoundingClientRect().bottom+14-innerHeight;
    const delta=top<0?top:Math.min(top,Math.max(0,bottom));
    if(Math.abs(delta)>2)window.scrollBy({top:delta,behavior:document.body.classList.contains('paused')?'instant':'auto'});
  }
  function display(index,focus){
    cursor=index;
    const step=plan.steps[index];
    const record=route[index];
    const {color}=stations[record];
    ++revision;
    select(record);focusStation(record);showPanel(true);
    window.MCA.project={steps:plan.steps.map(s=>s.tool),index,flags:plan.flags,title:step.title,action:step.action};
    card.style.setProperty('--ink-step',color);
    $('.guide-progress').querySelectorAll('button').forEach((el,j)=>{
      el.setAttribute('aria-pressed',String(j===index));
    });
    $('.guide-result h2').textContent=step.title+'.';
    $('.guide-action').textContent=step.action;
    $('.guide-tip p').textContent=step.prompt;
    $('.guide-copy').innerHTML=copyLabel(step);
    $('.guide-alert').textContent='';
    $('.guide-level').textContent=({start:'Premier essai guidé',challenge:'Défi avancé'})[plan.flags.level]||'';
    const end=cursor===route.length-1;
    const forward=$('.guide-forward'),lab=$('.guide-lab');
    forward.innerHTML=end?'Passer au labo'+icon('arrow'):'Étape suivante'+icon('arrow');
    delete forward.dataset.lab;
    if(end)forward.dataset.lab=step.lab;
    lab.hidden=end;lab.dataset.lab=step.lab;
    const course=$('.guide-course');
    course.href='formations/'+step.tool+'/';
    course.innerHTML='Formation '+step.name+icon('external');
    if(focus)$('.guide-result h2').focus({preventScroll:true});
    requestAnimationFrame(()=>{if(active&&plan)frameStep();});
  }
  function launch(text,suggestion=radarPlan(text)){
    if(!suggestion?.steps){
      info.hidden=false;
      info.replaceChildren();
      if(suggestion?.target){
        const jump=document.createElement('a');
        jump.href='#'+suggestion.target;
        jump.textContent=suggestion.label+' ↗';
        jump.onclick=()=>{
          close();
          if(/^s[1-5]$/.test(suggestion.target)){
            document.querySelector('#'+suggestion.target+' h3 button').click();
            requestAnimationFrame(()=>document.getElementById('services').scrollIntoView());
          }
        };
        info.append(jump);
      }else info.textContent=suggestion?.many?'Gardons trois outils au maximum. Par quelle tâche voulez-vous commencer ?':'Précisez une tâche, par exemple « résumer un PDF » ou « créer un visuel ».';
      return;
    }
    input.value='';
    plan=suggestion;brief($('.guide-final-brief'),plan.flags.brief);
    delete stage.dataset.pilot;
    $('.guide-result').hidden=$('.guide-restart').hidden=false;
    $('.guide-pick').hidden=$('.guide-host').hidden=true;
    highlight(plan.steps.map(step=>stations.findIndex(s=>s.slug===step.tool)));
    $('.guide-progress').innerHTML=plan.steps.map(({name},i)=>
      `<button type="button" data-step="${i}"><span>${i+1}</span> ${name.replace('Microsoft ','')}</button>`).join('');
    display(0,true);
  }
  function pick(i){
    const j=route.indexOf(i);
    if(dialog&&j>=0){
      const selected=(input.value&&previewPlan(dialog,input.value))||dialog.plan;
      if(selected){resetDialog();launch('',selected);if(j<selected.steps.length)display(j,true);return;}
    }
    if(j>=0&&plan){display(j,false);return;}
    // Une station hors du trajet ouvre la fiche habituelle.
    close();select(i);
  }
  byTool.onclick=()=>{if(active)close();else home();};
  byProject.onclick=()=>{if(!active)open();else if(plan||dialog)choose();$('.guide-pick h2').focus({preventScroll:true});};
  $('.guide-form').onsubmit=e=>{
    e.preventDefault();
    if(!input.value.trim()||pending)return;
    const value=input.value;
    if(!dialog&&isProject(value))begin();
    if(dialog)respond(value);else launch(value);
  };
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
      e.preventDefault();$('.guide-form').requestSubmit();
    }
  });
  input.oninput=()=>{fit();info.hidden=true;if(dialog){stopMic();preview(input.value);}};
  input.addEventListener('focus',()=>{if(dialog&&voice.conversation())stopMic();});
  $('.guide-examples').onclick=e=>{
    const button=e.target.closest('[data-example]');
    if(button)launch(examples[Number(button.dataset.example)][1]);
  };
  $('.guide-restart').onclick=back;
  $('.guide-progress').onclick=e=>{
    const button=e.target.closest('[data-step]');
    if(button)display(Number(button.dataset.step),false);
  };
  $('.guide-forward').onclick=e=>{
    // Le labo utilise une délégation de clics pour les boutons data-lab.
    if(cursor<route.length-1){
      e.stopPropagation();
      display(cursor+1,true);
    }
  };
  $('.guide-copy').onclick=async()=>{
    const version=++revision,copy=$('.guide-copy');
    const original=copyLabel(plan.steps[cursor]);
    const node=$('.guide-tip p');
    try{
      await navigator.clipboard.writeText(node.textContent);
      if(version!==revision)return;
      copy.innerHTML=icon('check')+'Copié';
    }catch{
      if(version!==revision)return;
      const selection=getSelection(),range=document.createRange();
      range.selectNodeContents(node);selection.removeAllRanges();selection.addRange(range);
      copy.textContent='Texte sélectionné, copiez-le';
    }
    setTimeout(()=>{if(version===revision)copy.innerHTML=original;},2100);
  };
  $('.guide-download').onclick=()=>{
    try{downloadPlan(plan.steps);$('.guide-alert').textContent='Fiche PDF prête, avec toutes les étapes.';}
    catch{$('.guide-alert').textContent='Impossible de créer la fiche. Vous pouvez copier chaque consigne.';}
  };
  // Le panneau de Mica peut passer la main au radar, sans données dans l’URL.
  window.MCA.showProject=state=>{
    if(!active)open();else choose();
    if(state.id==='ready'&&state.plan)launch('',state.plan);
    else begin(state);
    window.scrollTo({top:0,behavior:'instant'});
    (plan?$('.guide-result h2'):title).focus({preventScroll:true});
  };
  help.querySelector('.radar-modes').hidden=false;
  help.querySelectorAll('.desktop-hint,.touch-hint').forEach(el=>el.hidden=true);
  return {get on(){return active;},open,close,back,pick,focusStation};
}
