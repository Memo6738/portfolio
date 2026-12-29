import {prepareFast,instantAudio} from './mica-rapide.js?v=souffle-1';
import {contour,frameAt,delivery} from './mica-expression.js?v=souffle-1';
import {breathe,silence,spacing} from './mica-souffle.js?v=souffle-1';
import {preference,speeds,frenchVoices,voiceKey,mouthTrack,speechPlan} from './mica-parole.js?v=souffle-1';
// Aucun flux vocal ne quitte le navigateur. Le modèle français est chargé à la demande.
const asset=path=>new URL(path,import.meta.url).href;
const clamp=x=>Math.min(1,Math.max(0,x));
let library;
if(globalThis.document&&globalThis.AudioContext){
  const loadVoice=()=>{if(preference().mode!=='device')prepareFast(true);};
  loadVoice();
  globalThis.addEventListener?.('online',loadVoice);
}
async function loadEngine(){
  if(!window.Vosk){
    if(!library)library=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=asset('./vendor/vosk-0.0.8.js');
      script.onload=resolve;
      script.onerror=()=>{library=null;script.remove();reject(new Error('vosk'));};
      document.head.append(script);
    });
    await library;
  }
}
// Orthographe des noms propres fréquemment dictés en français.
function formatQuestion(text){
  const words=text.trim().replace(/\bmika\b/gi,'Mica').replace(/\bmehmet\b/gi,'Mehmet')
    .replace(/\b(propose|fait|contacter|joindre|appeler|formation de|avec|qui est|travaille) m['’]aimait\b/gi,'$1 Mehmet')
    .replace(/\b(?:t?chats?|chattes?) (?:j['’]ai|gé|g) ?(?:p|pé) ?(?:t|té)(?!\p{L})/giu,'ChatGPT')
    .replace(/\b(?:haine|n|enne) (?:huit|8) (?:haine|n|enne)\b/gi,'n8n')
    .replace(/\b(?:une |en )?huitaine(?! de\b)\b/gi,'n8n')
    .replace(/\bquels sont les formations\b/gi,'quelles sont les formations')
    .replace(/\bco ?pilote?\b/gi,'Copilot').replace(/\bperplexité(?!\p{L})/giu,'Perplexity')
    .replace(/\b(?:j[ée]mini|gemini)\b/gi,'Gemini').replace(/\bclaude\b/gi,'Claude')
    .replace(/\bmistral\b/gi,'Mistral').replace(/\b(?:i a|ia)\b/gi,'IA');
  return words.charAt(0).toUpperCase()+words.slice(1);
}
// Hauteur, largeur et courbure. Les repères proviennent des durées de chaque
// phonème, et la puissance du signal règle l'ouverture entre deux repères.
const shapes=[[0,.56,.09],[0,.47,.02],[.07,.5,.015],[.28,.32,.01],
  [.15,.78,.065],[.34,.68,.045],[.09,.58,.035],[.21,.53,.025]];
function articulation(clip,elapsed){
  const {time,smile,lift,volume=1}=clip.envelope?frameAt(clip.envelope,elapsed):{time:elapsed*clip.rate,smile:0};
  const {marks,buffer,samples}=clip,ms=time*1000+28;
  let index=clip.index;
  while(index+2<marks.length&&marks[index+2]<=ms)index+=2;
  clip.index=index;
  const from=shapes[marks[index+1]],to=shapes[marks[index+3]]||from;
  const mix=clamp(1-((marks[index+2]??Infinity)-ms)/46);
  const shape=n=>from[n]+(to[n]-from[n])*mix;
  const start=Math.max(0,Math.floor((time-.008)*buffer.sampleRate));
  const end=Math.min(samples.length,start+Math.floor(.032*buffer.sampleRate));
  let sum=0;
  for(let i=start;i<end;i+=4)sum+=samples[i]*samples[i];
  const level=clamp(Math.sqrt(4*sum/Math.max(1,end-start))*6*volume);
  const active=clamp(level*10);
  return {talk:1,level,open:shape(0)*(.63+.45*level)*active,
    width:shape(1),curve:shape(2)*active+.09*(1-active)+smile,
    question:lift??(clip.question?clamp((time-buffer.duration+.85)*1.8):0)};
}

const device=globalThis.navigator||{};
export const mobile=!!(device.userAgentData?.mobile||/Android|iPhone|iPad|iPod|Mobile/i.test(device.userAgent)||
  (device.maxTouchPoints>1&&/Macintosh|Linux/.test(device.userAgent)));
// Le radar et la discussion se relaient sur une seule copie du modèle en mémoire.
let synth,expire,owner,renderId=0;
function releaseVoice(){
  clearTimeout(expire);
  synth?.terminate();synth=null;owner=null;
}
function retireVoice(){
  // Garder le lecteur chargé si la connexion a été coupée pendant la visite.
  if(globalThis.navigator?.onLine===false){expire=setTimeout(retireVoice,60000);return;}
  releaseVoice();
}
function prime(warm=true){
  if(preference().mode!=='neural'||owner)return;
  clearTimeout(expire);
  if(!synth){
    synth=new Worker(asset('./mica-synth.js?v=souffle-1'),{type:'module'});
    synth.onerror=()=>releaseVoice();
    synth.onmessage=({data})=>{if(data.error)releaseVoice();};
  }
  // Précharger le code à l'ouverture, puis décompresser sur l'appareil au premier geste vocal.
  if(warm){
    synth.postMessage({warm:true});
    expire=setTimeout(retireVoice,240000);
  }
}
if(globalThis.document&&globalThis.Worker&&preference().mode==='neural'){
  try{prime(false);}catch{}
}

export function createVoice({change,partial,submit,optional,retry,guided=false}){
  let audio,worklet,model,retire,seq=0,state='idle',clips=[],abort,meter=0;
  let session=false,resumeTimer,breath,movement,watch;
  let lastPartial='',recorder,stream,processor,source,deadline,finishTimer,turnLimit,micLevel=0;
  const captureStates=['engine','permission','listening','final'];
  const capturing=()=>captureStates.includes(state);
  const playing=()=>state==='speaking'||state==='loading';
  function set(key,note=''){
    state=key;change(key,note);watch?.(key,note);
  }
  function prepare(){
    if(preference().mode==='auto'&&device.onLine!==false)prepareFast(true);
    if(preference().mode==='neural'&&!owner)try{prime();}catch{}
    if(!audio||audio.state==='closed'){
      audio=new AudioContext();
      worklet=null;
    }
    if(audio.state!=='running')audio.resume().catch(()=>{});
    return audio;
  }
  function releaseMic(keep=false){
    clearTimeout(deadline);clearTimeout(turnLimit);
    if(processor){
      if(processor.port){processor.port.onmessage=null;processor.port.close();}
      else processor.onaudioprocess=null;
      processor.disconnect();processor=null;
    }
    source?.disconnect();source=null;
    // Une seule autorisation par conversation. Couper la piste et débrancher le
    // traitement pendant la réponse pour ne jamais transcrire la voix de Mica.
    stream?.getTracks().forEach(track=>{
      if(keep)track.enabled=false;
      else{track.onended=null;track.stop();}
    });
    if(!keep)stream=null;
    micLevel=0;
  }
  function disposeModel(){
    clearTimeout(retire);
    model?.terminate();model=null;
  }
  // Sur téléphone, ne lire et ne transcrire qu'avec les ressources déjà locales.
  let recognition,utterance,localMic=false,noReading=false;
  function cancelDevice(){
    clearTimeout(breath);movement=null;
    const rec=recognition;
    recognition=null;
    try{rec?.abort();}catch{}
    if(utterance){
      utterance=null;
      try{speechSynthesis.cancel();}catch{}
    }
  }
  function offer(kind){
    if(watch&&kind==='voice')return stop('Pas de voix française locale disponible sur cet appareil.');
    if(guided&&kind==='voice'){
      noReading=true;
      if(session)resumeListening();else stop('Question affichée, aucune voix française locale disponible.');
      return;
    }
    stop(kind==='mic'?'Ce navigateur ne propose pas de dictée française locale. Vous pouvez écrire ici.':
      'Aucune voix française locale disponible. La réponse reste à l’écran.');
    const token=seq;
    // Choix valable pour cette page seulement. La touche ordinaire reste légère.
    optional?.(kind,()=>{
      if(seq!==token)return;
      if(kind==='mic'){localMic=true;listen();}
      else retry();
    });
  }
  async function deviceListen(id){
    const Rec=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
    const lang='fr-FR';
    if(typeof Rec?.available!=='function'||!('processLocally' in Rec.prototype))return offer('mic');
    set('engine','Vérification de la dictée sur cet appareil…');
    deadline=setTimeout(()=>offer('mic'),5000);
    let status;
    try{status=await Rec.available({langs:[lang],processLocally:true});}catch{}
    if(id!==seq)return;
    clearTimeout(deadline);
    if(status!=='available')return offer('mic');
    const rec=recognition=new Rec();
    rec.lang=lang;
    rec.processLocally=true;
    if(rec.processLocally!==true)return offer('mic');
    rec.continuous=false;
    rec.interimResults=true;
    let last='';
    const done=()=>{
      if(id!==seq)return;
      const question=formatQuestion(last);
      if(!question)return stop('Je n’ai rien entendu. Vous pouvez réessayer.');
      clearTurn();set('waiting');submit(question);
    };
    rec.onstart=()=>{
      if(id!==seq)return;
      clearTimeout(deadline);
      set('listening',noReading?'Question à l’écran. Vous pouvez répondre au micro.':'');
      noReading=false;
      deadline=setTimeout(finish,30000);
      if(guided)turnLimit=setTimeout(finish,90000);
    };
    rec.onresult=e=>{
      if(id!==seq)return;
      const lines=Array.from(e.results);
      last=lines.map(r=>r[0].transcript).join(' ').trim();
      if(last&&guided&&state==='listening'){
        clearTimeout(deadline);deadline=setTimeout(finish,30000);
      }
      if(last)partial(formatQuestion(last));
      if(lines.length&&lines.every(r=>r.isFinal))done();
    };
    rec.onend=done;
    rec.onerror=e=>{
      if(id!==seq)return;
      if(e.error==='language-not-supported')return offer('mic');
      stop(e.error==='not-allowed'?'Micro refusé. Vous pouvez écrire ici.':'Dictée interrompue. Réessayez ou écrivez-moi.');
    };
    set('permission');
    deadline=setTimeout(()=>stop('Micro indisponible. Vous pouvez écrire ici.'),30000);
    rec.start();
  }
  async function deviceSpeak(text,id){
    const synth=globalThis.speechSynthesis;
    if(!synth||!globalThis.SpeechSynthesisUtterance)return offer('voice');
    const config=preference();
    let list=frenchVoices(synth);
    // Certaines voix n’apparaissent qu’après l’ouverture de la page.
    if(!list.length){
      await new Promise(resolve=>{
        const finish=()=>{clearTimeout(timer);synth.removeEventListener?.('voiceschanged',finish);resolve();};
        const timer=setTimeout(finish,850);
        synth.addEventListener?.('voiceschanged',finish);
      });
      if(id!==seq)return;
      list=frenchVoices(synth);
    }
    const voice=list.find(v=>voiceKey(v)===config.voice)||list[0];
    if(!voice)return offer('voice');
    const parts=speechPlan(text,config.speed);
    const fail=()=>{if(id===seq)stop('Lecture indisponible sur cet appareil. La réponse reste à l’écran.');};
    const read=index=>{
      if(id!==seq)return;
      if(document.hidden)return stop();
      const part=parts[index];
      if(!part)return fail();
      const u=utterance=new SpeechSynthesisUtterance(part.text);
      const tone=delivery(part.text);
      u.voice=voice;u.lang=voice.lang;u.pitch=tone.pitch;u.rate=part.rate;u.volume=tone.level;
      if(u.voice?.localService!==true)return offer('voice');
      const live=()=>id===seq&&utterance===u;
      stall=setTimeout(fail,8000);
      u.onstart=()=>{
        if(!live())return;
        clearTimeout(stall);stall=setTimeout(fail,Math.max(16000,part.text.length*180));
        const track=mouthTrack(part.text,part.rate);
        movement={track,start:performance.now(),cursor:0,question:tone.question,smile:tone.smile};
        set('speaking');
      };
      u.onboundary=e=>{
        if(!live()||!movement||!Number.isInteger(e.charIndex))return;
        const mark=movement.track[e.charIndex];
        if(!mark)return;
        movement.start=performance.now()-mark.time;
        movement.cursor=e.charIndex;
      };
      u.onend=()=>{
        if(!live())return;
        clearTimeout(stall);
        movement=null;utterance=null;
        if(index+1<parts.length){
          breath=setTimeout(()=>read(index+1),part.pause);
        }else if(session)resumeListening();
        else stop();
      };
      u.onerror=()=>{if(live())fail();};
      try{synth.speak(u);}catch{fail();}
    };
    read(0);
  }

  function devicePose(){
    if(!movement)return {talk:1,energy:0,open:0,width:.56,curve:.09,level:0};
    const {track,start,question}=movement;
    const t=performance.now()-start;
    let i=movement.cursor;
    while(i+1<track.length&&track[i+1].time<t+18)i++;
    movement.cursor=i;
    const next=track[i+1]||track[i],shape=shapes[track[i].shape],to=shapes[next.shape];
    const blend=clamp(1-(next.time-t)/48);
    const value=n=>shape[n]+(to[n]-shape[n])*blend;
    const level=clamp(value(0)*2.9);
    return {talk:1,energy:level,open:value(0),width:value(1),curve:value(2)+movement.smile,level,
      question:question?clamp((t-track.at(-1).time+640)/470):0};
  }

  function clearTurn(){
    seq++;
    cancelDevice();
    clearTimeout(resumeTimer);clearTimeout(stall);
    if(synth&&owner===stop){
      owner=null;
      synth.postMessage({id:++renderId,text:''});
      clearTimeout(expire);expire=setTimeout(retireVoice,240000);
    }
    releaseMic(session);
    clearTimeout(finishTimer);
    recorder?.remove();recorder=null;lastPartial='';
    if(!session&&state==='engine')disposeModel();
    else if(!session&&model){
      clearTimeout(retire);
      retire=setTimeout(disposeModel,120000);
    }
    abort?.abort();abort=null;
    stopClips();
  }
  function stop(note=''){
    noReading=false;session=false;
    clearTurn();
    set('idle',note);
  }
  function resumeListening(){
    if(!session)return;
    clearTurn();
    if(document.hidden){stop();return;}
    set('returning');
    // Laisser les derniers échantillons atteindre les enceintes avant de réarmer le micro.
    const wait=Math.max(150,Math.min(480,1000*(audio?.outputLatency||0)+130));
    resumeTimer=setTimeout(()=>{if(session)listen(true);},wait);
  }
  // Voix générative locale. On lit la première phrase pendant la synthèse des suivantes.
  let stall;
  const breaths=[];
  function stopClips(){
    for(const {node} of breaths){node.stop();node.disconnect();}
    breaths.length=0;
    for(const {node,gain} of clips){
      node.onended=null;
      node.stop();node.disconnect();gain?.disconnect();
    }
    clips=[];meter=0;
  }
  function schedule(ctx,{buffer,marks,samples,phrase,question,pause},earliest,rate){
    const source=()=>{
      const node=ctx.createBufferSource();
      node.buffer=buffer;node.playbackRate.value=rate;
      return node;
    };
    let node=source();
    let envelope,gain;
    if(phrase&&ctx.createGain&&node.playbackRate.setValueCurveAtTime)envelope=contour(phrase,marks,buffer.duration,rate);
    const previous=clips.at(-1);
    const clip={buffer,marks,samples,question,index:0,rate,envelope,duration:buffer.duration/rate,
      end:phrase?.trim().at(-1),continuation:pause===25};
    clip.lead=previous?silence(clip,true):0;
    let start=earliest;
    if(previous){
      previous.tail=silence(previous,false);
      const gap=previous.continuation ? .025 : buffer.sampleRate?
        spacing(previous,clip.lead,speeds[preference().speed]):.085;
      start=Math.max(start,previous.start+previous.duration+gap);
    }
    if(envelope){
      // Les courbes s'appliquent uniquement à cette lecture, jamais au son en cache.
      try{
        gain=ctx.createGain();
        gain.gain.setValueCurveAtTime(envelope.gains,start,envelope.duration);
        node.playbackRate.setValueCurveAtTime(envelope.rates,start,envelope.duration);
        node.connect(gain);gain.connect(ctx.destination);
      }catch{
        // Même voix et même débit si le navigateur refuse les courbes.
        node.disconnect();gain?.disconnect();
        node=source();gain=null;clip.envelope=null;
      }
    }
    if(!gain)node.connect(ctx.destination);
    Object.assign(clip,{node,gain,start});
    clips.push(clip);
    node.start(start);
    if(preference().breaths){
      // Programmée après le démarrage de la voix, une respiration reste facultative.
      try{breathe(ctx,clip,previous,clips[0].start,breaths);}catch{}
    }
    return node;
  }
  function queueClips(decoded,id,ctx,start,speed){
    const rate=speeds[speed];
    for(const clip of decoded)schedule(ctx,clip,start,rate);
    clips.at(-1).node.onended=()=>{
      if(id!==seq)return;
      if(session)resumeListening();else stop();
    };
  }
  function sayNew(text,id,ctx,tail){
    if(ctx.state!=='running')throw Error('audio');
    if(owner&&owner!==stop)owner();
    prime();clearTimeout(expire);
    owner=stop;
    const job=++renderId;
    const failed=()=>{
      if(id!==seq||owner!==stop)return;
      clearTimeout(stall);releaseVoice();
      // Aucun changement de timbre silencieux dans le mode HD continue.
      stop('Mica HD est indisponible. La réponse reste à l’écran. Vérifiez le réglage Voix.');
    };
    synth.onerror=failed;
    const timeout=()=>{clearTimeout(stall);stall=setTimeout(failed,90000);};
    timeout();
    synth.onmessage=({data})=>{
      if(id!==seq||owner!==stop||data.id!=null&&data.id!==job)return;
      if(data.error){failed();return;}
      const {samples,marks,question,phrase,last}=data;
      const buffer=ctx.createBuffer(1,samples.length,24000);
      buffer.copyToChannel(samples,0);
      const start=ctx.currentTime+.035;
      const node=schedule(ctx,{buffer,samples,marks,question,phrase,pause:data.pause},start,1);
      clearTimeout(stall);
      if(!last)timeout();
      if(last&&tail?.length){
        try{queueClips(tail,id,ctx,start,preference().speed);}
        catch{failed();return;}
      }else node.onended=()=>{
        if(id!==seq)return;
        if(last){
          if(session)resumeListening();else stop();
        }else if(clips.at(-1)?.node===node)set('loading');
      };
      set('speaking');
    };
    synth.postMessage({id:job,text,speed:preference().speed});
  }
  async function speak(text,reply=false,inquiry=null){
    if(reply&&session)clearTurn();
    else stop();
    const id=seq;
    set('loading');
    const {mode,speed}=preference();
    if(mode!=='device'&&globalThis.AudioContext){
      abort=new AbortController();
      try{
        const ctx=prepare();
        const decoded=await instantAudio(ctx,text,inquiry,abort.signal,mode==='auto');
        if(id!==seq)return;
        // Sur mobile, le décodage peut finir avant le réveil de la sortie audio.
        if(decoded?.length&&ctx.state==='suspended'){
          await Promise.race([ctx.resume(),new Promise(resolve=>setTimeout(resolve,200))]);
          if(id!==seq)return;
        }
        if(decoded?.length&&ctx.state==='running'){
          queueClips(decoded,id,ctx,ctx.currentTime+.015,speed);
          set('speaking');
          return;
        }
      }catch{
        // Une voix locale peut prendre le relais si le navigateur ne décode pas ce format.
        if(id!==seq)return;
        stopClips();
      }
    }
    if(id!==seq)return;
    if(mode==='neural'){
      try{
        const ctx=prepare();
        if(ctx.state==='suspended')await ctx.resume();
        // Un délai ou une correction inédite peut précéder une question déjà prête.
        // On préserve la précision et on enchaîne sans recalculer la deuxième phrase.
        let tail;
        if(id===seq&&inquiry?.id==='free'&&inquiry.aside&&!inquiry.generated&&text.startsWith(inquiry.aside+' ')){
          const question=text.slice(inquiry.aside.length).trim();
          if(question&&question===inquiry.question){
            tail=await instantAudio(ctx,question,{...inquiry,aside:''},abort.signal).catch(()=>null);
          }
        }
        if(id===seq){
          set('loading','Je prépare cette réponse en HD sur votre appareil…');
          sayNew(tail?.length?inquiry.aside:text,id,ctx,tail);
        }
      }catch{if(id===seq)stop('Lecture HD indisponible. La réponse reste à l’écran.');}
      return;
    }
    if(mode==='auto'){
      stop('Le son de Mica est indisponible. Réessayez ou choisissez Appareil dans Voix.');
      return;
    }
    try{await deviceSpeak(text,id);}
    catch{if(id===seq)offer('voice');}
  }
  function pose(){
    if(state==='listening')return {listen:1,level:micLevel};
    if(state!=='speaking')return {};
    if(!clips.length)return devicePose();
    const now=audio.getOutputTimestamp?.().contextTime||audio.currentTime;
    const inhale=breaths.find(b=>now>=b.start&&now<b.end);
    if(inhale){
      const opening=Math.sin(Math.PI*(now-inhale.start)/(inhale.end-inhale.start));
      return {talk:1,open:.045*opening,curve:.08,width:.56-.06*opening,level:.04*opening,energy:.055*opening};
    }
    const clip=clips.find(c=>c.start<=now&&now<c.start+c.buffer.duration/(c.rate||1));
    const frame=clip?articulation(clip,now-clip.start):{talk:1,level:0};
    meter+=(frame.level-meter)*.23;
    return {...frame,energy:meter};
  }
  function finish(){
    if(state!=='listening')return;
    if(recognition){
      set('final');clearTimeout(deadline);
      finishTimer=setTimeout(()=>stop('Dictée interrompue. Vous pouvez écrire ici.'),3800);
      try{recognition.stop();}catch{stop();}
      return;
    }
    releaseMic(true);
    set('final');
    // Sur un appareil lent, conserver la dernière transcription déjà affichée.
    finishTimer=setTimeout(()=>{
      if(!lastPartial)return stop('Je n’ai pas entendu la question. Réessayez.');
      const question=formatQuestion(lastPartial);
      clearTurn();set('waiting');submit(question);
    },5000);
    recorder.retrieveFinalResult();
  }
  async function listen(resuming=false){
    if(!resuming)stop();
    if(document.hidden)return stop();
    session=true;
    if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){
      stop('Le micro nécessite un navigateur compatible et une connexion HTTPS ou locale.');
      return;
    }
    const id=seq;
    clearTimeout(retire);
    try{
      if((mobile||guided)&&!localMic){
        prepare();
        await deviceListen(id);return;
      }
      const ctx=prepare();
      if(!resuming)set('engine');
      deadline=setTimeout(()=>stop('Le chargement est trop long. Vérifiez la connexion et réessayez.'),120000);
      if(!model){
        await loadEngine();
        if(id!==seq)return;
        model=new window.Vosk.Model(asset('./vendor/vosk-fr-022.bin'),-1);
        await new Promise((resolve,reject)=>{
          model.on('load',event=>event.result?resolve():reject(new Error('vosk')));
          model.on('error',reject);
        });
      }
      if(id!==seq)return;
      if(!worklet&&ctx.audioWorklet){
        worklet=ctx.audioWorklet.addModule(asset('./mica-capture.js')).then(()=>true,()=>false);
      }
      const modern=await worklet;
      if(id!==seq)return;
      clearTimeout(deadline);
      if(!stream){
        if(resuming)return stop('Micro déconnecté.');
        set('permission');
        const mic=await navigator.mediaDevices.getUserMedia({audio:{
          channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true
        }});
        if(id!==seq){mic.getTracks().forEach(track=>track.stop());return;}
        stream=mic;
        mic.getAudioTracks()[0].onended=()=>{if(stream===mic)stop('Micro déconnecté.');};
      }
      const track=stream.getAudioTracks()[0];
      if(track.readyState!=='live'||ctx.state!=='running')return stop('Micro interrompu. Relancez la conversation.');
      track.enabled=true;
      recorder=new model.KaldiRecognizer(ctx.sampleRate);
      source=ctx.createMediaStreamSource(stream);
      let quiet=0;
      recorder.on('partialresult',({result})=>{
        if(id!==seq||!result.partial||lastPartial===result.partial)return;
        if(guided&&state==='listening'){
          clearTimeout(deadline);deadline=setTimeout(finish,30000);
        }
        lastPartial=result.partial;
        partial(formatQuestion(lastPartial));
      });
      recorder.on('result',({result})=>{
        if(id!==seq)return;
        const question=formatQuestion(result.text||lastPartial);
        if(!question&&state==='listening')return;
        if(!question)return stop('Conversation terminée après un silence.');
        clearTurn();
        set('waiting');
        submit(question);
      });
      recorder.on('error',()=>{if(id===seq)stop('Je n’ai pas compris. Réessayez ou écrivez-moi.');});
      const capture=samples=>{
        if(id!==seq||state!=='listening')return;
        let sum=0;
        for(const x of samples)sum+=x*x;
        micLevel=clamp(Math.sqrt(sum/samples.length)*9);
        recorder.acceptWaveformFloat(samples,ctx.sampleRate);
        quiet=micLevel<.092?quiet+samples.length/ctx.sampleRate:0;
        if(lastPartial&&quiet>(guided?1.28:.95))finish();
      };
      if(modern){
        processor=new AudioWorkletNode(ctx,'mica-capture');
        processor.port.onmessage=e=>capture(e.data);
      }else{
        processor=ctx.createScriptProcessor(4096,1,1);
        processor.onaudioprocess=e=>capture(e.inputBuffer.getChannelData(0));
      }
      source.connect(processor);processor.connect(ctx.destination);
      set('listening',noReading?'Question à l’écran. Vous pouvez répondre au micro.':'');
      noReading=false;
      deadline=setTimeout(finish,30000);
      if(guided)turnLimit=setTimeout(finish,90000);
    }catch(error){
      if(id!==seq)return;
      const reasons={
        NotAllowedError:'Micro refusé. Autorisez-le dans le navigateur ou écrivez-moi.',
        NotFoundError:'Aucun micro détecté. Vous pouvez écrire votre question.',
        NotReadableError:'Le micro est occupé ou inaccessible. Réessayez.'
      };
      stop(reasons[error?.name]||(state==='engine'?'Le modèle vocal n’a pas pu être chargé. Vérifiez la connexion.':'Micro indisponible. Vous pouvez écrire votre question.'));
    }
  }
  function dispose(){
    stop();disposeModel();if(!owner)releaseVoice();
    audio?.close().catch(()=>{});audio=null;
  }
  function hold(){
    if(session&&state!=='waiting'){clearTurn();set('waiting');}
  }
  return {stop,speak,prime,pose,listen,prepare,playing,capturing,dispose,finish,hold,
    watch:fn=>{watch=fn;},releaseVoice,
    conversation:()=>session,skip:()=>{if(session&&playing())resumeListening();}};

}
