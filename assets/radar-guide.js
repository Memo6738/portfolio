import {radarPlan} from './mica-pathway.js?v=guide-1';
import {downloadPlan} from './fiche-projet.js?v=guide-1';

const previous='M20 12H4m7-7-7 7 7 7',arrow='M4 12h16m-7-7 7 7-7 7';
const paths={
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
    <p class="guide-host">${icon('mica')} Mica <span>Guide des formations</span></p>
  </div>
  <div class="guide-pick">
    <h2 tabindex="-1">Quel est votre <em>projet ?</em></h2>
    <p class="guide-intro">Choisissez un exemple ou décrivez une tâche. Je vous montre quels outils utiliser et dans quel ordre.</p>
    <form class="guide-form" autocomplete="off">
      <label class="spoken" for="goal">Votre projet en une phrase</label>
      <input id="goal" type="text" placeholder="Ex. Trier mes factures dans Excel" autocomplete="off" maxlength="200" enterkeyhint="go" required>
      <button type="submit" aria-label="Trouver les étapes de mon projet">${icon('send')}</button>
    </form>
    <div class="guide-response" role="status" hidden></div>
    <div class="guide-examples">${examples.map(([key,title],i)=>`<button type="button" data-example="${i}">${icon(key)}<span>${title}</span>${icon('arrow')}</button>`).join('')}</div>
    <p class="guide-local">Mica repère les mots-clés sur votre appareil.</p>
  </div>
  <div class="guide-result" hidden>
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
  const lines=stage.querySelector('.route-lines');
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
    lines.innerHTML=trace(route,stations.length);
  }
  function close(){
    if(!active)return;
    mode(false);
    input.value='';
    ++revision;
    plan=null;window.MCA.project=null;
    delete stage.dataset.pilot;
    highlight();
    home();focusStation(0);showPanel(false);
    if(location.hash==='#projet')history.replaceState(null,'',location.pathname+location.search);
  }
  function choose(){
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
    if(plan){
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
  function launch(text){
    const suggestion=radarPlan(text);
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
    plan=suggestion;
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
    if(j>=0){display(j,false);return;}
    // Une station hors du trajet ouvre la fiche habituelle.
    close();select(i);
  }
  byTool.onclick=()=>{if(active)close();else home();};
  byProject.onclick=()=>{if(!active)open();else if(plan)choose();$('.guide-pick h2').focus({preventScroll:true});};
  $('.guide-form').onsubmit=e=>{e.preventDefault();launch(input.value);};
  input.oninput=()=>{info.hidden=true;};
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
  help.querySelector('.radar-modes').hidden=false;
  help.querySelectorAll('.desktop-hint,.touch-hint').forEach(el=>el.hidden=true);
  return {get on(){return active;},open,close,back,pick,focusStation};
}
