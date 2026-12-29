import {preference,configure,frenchVoices,voiceKey,speeds} from './mica-parole.js?v=timbre-1';
import {hasPack,installPack,forgetPack,packSize} from './mica-pack.js?v=timbre-1';

export const voiceButton=`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 9v6m4-9v12m5-15v18m5-14v10m4-8v6"/></svg>Voix`;
const demo='Bonjour, moi c’est Mica. On prend un exemple ensemble ?';
const mark=`<svg aria-hidden="true" viewBox="0 0 56 34" width="48" height="32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M3 15v4m5-9v14m5-18v22m5-17v12m5-19v26m5-23v20m5-14v8m5-12v16m5-21v26m5-19v12m5-8v4"/></svg>`;
const settings=`
  <header>${mark}<h2 id="timbre-title">La voix de Mica</h2>
    <button type="button" class="tone-close" aria-label="Fermer les réglages">×</button></header>
  <div class="tone-block">
    <div class="tone-modes" role="group" aria-label="Moteur de lecture">
      <button type="button" data-tone="device">Cet appareil</button>
      <button type="button" data-tone="neural">Mica HD</button>
    </div>
    <div class="tone-device">
      <label for="tone-voice">Voix française</label>
      <select id="tone-voice"></select>
      <p class="tone-detail"></p>
    </div>
    <div class="tone-neural" hidden>
      <p>Une voix neuronale française, calculée ici. Sur certains téléphones, il faut patienter avant chaque phrase.</p>
      <button type="button" class="tone-preview">Écouter avant de charger</button>
      <p class="tone-size">Environ ${packSize} Mo à charger une fois et à garder dans ce navigateur.</p>
      <progress hidden max="100" value="0" aria-label="Chargement de Mica HD"></progress>
      <button type="button" class="tone-remove" hidden>Retirer la voix de cet appareil</button>
    </div>
    <fieldset><legend>Débit</legend>
      <div class="tone-modes">
        <button type="button" data-speed="calm">Posé</button>
        <button type="button" data-speed="normal">Naturel</button>
        <button type="button" data-speed="brisk">Rapide</button>
      </div>
    </fieldset>
  </div>
  <p class="tone-info" role="status"></p>
  <button type="button" class="tone-try">Écouter un extrait</button>
  <p class="tone-lock">Les textes et le son restent sur cet appareil.</p>`;

let active=false;
export function chooseVoice(voice,mode){
  if(active)return;
  active=true;
  voice.stop();
  const panel=document.createElement('dialog');
  panel.id='mica-timbre';
  panel.setAttribute('aria-labelledby','timbre-title');
  panel.innerHTML=settings;
  document.body.append(panel);
  const el=sel=>panel.querySelector(sel);
  const select=el('select'),info=el('.tone-info'),sample=el('.tone-try'),bar=el('progress');
  const remove=el('.tone-remove'),preview=el('.tone-preview');
  let clip;
  function endSample(){
    if(!clip)return;
    clip.onended=clip.onerror=null;
    clip.pause();
    clip=null;
    preview.textContent='Écouter avant de charger';
  }
  preview.onclick=async()=>{
    if(clip){endSample();return;}
    // Exemple fixe, sans micro ni phrase du visiteur dans la requête.
    const demo=clip=new Audio(new URL('./voix/extrait-mica-hd.wav',import.meta.url).href);
    demo.playbackRate=speeds[preference().speed];
    preview.textContent='Arrêter l’extrait';
    demo.onended=endSample;
    demo.onerror=()=>{
      if(demo!==clip)return;
      endSample();info.textContent='Extrait indisponible sur cet appareil.';
    };
    try{await demo.play();}catch{demo.onerror?.();}
  };
  const system=globalThis.speechSynthesis;
  let neural=(mode||preference().mode)==='neural',installed=false,checked=false,busy=null;
  function refresh(){
    const settings=preference();
    for(const button of panel.querySelectorAll('[data-tone]')){
      button.setAttribute('aria-pressed',String((button.dataset.tone==='neural')===neural));
      button.disabled=!!busy;
    }
    for(const button of panel.querySelectorAll('[data-speed]')){
      button.setAttribute('aria-pressed',String(button.dataset.speed===settings.speed));
      button.disabled=!!busy;
    }
    el('.tone-device').hidden=neural;
    el('.tone-neural').hidden=!neural;
    el('.tone-size').hidden=installed;
    remove.hidden=!installed;
    preview.hidden=installed||!!busy;
    bar.hidden=!busy;
    const available=!!(globalThis.caches&&globalThis.Worker&&globalThis.WebAssembly&&globalThis.TransformStream);
    if(neural&&!available)info.textContent='Ce navigateur ne permet pas de garder Mica HD. Utilisez la voix de l’appareil.';
    sample.disabled=neural?(!checked||!available):!select.options.length;
    sample.textContent=busy?'Annuler le chargement':voice.playing()?'Arrêter l’extrait':neural&&!installed?'Charger Mica HD · '+packSize+' Mo':'Écouter un extrait';
  }
  function voices(){
    const options=frenchVoices(system);
    select.replaceChildren();
    select.disabled=!options.length;
    const label=el('.tone-detail');
    if(options.length){
      if(options.length>1)select.add(new Option('Automatique · '+options[0].name,''));
      for(const v of options)select.add(new Option(v.name+' · '+v.lang,voiceKey(v)));
      if(options.some(v=>voiceKey(v)===preference().voice))select.value=preference().voice;
      label.textContent='Lecture locale avec les voix déjà disponibles, sans téléchargement.';
    }else{
      label.textContent='Aucune voix française locale détectée. Mica HD est disponible en option.';
    }
    refresh();
  }
  function save(changes){
    endSample();
    voice.stop();
    info.textContent='';
    configure(changes);
    refresh();
  }
  select.onchange=()=>save({mode:'device',voice:select.value});
  for(const button of panel.querySelectorAll('[data-tone]')){
    button.onclick=()=>{
      neural=button.dataset.tone==='neural';
      if(!neural||installed){
        save({mode:button.dataset.tone});
        if(!neural)voice.releaseVoice();
      }
      else{voice.stop();info.textContent='';refresh();}
    };
  }
  for(const button of panel.querySelectorAll('[data-speed]')){
    button.onclick=()=>save({speed:button.dataset.speed,mode:neural&&installed?'neural':'device'});
  }
  voice.watch((state,note)=>{
    if(!panel.open)return;
    info.textContent=note||(state==='loading'?'Je prépare l’extrait…':state==='speaking'?'Lecture sur cet appareil':'');
    refresh();
  });
  const visibility=()=>{if(document.hidden){endSample();voice.stop();}};
  document.addEventListener('visibilitychange',visibility);
  system?.addEventListener?.('voiceschanged',voices);
  el('.tone-close').onclick=()=>panel.close();
  panel.onclose=()=>{
    endSample();busy?.abort();
    voice.watch(null);voice.stop();
    document.removeEventListener('visibilitychange',visibility);
    system?.removeEventListener?.('voiceschanged',voices);
    panel.remove();
    active=false;
  };
  sample.onclick=async()=>{
    endSample();
    if(busy){busy.abort();return;}
    if(voice.playing()){voice.stop();return;}
    if(neural&&!installed){
      const owner=busy=new AbortController();
      bar.value=0;
      let last=-1;
      info.textContent='Chargement de la voix…';
      refresh();
      try{
        await installPack(owner.signal,value=>{
          if(value!==last){last=value;bar.value=value;info.textContent='Chargement de la voix · '+value+' %';}
        });
        if(!panel.open||owner.signal.aborted)return;
        installed=true;
        configure({mode:'neural'});
        try{voice.prime();}catch{/* Un nouvel essai reste possible avec le bouton de lecture. */}
        info.textContent='Mica HD est activée. Écoutez un essai produit sur cet appareil.';
      }catch{
        if(panel.open)info.textContent=owner.signal.aborted?'Chargement annulé.':'Chargement impossible. Vérifiez la connexion et l’espace disponible.';
      }finally{busy=null;refresh();}
      return;
    }
    save({mode:neural?'neural':'device'});
    voice.speak(demo,false,true);
  };
  remove.onclick=async()=>{
    save({mode:'device'});
    voice.releaseVoice();
    try{
      await forgetPack();
      installed=false;neural=false;
      info.textContent='La voix Mica HD a été retirée du navigateur.';
    }catch{info.textContent='Suppression impossible. Vérifiez le stockage du navigateur.';}
    refresh();
  };
  panel.showModal();
  voices();
  hasPack().then(ready=>{
    if(!panel.open)return;
    installed=ready;checked=true;
    if(!ready&&preference().mode==='neural')configure({mode:'device'});
    if(neural&&installed)configure({mode:'neural'});
    refresh();
  });
}
