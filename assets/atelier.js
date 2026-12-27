import {cases,start,act,describe} from './labo-cas.js?v=labo-1';

const progress = document.createElement('div'); progress.className = 'xp-progress'; progress.ariaHidden = 'true'; document.body.append(progress);
let queued = false;
const update = () => { const max = document.documentElement.scrollHeight - innerHeight; progress.style.width = (max > 0 ? Math.min(100, scrollY / max * 100) : 0) + '%'; queued = false; };

addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, {passive:true}); addEventListener('resize', update); update();
const paths={
  prompt:'M12 3 14.5 9.5 21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM19 2v5m-2.5-2.5h5',
  workflow:'M3 9h6v6H3zM15 3h6v6h-6zM15 15h6v6h-6zM9 12h1q2 0 2-3t3-3m-6 6h1q2 0 2 3t3 3',
  network:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  marketing:'M4 10h5l11-6v16L9 14H4zM9 10v4m-3 0 2 6h3l-2-6',
  quiz:'M4 4h16v13H9l-5 4V4ZM8 10l3 3 5-6',
  check:'m4 12 5 5L20 6',close:'M5 5l14 14M19 5 5 19',arrow:'M3 12h17m-7-7 7 7-7 7',
  copy:'M8 8h12v13H8zM15 8V3H3v12h5',reset:'M4 11a8 8 0 1 1 2 7M4 4v7h7',
  pause:'M8 5v14m8-14v14',play:'M7 4v16l12-8L7 4Z',external:'M5 19 19 5M6 5h13v13',
  mica:'M12 2v4M4 6h16a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2zM8 10v3m8-3v3m-6 3h4'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const dialog=document.createElement('dialog');
dialog.className='xp-dialog';
dialog.setAttribute('aria-labelledby','xp-title');
dialog.innerHTML=`
  <div class="xp-top">
    <div class="xp-brand"><b>MCA</b><span id="xp-title">Le laboratoire</span></div>
    <div class="xp-score" aria-live="polite"></div>
    <button class="xp-pause" type="button"></button>
    <button class="xp-close" type="button" aria-label="Fermer le laboratoire"><span>Fermer</span>${icon('close')}</button>
  </div>
  <div class="xp-shell">
    <div class="xp-tabs" role="tablist" aria-label="Expériences du laboratoire">
      ${cases.map(c=>`<button type="button" role="tab" id="xp-tab-${c.id}" data-mode="${c.id}" aria-controls="xp-case" style="--tab:${c.color}">${icon(c.id)}<span>${c.label}</span><small>${c.short}</small></button>`).join('')}
    </div>
    <div id="xp-case" role="tabpanel">
      <div class="xp-intro">
        <p class="xp-meta">Atelier de poterie <span>Cas fictif</span></p>
        <h2 tabindex="-1"></h2>
        <p class="xp-lead"></p>
      </div>
      <div class="xp-stage">
        <div class="xp-orbit" aria-hidden="true"></div>
        <canvas aria-hidden="true"></canvas>
        <div class="xp-turn" aria-label="Manipuler l’objet en 3D" role="group">
          <button type="button" aria-label="Tourner l’objet vers la gauche" data-turn="-1">←</button>
          <span>Tourner l’objet</span>
          <button type="button" aria-label="Tourner l’objet vers la droite" data-turn="1">→</button>
        </div>
        <div class="xp-fallback" aria-hidden="true">${icon('mica')}</div>
      </div>
      <div class="xp-exercise">
        <div class="xp-question"><h3 id="xp-task"></h3><span></span></div>
        <div class="xp-choices" role="group" aria-labelledby="xp-task"></div>
        <div class="xp-guide"><strong>${icon('mica')} Mica</strong><p id="xp-feedback"></p></div>
        <div class="xp-actions">
          <button type="button" class="xp-next" hidden></button>
          <button type="button" class="xp-ask">Parler à Mica ${icon('arrow')}</button>
          <button type="button" class="xp-reset" title="Recommencer cet exercice" aria-label="Recommencer cet exercice">${icon('reset')}</button>
        </div>
      </div>
      <div class="xp-output">
        <div class="xp-output-head"><h3></h3><button type="button" id="xp-compare"></button></div>
        <p id="xp-built"></p><p class="xp-flag"></p>
        <details id="xp-prompt-detail"><summary>Voir la consigne</summary><p></p></details>
        <button type="button" id="xp-copy"></button>
        <button type="button" id="xp-test" hidden></button>
      </div>
      <div class="spoken" role="status" id="xp-live"></div>
    </div>
    <div class="xp-recap" hidden><h3>Vos cinq exercices sont terminés.</h3><p></p></div>
    <div class="xp-bottom">
      <button type="button" id="xp-network-open" hidden>Explorer le réseau 3D ${icon('external')}</button>
      <span>Simulation locale. Vos choix restent sur cet appareil.</span>
      <a href="#contact" id="xp-book"></a>
    </div>
  </div>`;
document.body.append(dialog);
const $=q=>dialog.querySelector(q);
const tabs=[...dialog.querySelectorAll('[data-mode]')];
const historyById=new Map(cases.map(c=>[c.id,start()]));
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let current=cases[0],opener=null,scene=null,loading=false,paused=false,action='',copyVersion=0,afterClose=null;
let rememberedTop=0;
const invitations={prompt:'Améliorer la consigne',workflow:'Automatiser le suivi',network:'Tester le réseau',marketing:'Préparer la campagne',quiz:'Passer le quiz'};
const read=()=>historyById.get(current.id);
const doneCount=()=>cases.filter(c=>historyById.get(c.id).done).length;
const firstPending=()=>cases.find(c=>!historyById.get(c.id).done);
const isCalm=()=>paused||reduced.matches||Boolean(window.MCA?.paused);

function advice(c){
  const s=historyById.get(c.id);
  if(!s.done){
    if(c.id==='prompt')return 'Dans votre invitation, je vérifierais d’abord '+['le public visé','le lieu et l’heure','la façon de réserver','le prix annoncé'][[0,1,2,3].find(i=>!s.picked.includes(i))]+'. '+(s.note||c.tip);
    if(c.id==='network')return s.step||s.review?'On a isolé un défaut de connexion côté caméra. Après la réparation, vérifiez l’image en direct, puis contrôlez l’enregistrement.':'Internet fonctionne sur le poste. Je commencerais par le câble et les voyants de la caméra avant de modifier les réglages.';
    if(c.id==='marketing')return (s.note||c.tip)+' Faites relire le brouillon à une personne qui ne connaît pas l’atelier. Sait-elle comment réserver ?';
    if(c.id==='quiz')return ['Retirez les informations que vous ne pouvez pas confirmer. Pour le prix, le mieux est de demander à l’artisan.','Pour tester une relance, inventez un nom et une situation. Gardez les fiches des participants en dehors du test.','Le programme signé indique 14 h. Comparez chaque chiffre à la source avant de publier.'][s.step];
    return (s.note||c.tip)+' Le numéro d’inscription sert de repère pour distinguer une nouvelle demande d’un doublon.';
  }
  if(c.id==='marketing')return (s.picked[1]?'Pour votre e-mail, testez deux objets différents. ':'Pour Instagram, montrez le bol dès la première image. ')+s.note;
  if(c.id==='quiz'&&s.misses.length)return describe(c.id,s).output+' '+c.advice;
  return c.advice;
}
function recap(){
  const practice=cases.filter(c=>historyById.get(c.id).misses.length);
  if(!practice.length)return 'Vous avez terminé le parcours sans erreur dans le diagnostic, le scénario et le quiz. Pour aller plus loin, adaptez la consigne à une autre activité et faites relire le résultat.';
  return 'Vous avez corrigé vos réponses en cours de route. '+practice.map(c=>({workflow:'Pour les inscriptions, filtrez avant de créer la fiche.',network:'Pour le réseau, isolez la liaison en panne avant de redémarrer les appareils.',quiz:describe('quiz',historyById.get('quiz')).output}[c.id])).join(' ');
}
function drawScene(){
  const s=read(),view=describe(current.id,s);
  const calm=isCalm();
  const button=$('.xp-pause');
  button.innerHTML=icon(calm?'play':'pause');
  button.setAttribute('aria-label',calm?'Relancer les animations':'Mettre les animations en pause');
  button.hidden=reduced.matches||Boolean(window.MCA?.paused)||!scene;
  scene?.update(current.id,current.color,view.progress,s.wrong>=0,s.done,calm);
}
async function loadStage(){
  if(loading||scene)return;
  loading=true;
  try{
    const {createLab}=await import('./labo-3d.js?v=labo-1');
    scene=createLab($('.xp-stage'));
    if(dialog.open)drawScene();
  }catch{
    // L’illustration statique conserve l’accès à tous les exercices sans WebGL.
    $('.xp-stage').classList.remove('ready');
  }
}
function option(o){
  const wrong=read().wrong===o.key;
  const mark=wrong?icon('close'):o.order|| (o.on?icon('check'):'');
  return `<button type="button" class="xp-choice${wrong?' missed':''}" data-choice="${o.key}" aria-pressed="${Boolean(o.on)}"${o.locked?' aria-disabled="true"':''}>
    <i aria-hidden="true">${mark}</i><span>${o.name}</span>${o.detail?`<small>${o.detail}</small>`:''}</button>`;
}
function render(announce=false){
  const s=read(),v=describe(current.id,s);
  const done=doneCount(),id=current.id;
  const focused=document.activeElement?.dataset.choice;
  dialog.dataset.mode=id;
  dialog.style.setProperty('--tone',current.color);
  tabs.forEach((tab,i)=>{
    const c=cases[i],on=c===current,ok=historyById.get(c.id).done;
    tab.tabIndex=on?0:-1;
    tab.classList.toggle('completed',ok);
    tab.setAttribute('aria-selected',String(on));
    tab.setAttribute('aria-label',c.label+(ok?', terminé':''));
  });
  $('#xp-case').setAttribute('aria-labelledby','xp-tab-'+id);
  $('.xp-score').innerHTML=`<span>Exercices terminés</span> ${done} / 5`;
  $('h2').textContent=current.title;
  $('.xp-lead').textContent=current.lead;
  $('#xp-task').textContent=v.question;
  $('.xp-question span').textContent=v.progress+' / '+v.total;
  $('.xp-choices').innerHTML=v.groups?v.groups.map(g=>`<div role="group" aria-label="${g.label}"><span>${g.label}</span>${g.items.map(option).join('')}</div>`).join(''):v.items.map(option).join('');
  if(focused!=null)$('[data-choice="'+focused+'"]')?.focus({preventScroll:true});
  $('.xp-output h3').textContent=v.heading;
  $('#xp-built').textContent=v.output;
  $('.xp-flag').textContent=v.flag;
  $('#xp-compare').hidden=!v.compare;
  $('#xp-compare').textContent=s.before?'Voir la version actuelle':'Voir avant';
  $('#xp-compare').setAttribute('aria-pressed',String(s.before));
  $('#xp-test').hidden=!v.test;
  $('#xp-test').textContent=v.test||'';
  $('#xp-prompt-detail').hidden=id!=='prompt'&&!v.draft;
  $('#xp-prompt-detail summary').textContent=v.draft?'Voir le brouillon':'Voir la consigne';
  $('#xp-prompt-detail p').textContent=v.copy||v.draft||'';
  $('#xp-copy').hidden=!v.copy;
  $('#xp-copy').innerHTML=icon('copy')+(v.copyLabel||'');
  copyVersion++;
  const note=s.note||current.tip;
  $('#xp-feedback').textContent=note;
  $('.xp-guide').classList.toggle('retry',s.wrong>=0);
  $('.xp-guide').classList.toggle('success',s.done);
  const next=firstPending();
  const primary=v.primary||(s.done&&next?['next',invitations[next.id]]:null);
  action=primary?.[0]||'';
  $('.xp-next').hidden=!primary;
  $('.xp-next').id=action==='run'?'xp-run':'xp-advance';
  $('.xp-next').innerHTML=primary?primary[1]+icon('arrow'):'';
  $('.xp-ask').innerHTML=(done===5?'Mon bilan avec Mica':'Parler à Mica')+icon('arrow');
  $('.xp-recap').hidden=done!==5;
  if(done===5)$('.xp-recap p').textContent=recap();
  $('#xp-network-open').hidden=id!=='network';
  const link=document.querySelector('#s'+current.service+' .request-link');
  $('#xp-book').dataset.service=link.dataset.service;
  $('#xp-book').innerHTML=link.textContent.replace('↗','').trim()+icon('external');
  $('#xp-live').textContent=announce?[s.done?'Exercice terminé.':'',note,v.output,done===5?'Les cinq exercices sont terminés.':''].join(' '):'';
  drawScene();
}
function choose(c,focus=false){
  current=c;
  $('#xp-prompt-detail').open=false;
  render();
  dialog.scrollTop=0;
  if(focus)$('#xp-case h2').focus({preventScroll:true});
}
function respond(key){
  const s=read();
  act(current.id,s,key);
  render(true);
  if(key==='advance'){
    $('#xp-task').tabIndex=-1;
    $('#xp-task').focus({preventScroll:true});
    $('#xp-task').scrollIntoView({block:'nearest'});
  }else if((s.done||s.review)&&matchMedia('(max-width:880px)').matches&&key!=='compare'&&key!=='test'){
    const box=$('.xp-actions').getBoundingClientRect();
    const top=$('#xp-task').getBoundingClientRect().top-74;
    const dy=Math.min(top,box.bottom-dialog.clientHeight+18);
    if(dy>0)dialog.scrollBy({top:dy,behavior:isCalm()?'instant':'smooth'});
  }
}
$('.xp-choices').addEventListener('click',e=>{
  const btn=e.target.closest('[data-choice]');
  if(btn&&btn.getAttribute('aria-disabled')!=='true')respond(Number(btn.dataset.choice));
});
$('.xp-next').onclick=()=>{
  if(action==='next')choose(firstPending(),true);
  else if(action)respond(action);
};
$('.xp-reset').onclick=()=>{historyById.set(current.id,start());choose(current,true);};
$('#xp-compare').onclick=()=>respond('compare');
$('#xp-test').onclick=()=>respond('test');
$('#xp-copy').onclick=async()=>{
  const text=describe(current.id,read()).copy;
  if(!text)return;
  const seq=++copyVersion;
  try{
    await navigator.clipboard.writeText(text);
    if(seq!==copyVersion)return;
    $('#xp-copy').textContent='Copié ✓';
  }catch{
    if(seq!==copyVersion)return;
    const prompt=current.id==='prompt';
    if(prompt)$('#xp-prompt-detail').open=true;
    const range=document.createRange(),selection=getSelection();
    range.selectNodeContents($(prompt?'#xp-prompt-detail p':'#xp-built'));
    selection.removeAllRanges();selection.addRange(range);
    $('#xp-copy').textContent='Texte sélectionné, copiez-le';
  }
  setTimeout(()=>{if(copyVersion===seq)$('#xp-copy').innerHTML=icon('copy')+describe(current.id,read()).copyLabel;},2200);
};
tabs.forEach((tab,i)=>{
  tab.onclick=()=>choose(cases[i]);
  tab.onkeydown=e=>{
    const jump={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:4};
    if(!Object.hasOwn(jump,e.key))return;
    e.preventDefault();
    const j=(jump[e.key]+tabs.length)%tabs.length;
    choose(cases[j]);tabs[j].focus({preventScroll:true});
  };
});
$('.xp-turn').addEventListener('click',e=>{
  const button=e.target.closest('[data-turn]');
  if(button)scene?.turn(Number(button.dataset.turn));
});
$('.xp-pause').onclick=()=>{paused=!paused;drawScene();};
reduced.addEventListener('change',()=>{if(dialog.open)drawScene();});
function open(id,source,resume=false){
  if(dialog.open)return;
  opener=source;
  document.body.classList.add('xp-active');
  dialog.showModal();
  choose(cases.find(c=>c.id===id)||cases[0]);
  if(resume)dialog.scrollTop=rememberedTop;
  tabs[cases.indexOf(current)].focus({preventScroll:true});
  loadStage();
}
function leave(callback){
  rememberedTop=dialog.scrollTop;
  afterClose=callback;
  dialog.close();
}
dialog.addEventListener('close',()=>{
  scene?.stop();
  document.body.classList.remove('xp-active');
  const callback=afterClose;
  afterClose=null;
  if(callback)callback();
  else (opener||document.querySelector('.try-workshop'))?.focus({preventScroll:true});
  if(location.hash==='#labo')history.replaceState(null,'',location.pathname+location.search);
});
$('.xp-close').onclick=()=>leave();
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-lab]');
  if(btn)open(btn.dataset.lab,btn);
});
function navigate(id){
  document.getElementById(id).scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
  const el=document.querySelector('#'+id+' h2');
  if(el){el.tabIndex=-1;el.focus({preventScroll:true});}
}
$('#xp-network-open').onclick=()=>leave(()=>{
  dispatchEvent(new CustomEvent('net:pick',{detail:'camera'}));navigate('reseau');
});
$('#xp-book').onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();leave(()=>navigate('contact'));
};
$('.xp-ask').onclick=()=>{
  const all=doneCount()===5;
  const c=all?cases.find(c=>historyById.get(c.id).misses.length)||current:current;
  const text=all?recap():advice(c);
  if(!window.MCA?.labCoach){
    $('#xp-feedback').textContent=text;
    return;
  }
  leave(()=>window.MCA.labCoach(c.key,text,()=>open(current.id,opener,true)));
};
function linked(){if(location.hash==='#labo')open('prompt',document.querySelector('.try-workshop'));}
window.addEventListener('hashchange',linked);
linked();
