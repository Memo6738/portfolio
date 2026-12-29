(() => {
  'use strict';
  const TOOLS = [
    ['ChatGPT', 'chatgpt', 'Rédiger, résumer'],
    ['Claude', 'claude', 'Analyser de longs documents'],
    ['Gemini', 'gemini', 'Chercher dans Google'],
    ['Mistral', 'mistral', 'L\'IA française'],
    ['Perplexity', 'perplexity', 'Veille sourcée'],
    ['Copilot', 'copilot', 'Word, Excel, Outlook'],
    ['n8n', 'n8n', 'Automatiser sans coder'],
  ];
  const NET = {
    internet: { t:'Internet', d:'Une coupure Internet empêche de joindre les services en ligne. Les appareils de votre réseau local peuvent encore communiquer entre eux.', p:[50, 11] },
    routeur: { t:'Routeur', d:'Il relie le réseau local à Internet. Quand vos fichiers partagés restent accessibles mais que personne ne peut ouvrir un site, on vérifie cette liaison.', p:[50, 31] },
    switch: { t:'Commutateur', d:'Il relie les appareils du réseau local. Pour envoyer une image de la caméra au serveur, il suffit ici de passer par le commutateur.', p:[50, 53] },
    serveur: { t:'Serveur', d:'Il héberge les fichiers et les applications partagés. Une panne peut donc toucher toute une équipe même si Internet fonctionne.', p:[17, 77] },
    poste: { t:'Poste', d:'Votre ordinateur passe par le commutateur pour joindre le serveur. Il passe aussi par le routeur pour accéder à Internet.', p:[50, 77] },
    camera: { t:'Caméra IP', d:'Elle envoie ses images par le réseau. Si elle seule ne répond plus, on contrôle son alimentation et son câble avant de toucher au routeur.', p:[83, 77] },
  };
  const NET_LINKS = [['internet', 'routeur'], ['routeur', 'switch'], ['switch', 'serveur'], ['switch', 'poste'], ['switch', 'camera']];
  const NET_PATH = k => ({
    internet:['poste','switch','routeur','internet'],routeur:['switch','routeur','internet'],
    switch:['poste','switch','serveur'],poste:['poste','switch','routeur','internet'],
    serveur:['poste','switch','serveur'],camera:['camera','switch','serveur']
  })[k];
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.MCA = {TOOLS,NET,NET_LINKS,NET_PATH,sel:'routeur',radarIndex:-1,paused:false};
  const {MCA} = window;
  /* son génératif (Web Audio) : vent, nappe grave, échos du radar ; coupé par défaut */
  const S = MCA.sfx = { on: false };
  function audioInit() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    const c = S.ctx = new AC(), out = S.out = c.createGain(), comp = c.createDynamicsCompressor();
    out.gain.value = 0; out.connect(comp); comp.connect(c.destination);
    const lfo = (f, g, to) => { const o = c.createOscillator(), k = c.createGain(); o.frequency.value = f; k.gain.value = g; o.connect(k); k.connect(to); o.start(); };
    const nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < nd.length; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; nd[i] = (b0 + b1 + b2 + w * .1848) * .18; }
    const src = c.createBufferSource(); src.buffer = nb; src.loop = true; src.start();
    const bp = S.bp = c.createBiquadFilter(), wg = S.wg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = .8; wg.gain.value = .35;
    src.connect(bp); bp.connect(wg); wg.connect(out); lfo(.07, 240, bp.frequency); lfo(.11, .18, wg.gain);
    const lp = S.lp = c.createBiquadFilter(), dg = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 1.5; dg.gain.value = .2; lp.connect(dg); dg.connect(out);
    [[55, .5, 'sine'], [82.4, .22, 'triangle'], [110.2, .16, 'sine'], [164.8, .07, 'triangle']].forEach(([f, g, ty], i) => { const o = c.createOscillator(), k = c.createGain(); o.type = ty; o.frequency.value = f; o.detune.value = (i - 1.5) * 6; k.gain.value = g; o.connect(k); k.connect(lp); o.start(); });
    const sh = S.sh = c.createGain(); sh.gain.value = 0; sh.connect(out);
    [659.3, 987.8, 1318.5].forEach((f, i) => { const o = c.createOscillator(), k = c.createGain(); o.frequency.value = f; k.gain.value = .03; lfo(.21 + i * .13, .025, k.gain); o.connect(k); k.connect(sh); o.start(); });
    const dl = S.dl = c.createDelay(1), fb = c.createGain(), df = c.createBiquadFilter(); dl.delayTime.value = .33; fb.gain.value = .36; df.type = 'lowpass'; df.frequency.value = 2600;
    dl.connect(df); df.connect(fb); fb.connect(dl); df.connect(out);
    return true;
  }
  function blip(f, v, dur, type = 'sine') {
    if (!S.on || !S.ctx) return;
    const c = S.ctx, t = c.currentTime + .01, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(S.out); g.connect(S.dl); o.start(t); o.stop(t + dur + .05);
  }
  const NOTES = [880, 1046.5, 1174.7, 1318.5, 1568, 1760, 2093];
  S.ping = (i, v) => blip(NOTES[i % 7], .1 * v, 1.8);
  S.tick = () => blip(2400, .025, .05, 'triangle');
  S.data = () => [0, 70, 140].forEach((d, k) => setTimeout(() => blip(1174.7 * (1 + k * .5), .05, .3, 'triangle'), d));
  S.mood = (cut, end, sp) => { if (!S.ctx) return; const t = S.ctx.currentTime; S.lp.frequency.setTargetAtTime(cut, t, .5); S.sh.gain.setTargetAtTime(end, t, .8); S.wg.gain.setTargetAtTime(.35 + sp * 1.3, t, .25); S.bp.frequency.setTargetAtTime(480 + sp * 900, t, .3); };
  function setSound(on) {
    if (on && !S.ctx && !audioInit()) return;
    S.on = on; const b = $('snd'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    const t = S.ctx.currentTime, gn = S.out.gain; (gn.cancelAndHoldAtTime || gn.cancelScheduledValues).call(gn, t); gn.setTargetAtTime(on ? .6 : 0, t, .35);
    if (on) S.ctx.resume(); else setTimeout(() => S.on || S.ctx.suspend(), 1600);
  }
  $('snd').addEventListener('click', () => setSound(!S.on));


  // Chaque formation propose un geste que l’on peut essayer en atelier.
  const lessons = [
    ['#76f5d6', 'Rédaction', 'Faire connaître un concert.',
      'Préparez une annonce, une invitation et un rappel. À chaque étape, vérifiez les dates et les tarifs avec le programme sous les yeux.'],
    ['#ffb48c', 'Analyse', 'Comparer deux offres.',
      'Placez les prestations, les prix et les délais dans un tableau. Retrouvez la source de chaque chiffre et signalez les informations manquantes.'],
    ['#a7b6ff', 'Image et texte', 'Passer d’une affiche à un programme.',
      'Extrayez les lieux et les horaires d’une affiche. Comparez le programme obtenu à l’original et repérez les lignes difficiles à lire.'],
    ['#ffbf6b', 'Explication', 'Simplifier une notice technique.',
      'Guidez un collègue pour installer une imprimante. Reformulez la notice en étapes courtes en conservant les avertissements du fabricant.'],
    ['#74e6ef', 'Recherche', 'Choisir un lieu pour un atelier.',
      'Comparez plusieurs lieux, puis vérifiez les capacités et les conditions d’accueil sur les sites des établissements.'],
    ['#8dc6ff', 'Bureautique', 'Organiser le suivi d’une réunion.',
      'Transformez les notes de réunion en liste de tâches. Vérifiez qui a accepté chaque action et quelles dates restent à confirmer.'],
    ['#ff9da9', 'Automatisation', 'Suivre les inscriptions à un atelier.',
      'Reliez un formulaire à un tableau de suivi. Testez le parcours avec des inscriptions fictives et vérifiez que les bonnes données arrivent.']
  ];
  const section = document.querySelector('#formations');
  const stage = section.querySelector('.radar-stage');
  const list = stage.querySelector('.radar-stations');
  const beam = stage.querySelector('.radar-beam');
  const slides = section.querySelector('.fp-slides');
  const link = section.querySelector('.formation-preview a');
  const tools = window.MCA.TOOLS;
  const count = tools.length;
  const twoDigits = n => String(n).padStart(2, '0');

  const marks = window.toolOutlines;
  let guide;
  let current = -1;
  let bearing = 0;
  let pending = 0, startX = 0, startY = 0;
  const cancelHover = () => {clearTimeout(pending); pending = 0;};
  const stations = tools.map(([name, slug], i) => {
    const [color, type, title, description] = lessons[i];
    const a = i / count * 2 * Math.PI;
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.className = 'radar-node';
    button.style.setProperty('--x', (50 + Math.sin(a) * 36) + '%');
    button.style.setProperty('--y', (50 - Math.cos(a) * 36) + '%');
    button.style.setProperty('--tint', color);
    button.setAttribute('aria-label', 'Découvrir la formation ' + name);
    button.setAttribute('aria-controls', 'formation-detail');
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `<span class="radar-lens"><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd">${marks[slug]}</svg></span><span class="radar-name">${name}</span>`;
    list.append(button);

    const slide = document.createElement('div');
    slide.className = 'fp-slide';
    slide.setAttribute('aria-hidden', 'true');
    slide.innerHTML = `<h3>${name}</h3>
      <p class="fp-type"><span aria-hidden="true">${twoDigits(i+1)} / ${twoDigits(count)}</span>${type}</p>
      <p class="fp-title">${title}</p><p class="fp-desc">${description}</p>`;
    slides.append(slide);

    // Traverser rapidement une pastille en allant vers le lien ne doit pas changer la fiche.
    button.addEventListener('pointermove', e => {
      if (guide?.on || e.pointerType === 'touch' || e.buttons || current === i) return;
      if (pending && Math.hypot(e.clientX-startX, e.clientY-startY) < 10) return;
      cancelHover();
      startX = e.clientX;
      startY = e.clientY;
      pending = setTimeout(() => select(i), 48);
    });
    button.addEventListener('pointerleave', cancelHover);
    button.addEventListener('pointercancel', cancelHover);
    button.addEventListener('focus', () => {if(!guide?.on)select(i);});
    button.addEventListener('click', () => guide?.on ? guide.pick(i) : select(i));
    button.addEventListener('keydown', e => {
      const destinations = { ArrowRight:i+1, ArrowDown:i+1, ArrowLeft:i-1, ArrowUp:i-1, Home:0, End:count-1 };
      if (!Object.hasOwn(destinations, e.key)) return;
      e.preventDefault();
      const next=(destinations[e.key]+count)%count;
      if(guide?.on)guide.focusStation(next);
      stations[next].button.focus({preventScroll:true});
    });
    return {button, slide, name, slug, color};
  });
  window.addEventListener('blur', cancelHover);
  window.addEventListener('scroll', cancelHover, {passive:true});

  function select(i) {
    cancelHover();
    if (i === current) return;
    if (current < 0) {
      stations[0].button.tabIndex=-1;
      showPanel(true);
      bearing = i*360/count;
    }
    if (current !== -1) {
      stations[current].button.tabIndex = -1;
      stations[current].button.setAttribute('aria-pressed','false');
      stations[current].slide.setAttribute('aria-hidden','true');
      // L’angle reste continu, y compris au passage de n8n à ChatGPT.
      let delta = i - current;
      if (Math.abs(delta) > count / 2) delta -= Math.sign(delta) * count;
      bearing += delta * 360 / count;

    }
    if (MCA.sfx?.on) MCA.sfx.ping(i,.38);
    const {button, slide, name, slug, color} = stations[i];
    button.tabIndex = 0;
    button.setAttribute('aria-pressed','true');
    slide.setAttribute('aria-hidden','false');
    current = MCA.radarIndex = i;
    stage.dataset.selected = String(i);
    stage.dataset.tool = slug;
    stage.querySelector('.radar-fallback').innerHTML=marks[slug];
    section.dataset.active = slug;
    stage.dataset.color = color;
    section.style.setProperty('--accent', color);
    beam.style.transform = 'rotate(' + bearing + 'deg)';
    link.href = 'formations/' + slug + '/';
    link.setAttribute('aria-label', 'Explorer la formation ' + name);
  }

  const profile = section.querySelector('.intro'), details = section.querySelector('.course-card');
  const smallScreen=matchMedia('(max-width:820px)');
  smallScreen.addEventListener('change',()=>showPanel(current>=0));
  function showPanel(open) {
    profile.inert = (open || !!guide?.on) && !smallScreen.matches;
    details.inert = !open || !!guide?.on;
    profile.setAttribute('aria-hidden',String(profile.inert));
    details.setAttribute('aria-hidden',String(details.inert));
  }
  function home() {
    cancelHover();
    if (current < 0) return;
    const {button,slide} = stations[current];
    button.setAttribute('aria-pressed','false');
    button.tabIndex=-1;
    slide.setAttribute('aria-hidden','true');
    current = MCA.radarIndex = -1;
    stage.dataset.selected = '-1';
    stage.dataset.tool = '';
    stage.querySelector('.radar-fallback').replaceChildren();
    stage.dataset.color = '#76f5d6';
    delete section.dataset.active;
    section.style.removeProperty('--accent');
    showPanel(false);
    stations[0].button.tabIndex=0;
  }
  stations[0].button.tabIndex=0;
  stage.dataset.selected='-1';
  const reset = () => { guide?.close(); home(); profile.querySelector('a').focus({preventScroll:true}); };
  section.querySelector('.back-profile').onclick=reset;
  section.addEventListener('keydown',e=>{ if(e.key==='Escape'){if(guide?.on)guide.back();else reset();} });
  document.querySelectorAll('a[href="#accueil"]').forEach(a=>a.addEventListener('click',()=>{guide?.close();home();}));
  function deepLink() {
    const key = location.hash.slice(1);
    const found = tools.findIndex(([,slug])=>slug===key);
    if(key==='projet'){guide?.open();window.scrollTo(0,0);return;}
    if(found>=0||['accueil','formations','radar'].includes(key))guide?.close();
    if (found >= 0) {select(found); window.scrollTo(0,0);}
    else if (key==='accueil') home();
    else if ((key==='formations'||key==='radar') && current<0) select(0);
    else if (/^s[1-5]$/.test(key)) {
      openService($(key));
      if(smallScreen.matches)$('services').scrollIntoView({behavior:'instant'});
    }
  }
  document.querySelector('a[href="#formations"]').addEventListener('click',()=>{guide?.close();select(current<0?0:current);});
  const pause = $('pause');
  pause.onclick=()=>{
    MCA.paused = !MCA.paused;
    pause.setAttribute('aria-pressed',String(MCA.paused));
    pause.setAttribute('aria-label',MCA.paused?'Relancer les animations':'Mettre les animations en pause');
    pause.querySelector('svg').innerHTML=MCA.paused?'<path d="M4 2L14 8 4 14Z" fill="currentColor"/>':'<path d="M5 3v10M11 3v10" stroke="currentColor" stroke-width="2"/>';
    document.body.classList.toggle('paused',MCA.paused);
  };
  const nav = document.querySelector('.mast'), menuButton=nav.querySelector('.hamburger');
  const menuLinks=[...nav.querySelectorAll('#menu a')];
  const currentSection=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const a=menuLinks.find(link=>link.hash==='#'+entry.target.id);
      if(!a)continue;
      if(entry.isIntersecting)a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
  },{rootMargin:'-42% 0px -52% 0px'});
  menuLinks.forEach(link=>currentSection.observe(document.getElementById(link.hash.slice(1))));
  function arrangeSound(){
    if(smallScreen.matches) $('menu').append($('snd'));
    else document.querySelector('.nav-contact').before($('snd'));
  }
  smallScreen.addEventListener('change',arrangeSound);
  arrangeSound();
  function menu(open) {
    nav.classList.toggle('menu-open',open);
    menuButton.setAttribute('aria-expanded',String(open));
  }
  menuButton.onclick=()=>menu(!nav.classList.contains('menu-open'));
  document.addEventListener('click',e=>{if(!menuButton.contains(e.target))menu(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('menu-open')){menu(false);menuButton.focus();}});
  const headerState = ()=> nav.classList.toggle('scrolled',scrollY>35);
  addEventListener('scroll',headerState,{passive:true});
  headerState();

  const services = [...document.querySelectorAll('.service')];
  const showroom = document.querySelector('.showroom');
  const spectrum=['#76f5d6','#ff939f','#76cfff','#c8aeff','#ffd17a'];
  MCA.service=0;
  function openService(item) {
    if(!item||!item.lastElementChild.hidden)return;
    for(const s of services) {
      const trigger=s.querySelector('h3 button');
      trigger.setAttribute('aria-expanded',String(s===item));
      trigger.setAttribute('aria-disabled',String(s===item));
      s.lastElementChild.hidden=s!==item;
    }
    MCA.service=services.indexOf(item);
    $('model-name').textContent=item.querySelector('strong').textContent;
    $('services').style.setProperty('--tone',spectrum[MCA.service]);
    if (MCA.sfx?.on) MCA.sfx.tick();
  }
  services.forEach((s,i)=>{
    const button=s.querySelector('h3 button');
    button.setAttribute('aria-disabled',String(!s.lastElementChild.hidden));
    button.onclick=()=>openService(s);
    button.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const next={ArrowDown:i+1,ArrowRight:i+1,ArrowUp:i-1,ArrowLeft:i-1,Home:0,End:services.length-1};
      if(!Object.hasOwn(next,e.key))return;
      e.preventDefault();
      const choice=services[(next[e.key]+services.length)%services.length];
      openService(choice);
      choice.querySelector('button').focus();
    };
  });
  const moveModel=step=>openService(services[(MCA.service+step+services.length)%services.length]);
  showroom.querySelector('.prev-model').onclick=()=>moveModel(-1);
  showroom.querySelector('.next-model').onclick=()=>moveModel(1);
  showroom.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();moveModel(e.key==='ArrowRight'?1:-1);
    }
  };
  $('core-toggle').onclick=()=>{
    MCA.coreExpanded=!MCA.coreExpanded;
    $('core-toggle').setAttribute('aria-pressed',String(MCA.coreExpanded));
    document.querySelector('.core-label').textContent=MCA.coreExpanded?'Réassembler':'Vue éclatée';
    if(MCA.sfx.on) MCA.sfx.data();
  };
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href="#contact"]');
    if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    // Mica remplit lui-même le formulaire quand il intercepte la navigation.
    if(e.defaultPrevented && !a.hasAttribute('data-service'))return;
    $('besoin').value=a.dataset.service||'';
    $('selected-service').textContent=$('besoin').value;
    $('selected-service').hidden=!$('besoin').value;
  });
  $('year').textContent = new Date().getFullYear();
  addEventListener('hashchange',deepLink);
  deepLink();
  import('./assets/radar-guide.js?v=guide-1').then(({connect})=>{
    guide=connect({section,stage,stations,select,home,showPanel,cancelHover});
    if(location.hash==='#projet')guide.open();
  }).catch(()=>{ /* Le radar classique reste utilisable si le guide ne se charge pas. */ });

  $('net-fallback').innerHTML=NET_LINKS.map(([a,b])=>{
    const [x,y]=NET[a].p,[u,v]=NET[b].p;
    return `<path d="M${x},${y} L${u},${v}"/>`;
  }).join('');
  /* réseau : boutons + fiche */
  const nodesEl = $('nodes');
  nodesEl.innerHTML = Object.entries(NET).map(([k, v]) => `<button class="net-node" style="--x:${v.p[0]}%;--y:${v.p[1]/.9}%" type="button" data-k="${k}">${v.t}</button>`).join('');
  nodesEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.k); });
  const routes={
    web:{name:'Ouvrir un site',path:['poste','switch','routeur','internet'],
      text:'Le poste envoie sa demande au commutateur. Le routeur la transmet ensuite vers Internet. Essayez de couper Internet pour voir où elle s’arrête.'},
    files:{name:'Lire un fichier',path:['poste','switch','serveur'],
      text:'Le fichier est sur le serveur de votre bureau. Ici, le poste et le serveur sont sur le même réseau local. Le commutateur suffit à les relier.'},
    video:{name:'Enregistrer la vidéo',path:['camera','switch','serveur'],
      text:'La caméra envoie ses images au serveur du bâtiment. Dans cet exemple, même sans Internet, l’enregistrement local continue.'}
  };
  MCA.route='web';
  const routeButtons=[...document.querySelectorAll('[data-route]')];
  const model=document.querySelector('.net-model');
  const diagnostic={
    internet:'Je compare deux appareils connectés au même réseau. Si tous les sites sont inaccessibles sur les deux, je vérifie ensuite si le serveur local répond encore.',
    routeur:'Je distingue les prises du réseau local de la liaison vers le fournisseur. Si le partage de fichiers fonctionne encore, je vérifie en priorité le voyant de cette liaison.',
    switch:'Je suis le câble de l’appareil jusqu’au port correspondant. Son voyant indique si le lien physique est établi. Il reste à vérifier que les données arrivent à destination.',
    serveur:'Si le partage ne s’ouvre plus, je vérifie si un autre poste rencontre le même problème. Une panne commune oriente le diagnostic vers le serveur ou le réseau.',
    poste:'Si seul ce poste est touché, je vérifie sa connexion, puis l’adresse qu’il a reçue. Une adresse commençant par 169.254 peut indiquer qu’il n’a pas obtenu de bail DHCP.',
    camera:'Un seul câble peut transporter les images et alimenter la caméra. En cas d’écran noir, je vérifie le lien et l’alimentation PoE au niveau du commutateur.'
  };
  function inspect(active){
    MCA.inspect=active?MCA.sel:'';
    model.classList.toggle('inspecting',active);
    nodesEl.hidden=active;
    $('offline').hidden=$('plan').hidden=active;
    $('inspect').setAttribute('aria-pressed',String(active));
    $('inspect').querySelector('span').textContent=active?'Retour au réseau':'Examiner';
    document.querySelector('.network-art .manip').textContent=active?
      'Glissez pour faire tourner l’appareil':'Sélectionnez un appareil ou glissez pour pivoter';
    if(active) {
      $('nt').textContent=NET[MCA.inspect].t+' en détail';
      $('nd').textContent=diagnostic[MCA.inspect];
      model.setAttribute('tabindex','0');
      model.setAttribute('aria-label',NET[MCA.inspect].t+' en 3D. Flèches haut et bas pour pivoter.');
    } else {
      if(MCA.sel){$('nt').textContent=NET[MCA.sel].t;$('nd').textContent=NET[MCA.sel].d;}
      model.removeAttribute('tabindex');
      model.removeAttribute('aria-label');
    }
    MCA.revision++;
  }
  $('inspect').onclick=()=>inspect(!MCA.inspect);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&MCA.inspect&&!document.body.classList.contains('xp-active')){
      inspect(false);$('inspect').focus({preventScroll:true});
    }
  });
  function describe(){
    if(MCA.inspect)inspect(false);
    $('inspect').hidden=!MCA.sel||$('fault').disabled;
    const example=routes[MCA.route];
    const path=example?example.path:NET_PATH(MCA.sel);
    const blocked=MCA.offline&&path.includes('internet');
    MCA.path=path;
    const visible=blocked?path.filter(k=>k!=='internet'):path;
    $('nk').textContent=visible.map(code=>NET[code].t).join(' → ')+(blocked?' × Internet':'');
    $('nt').textContent=example?example.name:NET[MCA.sel].t;
    $('nd').textContent=example&&blocked?'La demande arrive au routeur, mais la liaison Internet est coupée. Essayez maintenant le fichier partagé ou la vidéo IP.':
      example?(MCA.offline?'Internet coupé, liaison locale active. ':'')+example.text:NET[MCA.sel].d;
    nodesEl.querySelectorAll('button').forEach(b=>{
      const k=b.dataset.k;
      b.classList.toggle('on',MCA.sel===k);
      b.classList.toggle('path',visible.includes(k));
      b.setAttribute('aria-pressed',String(MCA.sel===k));
    });
    routeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.route===MCA.route)));
    $('reseau').classList.toggle('disconnected',!!MCA.offline);
    $('offline').setAttribute('aria-pressed',String(!!MCA.offline));
    $('offline').querySelector('span').textContent=MCA.offline?'Rétablir Internet':'Couper Internet';
    MCA.revision=(MCA.revision||0)+1;
  }
  function showRoute(key){
    MCA.route=key;MCA.sel='';describe();
  }
  routeButtons.forEach(b=>b.onclick=()=>showRoute(b.dataset.route));
  $('offline').onclick=()=>{
    MCA.offline=!MCA.offline;
    showRoute(MCA.route||'web');
  };
  $('plan').onclick=()=>{
    MCA.plan=!MCA.plan;
    $('plan').setAttribute('aria-pressed',String(MCA.plan));
    $('plan').querySelector('span').textContent=MCA.plan?'Vue 3D':'Vue en plan';
  };
  function pick(k) {
    if(!NET[k])return;
    MCA.sel=k;MCA.route='';describe();
    if (MCA.sfx && MCA.sfx.on) MCA.sfx.data();
    dispatchEvent(new CustomEvent('net:select', { detail: k }));
  }
  addEventListener('net:pick', e => pick(e.detail));
  /* défi panne : le visiteur cherche l'équipement en cause, puis la réparation se joue dans le réseau 3D */
  const SCEN = {
    camera: { q: 'L\'enregistreur n\'affiche plus l\'image de l\'entrée. Internet et les fichiers fonctionnent.', fix: [['k', 'ping caméra 192.168.1.40 … délai dépassé'], ['k', 'commutateur, port 7 : aucun lien'], ['w', 'alimentation PoE coupée → relance du port'], ['o', 'ping caméra … 2 ms ✓']] },
    serveur: { q: 'Plus personne n\'ouvre les fichiers partagés. Internet fonctionne partout.', fix: [['k', 'partage \\\\SERVEUR\\Docs inaccessible'], ['k', 'disque système plein à 98 %'], ['w', 'purge des journaux, redémarrage du service'], ['o', 'partage accessible ✓']] },
    poste: { q: 'Un seul ordinateur n\'a plus Internet. Les autres, oui.', fix: [['k', 'adresse 169.254.12.7 → aucun bail DHCP'], ['k', 'lien instable sur la prise murale'], ['w', 'câble remplacé, bail DHCP renouvelé'], ['o', 'ping 8.8.8.8 … 14 ms ✓']] },
    routeur: { q: 'Plus aucun appareil n\'a Internet, mais les fichiers partagés s\'ouvrent.', fix: [['k', 'passerelle 192.168.1.1 : lien WAN coupé'], ['k', 'synchronisation fibre perdue'], ['w', 'redémarrage de la box, contrôle de la fibre'], ['o', 'ping 8.8.8.8 … 11 ms ✓']] },
    switch: { q: 'Plus rien ne communique : ni Internet, ni fichiers, ni caméra.', fix: [['k', 'aucun équipement joignable'], ['k', 'commutateur : voyants éteints'], ['w', 'bloc d\'alimentation remplacé'], ['o', '24 ports actifs ✓']] },
  };
  const OK = { internet: 'le fournisseur d\'accès signale un service normal : la panne est chez vous.', routeur: 'synchronisé, Internet arrive jusqu\'à lui : ce n\'est pas lui.', switch: 'alimenté, ses voyants clignotent : il fonctionne.', serveur: 'allumé, ses services tournent : rien à signaler.', poste: 'bien configuré : on cherche ailleurs.', camera: 'alimentée, elle répond en local : elle fonctionne.' };
  const fBtn = $('fault'), logEl = $('log'); let quiz = null, fRun = 0;
  const line = (c, t) => { const li = document.createElement('span'); li.className = 'l' + c; li.textContent = t + '\n'; logEl.append(li); logEl.scrollTop = logEl.scrollHeight; };
  const fault = (k, s) => dispatchEvent(new CustomEvent('net:fault', { detail: { k, s } }));
  const wait = ms => new Promise(r => setTimeout(r, calm ? 60 : ms));
  fBtn.addEventListener('click', () => {
    const run = ++fRun, keys = Object.keys(SCEN).filter(k => !quiz || k !== quiz.k), k = keys[Math.random() * keys.length | 0];
    MCA.offline=false;showRoute('web');
    [...routeButtons,$('offline')].forEach(b=>b.disabled=true);
    quiz = { k, n: 0, run }; fault('', ''); logEl.innerHTML = '';
    line('k', 'Ticket : « ' + SCEN[k].q + ' »'); line('w', 'À vous : cliquez sur l\'équipement à vérifier.');
    fBtn.disabled = true; fBtn.textContent = 'Diagnostic en cours…'; document.body.classList.add('quiz');
    if (MCA.sfx && MCA.sfx.on) MCA.sfx.data();
  });
  addEventListener('net:select', async e => {
    const q = quiz, k = e.detail; if (!q || q.done || !NET[k]) return; q.n++;
    if (k !== q.k) { line('o', '✓ ' + NET[k].t + ' : ' + OK[k]); return; }
    q.done = true; document.body.classList.remove('quiz'); fault(k, 'down');
    line('k', '✗ ' + NET[k].t + ' : panne trouvée en ' + q.n + (q.n > 1 ? ' essais.' : ' essai.'));
    for (let i = 0; i < SCEN[k].fix.length; i++) {
      await wait(850); if (q.run !== fRun) return;
      const [c, t] = SCEN[k].fix[i]; line(c, '> ' + t); if (i === 2) fault(k, 'fix'); if (i === 3) fault(k, 'ok');
    }
    await wait(700); if (q.run !== fRun) return; line('o', 'La méthode : partir du symptôme, écarter ce qui fonctionne, isoler la panne.');
    await wait(2600); if (q.run !== fRun) return; fault('', ''); [...routeButtons,$('offline')].forEach(b=>b.disabled=false); fBtn.disabled = false; fBtn.textContent = 'Nouveau ticket'; $('inspect').hidden=!MCA.sel;
  });
  showRoute('web');


})();
