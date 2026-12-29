import {prepareFast} from './mica-rapide.js?v=souffle-1';
import {preference,configure,frenchVoices,voiceKey,speeds} from './mica-parole.js?v=souffle-1';
import {hasPack,installPack,forgetPack,packSize} from './mica-pack.js?v=continue-1';

export const voiceButton=`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 9v6m4-9v12m5-15v18m5-14v10m4-8v6"/></svg>Voix`;
const demo='Bonjour, moi c’est Mica. On prend un exemple ensemble ?';
const examples=[
  ['Joie','Avec plaisir !'],
  ['Douceur','On pourra y revenir.'],
  ['Curiosité','Vous voulez essayer ?'],
  ['Exemple','Vous voulez en savoir plus sur Mehmet ? Je peux vous présenter son parcours et ses activités.']
];
const exampleButton=([label,phrase])=>`<button type="button" class="tone-example" aria-pressed="false" aria-label="${label} · ${phrase}">
  <svg aria-hidden="true" viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><path d="M3 2L14 8 3 14Z"/></svg>${label}</button>`;
const mark=`<svg aria-hidden="true" viewBox="0 0 56 34" width="48" height="32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M3 15v4m5-9v14m5-18v22m5-17v12m5-19v26m5-23v20m5-14v8m5-12v16m5-21v26m5-19v12m5-8v4"/></svg>`;
const settings=`
  <header>${mark}<h2 id="timbre-title">La voix de Mica</h2>
    <button type="button" class="tone-close" aria-label="Fermer les réglages">×</button></header>
  <div class="tone-block">
    <div class="tone-modes" role="group" aria-label="Moteur de lecture">
      <button type="button" data-tone="auto">HD directe</button>
      <button type="button" data-tone="neural">HD continue</button>
      <button type="button" data-tone="device">Appareil</button>
    </div>
    <div class="tone-fast">
      <p>Écoutez les nuances de Mica ou écrivez votre propre phrase.</p>
      <div class="tone-examples" role="group" aria-label="Écouter les intonations de Mica">
        ${examples.slice(0,3).map(exampleButton).join('')}
      </div>
    </div>
    <div class="tone-device">
      <label for="tone-voice">Voix française</label>
      <select id="tone-voice"></select>
      <p class="tone-detail"></p>
    </div>
    <div class="tone-neural" hidden>
      <p>Pour une intonation plus fluide, ce mode calcule les phrases inédites sur l’appareil. Cela peut prendre plusieurs secondes.</p>
      <button type="button" class="tone-preview">Écouter avant de charger</button>
      <p class="tone-size">Le moteur gratuit occupe ${packSize} Mo dans ce navigateur. Une fois la page ouverte, il lit vos phrases hors connexion.</p>
      <progress hidden max="100" value="0" aria-label="Chargement de Mica HD"></progress>
      <button type="button" class="tone-remove" hidden>Retirer la voix de cet appareil</button>
    </div>
    <div class="tone-breath">
      <label><input id="tone-breaths" type="checkbox" role="switch">Respirations légères</label>
      ${exampleButton(examples[3])}
    </div>
      <div class="tone-custom" hidden>
        <label for="tone-sentence">Essayez une phrase à vous</label>
        <input id="tone-sentence" type="text" maxlength="96" spellcheck="false" autocomplete="off" autocorrect="off" value="Bonjour Léa ! Tu veux essayer ?">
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
  const sentence=el('#tone-sentence');
  const breaths=el('#tone-breaths');
  const buttons=[...panel.querySelectorAll('.tone-example')];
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
  let selected=mode||preference().mode,installed=false,checked=false,busy=null;
  function refresh(){
    const settings=preference(),neural=selected==='neural';
    for(const button of panel.querySelectorAll('[data-tone]')){
      button.setAttribute('aria-pressed',String(button.dataset.tone===selected));
      button.disabled=!!busy;
    }
    for(const button of panel.querySelectorAll('[data-speed]')){
      button.setAttribute('aria-pressed',String(button.dataset.speed===settings.speed));
      button.disabled=!!busy;
    }
    el('.tone-fast').hidden=selected!=='auto';
    el('.tone-device').hidden=selected!=='device';
    el('.tone-neural').hidden=!neural;
    el('.tone-size').hidden=installed;
    remove.hidden=!installed;
    el('.tone-custom').hidden=selected==='device'||(neural&&!installed);
    el('.tone-breath').hidden=el('.tone-custom').hidden;
    breaths.checked=settings.breaths;
    preview.hidden=installed||!!busy;
    bar.hidden=!busy;
    const available=!!(globalThis.caches&&globalThis.Worker&&globalThis.WebAssembly&&globalThis.TransformStream&&globalThis.AudioContext&&(installed||globalThis.DecompressionStream));
    if(neural&&!available)info.textContent='Ce navigateur ne permet pas de garder Mica HD. Utilisez la voix de l’appareil.';
    sample.disabled=neural?(!checked||!available):selected==='device'&&!select.options.length;
    sample.textContent=busy?'Annuler le chargement':voice.playing()?'Arrêter l’extrait':neural?(installed?'Écouter ma phrase':'Activer HD continue · '+packSize+' Mo'):selected==='auto'?'Écouter ma phrase':'Écouter un extrait';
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
      label.textContent='Lecture avec une voix française déjà présente sur cet appareil.';
    }else{
      label.textContent='Aucune voix française locale détectée. Les phrases courantes restent disponibles en HD directe.';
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
  breaths.onchange=()=>save({breaths:breaths.checked});
  for(const button of panel.querySelectorAll('[data-tone]')){
    button.onclick=()=>{
      selected=button.dataset.tone;
      if(selected!=='neural'||installed){
        save({mode:selected});
        if(selected!=='neural')voice.releaseVoice();
        if(selected!=='device')prepareFast(selected==='auto');
        if(selected==='neural')try{voice.prime();}catch{}
      }
      else{voice.stop();info.textContent='';refresh();}
    };
  }
  for(const button of panel.querySelectorAll('[data-speed]')){
    button.onclick=()=>save({speed:button.dataset.speed});
  }
  // Les trois essais utilisent les mêmes extraits que la conversation.
  // Un changement de ton n'efface jamais le texte en cours de rédaction.
  buttons.forEach((button,i)=>{
    button.onclick=()=>{
      if(button.getAttribute('aria-pressed')==='true')return voice.stop();
      voice.speak(examples[i][1]);
      if(voice.playing())button.setAttribute('aria-pressed','true');
    };
  });
  voice.watch((state,note)=>{
    if(!panel.open)return;
    if(state==='idle')for(const button of buttons)button.setAttribute('aria-pressed','false');
    const example=examples[buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')];
    const playing=example===examples[3]?(breaths.checked?'Avec respiration':'Sans respiration'):
      example?'« '+example[1]+' »':'Lecture sur cet appareil';
    info.textContent=note||(state==='loading'?'Je prépare l’extrait…':state==='speaking'?playing:'');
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
    if(selected==='neural'&&!installed){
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
        prepareFast();
        try{voice.prime();}catch{/* Un nouvel essai reste possible avec le bouton de lecture. */}
        info.textContent='HD continue est activée pour le chat et le radar.';
      }catch{
        if(panel.open)info.textContent=owner.signal.aborted?'Chargement annulé.':'Chargement impossible. Vérifiez la connexion et l’espace disponible.';
      }finally{busy=null;refresh();}
      return;
    }
    save({mode:selected});
    const custom=sentence.value.trim();
    if(selected!=='device'&&!custom){sentence.focus();info.textContent='Écrivez votre phrase à écouter.';return;}
    voice.speak(selected==='device'?demo:custom);
  };
  sentence.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();sample.click();}
  };
  sentence.oninput=()=>{if(voice.playing())voice.stop();};
  remove.onclick=async()=>{
    save({mode:'auto'});
    voice.releaseVoice();prepareFast(true);
    try{
      await forgetPack();
      installed=false;selected='auto';
      info.textContent='La voix Mica HD a été retirée du navigateur.';
    }catch{info.textContent='Suppression impossible. Vérifiez le stockage du navigateur.';}
    refresh();
  };
  panel.showModal();
  voices();
  hasPack().then(ready=>{
    if(!panel.open)return;
    installed=ready;checked=true;
    if(!ready&&preference().mode==='neural'){configure({mode:'auto'});selected='auto';prepareFast(true);}
    if(selected==='neural'&&installed){configure({mode:'neural'});prepareFast();try{voice.prime(false);}catch{}}
    refresh();
  });
}
