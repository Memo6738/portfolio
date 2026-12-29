import * as THREE from 'three';
import {makeRadar,makeCourseLogo} from './radar-3d.js?v=ecoute-1';

// Chaque section ne dessine que son propre cadre et s’arrête en dehors de l’écran.
const preference=matchMedia('(prefers-reduced-motion: reduce)');
const views=new Map();
function loadView(view) {
  if(!view||view.loading)return;
  view.loading=true;
  start(view).then(()=>{
    // Préparer les matériaux une seule fois avant l’entrée dans le champ.
    if(!view.visible||view.host.closest('.offstage'))view.render(0,true);
  }).catch(error=>{console.warn('Affichage de secours',error);});
}
const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
    const view=views.get(entry.target);
    view.visible=entry.isIntersecting;
    if(view.visible)loadView(view);
  }
});
function add(selector,factory) {
  const host=document.querySelector(selector);
  if(!host)return;
  views.set(host,{host, factory, elapsed:0, state:null});
  observer.observe(host);
}
async function start(view) {
  const {host,factory}=view;
  const canvas=host.querySelector('canvas');
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);
  const budget=host.matches('.exhibit-stage,.radar-stage')?1800000:Infinity;
  const draw=await factory(host,renderer);
  view.render=(dt,calm)=>{
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(2.5,Math.sqrt(budget/(w*h)),Math.max(1.75,devicePixelRatio));
    const key=[w,h,dpr,calm,host.dataset.selected,host.dataset.pilot,host.dataset.portrait,window.MCA?.sel,window.MCA?.coreExpanded,window.MCA?.service,window.MCA?.plan,window.MCA?.revision,host.dataset.pose,host.dataset.step,host.dataset.fault].join('/');
    if(calm && key===view.state)return;
    view.state=key;
    if(w!==view.w||h!==view.h||dpr!==view.dpr){
      renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
      view.w=w;view.h=h;view.dpr=dpr;
    }
    if(!calm)view.elapsed+=dt;
    draw(dt,view.elapsed,calm);
  };
  canvas.addEventListener('webglcontextlost',()=>host.classList.remove('ready'));
  canvas.addEventListener('webglcontextrestored',()=>{view.state=null;});
}
add('.radar-stage',makeRadar);
add('.course-orb',makeCourseLogo);
add('#core-toggle',async(...args)=>(await import('./studio.js?v=galerie-1')).makeStudio(...args));
add('.exhibit-stage',async(...args)=>(await import('./gallery-3d.js?v=galerie-2')).makeGallery(...args));
add('.net-model',async(...args)=>(await import('./studio.js?v=galerie-1')).makeNetwork(...args));
add('.time-model',async(...args)=>(await import('./passages.js?v=galerie-1')).makeChronicle(...args));
add('.paper-model',async(...args)=>(await import('./passages.js?v=galerie-1')).makePaper(...args));
let travel;
if(document.body.classList.contains('portfolio')) {
  const enable=()=>{
    if(preference.matches||travel)return;
    import('./passages.js?v=galerie-1').then(({passages})=>{
      travel=passages(el=>loadView(views.get(el.querySelector('#core-toggle,.exhibit-stage,.net-model'))));
    })
      .catch(error=>console.warn('Défilement classique',error));
  };
  enable();
  preference.addEventListener('change',enable);
}
let previous=performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt=Math.max(.001,Math.min(.055,(now-previous)/1000));
  previous=now;
  if(document.hidden||document.body.classList.contains('xp-active'))return;
  const calm=preference.matches||window.MCA?.paused;
  travel?.(dt,calm);
  for(const view of views.values()){
    if(!view.visible || !view.render || view.host.closest('.offstage'))continue;
    try{view.render(dt,calm);}
    catch(error){view.host.classList.remove('ready');view.render=null;console.warn('Rendu interrompu',error);}
  }
}
requestAnimationFrame(frame);
