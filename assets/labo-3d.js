import * as T from 'three';
import {group,mesh,box,ball,drum,ring,cable,texture,glow,hatch,dust,setup,sculpture,coach,alloy,paint,lit} from './studio.js?v=galerie-1';

const {sin,cos,PI}=Math,turn=PI*2;
const face=(p,r,d,m,x,y,z)=>{const a=drum(p,r,d,m,x,y,z);a.rotation.x=PI/2;return a;};
const flat=(p,r,y,m,t=.018)=>ring(p,r,t,m,0,y,0,true);

// Un bol tourné et émaillé. La face interne et le pied suivent le même profil.
function clay(p,{gold,bright,ink}){
  const bowl=group(p,0,-.52,0);
  const glaze=new T.MeshPhysicalMaterial({color:0x148b93,roughness:.27,metalness:.27,clearcoat:1,clearcoatRoughness:.16});
  const profile=[[0,-.52],[.59,-.52],[.61,-.41],[.75,-.39],[1.05,-.27],[1.29,-.06],[1.48,.26],[1.59,.66],[1.61,.91],[1.59,.94],[1.52,.93],[1.44,.43],[1.28,.08],[1.03,-.15],[.66,-.28],[0,-.29]];
  const spline=new T.SplineCurve(profile.map(([x,y])=>new T.Vector2(x,y)));
  mesh(bowl,new T.LatheGeometry(spline.getPoints(118),96),glaze);
  flat(bowl,1.58,.93,gold,.04);flat(bowl,.61,-.49,gold,.035);
  flat(bowl,1.59,.65,gold,.015);flat(bowl,1.58,.59,gold,.009);
  for(let i=0;i<34;i++){
    const a=turn*i/34;
    const mark=group(bowl,0,0,0);mark.rotation.y=a;
    const petal=ball(mark,.07,gold,0,.33,1.508);
    petal.scale.set(.62,2.1,.19);petal.rotation.x=.24;petal.rotation.z=.33;
  }
  const plinth=group(p,0,-1.14,0);
  drum(plinth,1.12,.15,ink);flat(plinth,1.11,0,bright);
  const signals=[];
  for(let i=0;i<4;i++){
    const spark=group(p,(i-1.5)*.8,1.23+(i%2?.2:0),0);
    const star=mesh(spark,new T.OctahedronGeometry(.17),gold);
    star.scale.y=1.6;
    glow(spark,0xffcb71,.85,.85,.38);
    signals.push(star);
  }
  return (t,n)=>{
    bowl.rotation.y=t*.32;
    signals.forEach((star,i)=>{
      star.rotation.y=t*1.35+i;
      star.parent.position.y=1.15+.18*sin(t*1.7+i);
      star.material=i<n?bright:gold;
      star.parent.scale.setScalar(i<n?1.26:.63);
    });
  };
}

function flow(p,{ink,bright,steel,white}){
  const points=[[-1.53,.81,0],[.55,.81,0],[-.55,-.77,0],[1.52,-.77,0]];
  const links=points.slice(1).map((b,i)=>{
    const a=points[i],mid=(a[0]+b[0])/2;
    const pipe=cable(p,a[1]===b[1]?[a,b]:[a,[mid,a[1],0],[mid,b[1],0],b],.072,steel);
    return {path:pipe.geometry.parameters.path,orb:ball(p,.129,bright)};
  });
  const units=points.map(([x,y,z],i)=>{
    const node=group(p,x,y,z);
    box(node,1.15,1.15,.42,steel,0,0,0,.22);
    const surface=box(node,1.04,1.04,.45,ink,0,0,.025,.21);
    const mark=group(node,0,0,.268);
    if(i===0){
      for(const h of [-.19,0,.19])box(mark,.49,.055,.038,white,0,h,0,.02);
    }else if(i===1){
      cable(mark,[[-.27,.23,0],[.26,.23,0],[.05,-.05,0],[.04,-.24,0],[-.04,-.26,0],[-.05,-.05,0],[-.27,.23,0]],.04,white);
    }else if(i===2){
      for(const h of [-.15,0,.15])drum(mark,.26,.107,white,0,h,0);
    }else cable(mark,[[-.26,0,0],[-.09,-.18,0],[.28,.22,0]],.063,white);
    return {node,surface,mark};
  });
  return (t,n)=>{
    units.forEach(({node,surface,mark},i)=>{
      surface.material=n>i?bright:ink;
      for(const item of mark.children)item.material=n>i?ink:white;
      node.position.z=n===i?.14+.08*sin(t*3):0;
    });
    links.forEach(({path,orb},i)=>{orb.position.copy(path.getPointAt((t*.53)%1));orb.visible=n>i;});
  };
}

function camera(p,{ink,white,steel,bright}){
  const mount=group(p,.54,-.48,-.41);
  box(mount,.4,1.1,.39,steel,0,-.09,0);
  drum(mount,.92,.16,white,0,-.69,0);flat(mount,.83,-.79,steel);
  const housing=group(p,0,.45,0);
  box(housing,2.18,1.86,2.38,white,0,0,0,.53);
  box(housing,2.02,1.68,.22,ink,0,0,1.11,.29);
  for(const [i,r] of [.72,.62,.48,.41,.29].entries())face(housing,r,.18,i%2?steel:ink,0,0,1.22+i*.056);
  const lens=ball(housing,.31,paint(0x16568a),0,0,1.54);lens.scale.z=.38;
  glow(housing,0x71edff,.38,.38,.84,-.095,.1,1.7);
  const led=lit(0xff5d5d);
  ring(housing,.54,.026,led,0,0,1.39);
  ball(housing,.055,led,.77,.57,1.239);
  const port=group(p,-.81,-1.22,.55);
  box(port,.55,.42,.28,steel,0,0,0);
  box(port,.44,.28,.1,ink,0,0,.17);
  cable(p,[[-1,-1.2,.39],[-1.63,-1.16,.32],[-1.62,-.42,-.22],[-.45,.42,-.73]],.048,ink);
  const plug=group(p,-.81,-1.22,1.05);
  box(plug,.33,.23,.55,bright,0,0,0);
  return (t,n)=>{
    housing.rotation.set(.02+.07*sin(t),-.54+.09*sin(t*.7),.02);
    led.color.set(n===2?0x76f5d6:0xff6767);
    plug.position.z=n===2?.88:1.55;plug.position.x=n===2?-.81:-1.12;
  };
}

function campaign(p,{steel,ink,bright,gold}){
  const device=group(p,0,0,0);
  box(device,1.88,3.54,.24,steel,0,0,0,.17);
  box(device,1.78,3.44,.26,ink,0,0,.01,.15);
  const screen=texture(440,840,ctx=>{
    ctx.fillStyle='#19283c';ctx.fillRect(0,0,440,840);
    ctx.fillStyle='#dac2fe';ctx.fillRect(0,117,440,450);
    ctx.fillStyle='#ffe1a0';ctx.beginPath();ctx.arc(283,256,89,0,turn);ctx.fill();
    ctx.fillStyle='#316b7a';ctx.beginPath();ctx.arc(213,299,151,0,PI);ctx.fill();
    ctx.fillStyle='#0f3547';ctx.fillRect(160,441,106,16);
    ctx.fillStyle='#f9f4e5';ctx.fillRect(63,299,300,9);
    ctx.font='bold 34px Arial';ctx.fillText('Poterie',27,88);
    ctx.fillRect(31,689,356,11);ctx.fillRect(31,719,264,11);
    ctx.font='bold 46px Arial';ctx.fillText('Samedi, 14 h',26,649);
    ctx.fillStyle='#90ead6';ctx.fillRect(31,768,179,30);
  });
  mesh(device,new T.PlaneGeometry(1.63,3.16),new T.MeshBasicMaterial({map:screen,toneMapped:false}),0,0,.145);
  box(device,.58,.101,.04,ink,0,1.53,.16,.03);
  const likes=[];
  for(let i=0;i<3;i++){
    const bubble=group(p,i===1?-1.24:1.25,1.05-i,.41);
    face(bubble,.39,.11,i===1?gold:bright,0,0,0);
    cable(bubble,[[-.18,.01,.08],[-.06,-.12,.08],[.17,.13,.08]],.04,ink);
    likes.push(bubble);
  }
  return (t,n)=>{
    device.rotation.set(.01,-.4+.12*sin(t),-.15);
    likes.forEach((b,i)=>{b.position.y=1.05-i+.12*sin(t*2+i);b.scale.setScalar(i<n?1:.42);});
  };
}
function proof(p,{ink,white,bright,steel}){
  const sheet=group(p,0,0,0);sheet.rotation.z=-.11;
  box(sheet,2.47,3.03,.22,white,0,0,0,.15);
  box(sheet,1.32,.19,.3,ink,0,1.45,0,.07);
  const marks=[];
  for(let i=0;i<3;i++){
    const y=.78-i*.73;
    box(sheet,1.19,.095,.044,ink,.31,y+.07,.11);
    box(sheet,.81,.065,.044,steel,.12,y-.11,.11);
    const badge=face(sheet,.207,.04,steel,-.76,y,.128);
    cable(sheet,[[-.85,y,.16],[-.79,y-.06,.16],[-.662,y+.058,.16]],.026,ink);
    marks.push(badge);
  }
  const lens=group(p,.93,0,.54);
  ring(lens,.69,.072,ink,0,0,0);
  ring(lens,.69,.046,bright,0,0,.05);
  face(lens,.62,.016,new T.MeshBasicMaterial({color:0x75dafa,transparent:true,opacity:.2}),0,0,0);
  box(lens,.24,1.03,.24,ink,.77,-.77,0,.09).rotation.z=.785;
  return (t,n)=>{
    marks.forEach((m,i)=>m.material=i<n?bright:steel);
    lens.position.y=.49-.36*Math.min(n,2)+.08*sin(t*1.9);
  };
}

const builders={prompt:clay,workflow:flow,network:camera,marketing:campaign,quiz:proof};
export function createLab(host){
  const canvas=host.querySelector('canvas');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  const {scene,camera,edge}=setup(renderer,10,6);
  const materials={
    white:paint(0xdbf2ff),steel:alloy(0x94b2c8,.78,.26),ink:alloy(0x10243b,.63,.36),
    gold:alloy(0xffbe6b,.68,.26),bright:lit(0x76f5d6)
  };
  const {white,steel,ink,bright}=materials;
  const robot=sculpture(),animateBot=coach(robot,{ice:white,steel,graphite:ink,glass:alloy(0x030f23,.6,.18),accent:bright,light:0x76f5d6});
  scene.add(robot.root);
  robot.root.scale.setScalar(.79);
  const deck=group(scene,0,-1.98,0);
  deck.rotation.x=.22;
  const orbit=group(scene,0,0,-2);
  orbit.scale.y=.61;
  const ticks=hatch(orbit,4.35,.17,132,0xaccfe1,.54,false);
  ring(orbit,4.14,.005,lit(0x527286),0,0,0);
  const sweep=ring(orbit,4.14,.018,bright,0,0,.03,false,1.05);
  const ballLight=ball(orbit,.048,bright,0,0,.02);
  dust(scene,10.6,6,2,188,0xbce7fb);
  const bases=[];
  for(const x of [-2.26,2.24]){
    const stand=group(deck,x,0,0);
    drum(stand,1.65,.084,ink,0,-.045,0);
    flat(stand,1.59,0,steel,.045);
    flat(stand,1.28,0,bright,.027);
    flat(stand,1.76,0,bright,.009);
    hatch(stand,1.37,.13,72,0xc0e0ec,.62).position.y=.017;
    const arc=ring(stand,1.88,.025,bright,0,.025,0,true,PI*.78);
    bases.push(arc);
    glow(stand,0x78edff,3.8,.74,.29,0,.15,.2);
  }
  const props=new Map();
  let active,elapsed=0,startTime=0,pulse=0,frame=0,last=0;
  let live=false,inView=true,lost=false,paused=false,ready=false,wrong=false,done=false,step=0;
  let width=0,height=0,drag=null,spin=0,targetSpin=0,hover={x:.23,y:.04};
  const notify=()=>{if(!frame&&live&&inView&&!document.hidden&&!lost)frame=requestAnimationFrame(draw);};
  function draw(now){
    frame=0;
    if(!live||!inView||document.hidden||lost)return;
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    if(w!==width||h!==height){
      const size=Math.max(9.78,5.68*w/h);
      camera.right=size/2;camera.left=-size/2;
      camera.top=size*h/w/2;camera.bottom=-camera.top;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(2,Math.max(1.45,devicePixelRatio),Math.sqrt(1200000/(w*h))));
      renderer.setSize(w,h,false);width=w;height=h;
    }
    const dt=Math.max(.001,Math.min(.06,(now-last)/1000));
    last=now;
    if(!paused)elapsed+=dt;
    const t=elapsed;
    const arrival=paused?1:1-Math.pow(1-Math.min(1,(t-startTime)/.56),3);
    const react=paused?0:Math.max(0,1-(t-pulse)/1.18);
    robot.spread(0);
    robot.root.position.set(-2.26,-.04+.095*sin(t*2.35)+react*.15,0);
    robot.root.rotation.set(.02,.2+.06*sin(t),-.04+.028*cos(t*1.56));
    animateBot(t,hover,0,{wave:done?react:0,thinking:wrong?.92:0,listen:react*.87,question:wrong?.8:0});
    spin=paused||drag?targetSpin:T.MathUtils.lerp(spin,targetSpin,1-Math.exp(-dt*13));
    active.root.rotation.set(.18+.05*sin(t),spin+.08+.14*sin(t*.71)-1.6*(1-arrival),.035*cos(t*.85));
    active.root.scale.setScalar(.77+.21*arrival);
    active.root.position.y=.12+.08*cos(t*1.72)-.31*(1-arrival);
    active.draw(t,step);
    ticks.rotation.z=t*.017;
    sweep.rotation.z=.51+t*.19;
    ballLight.position.set(4.14*cos(sweep.rotation.z),4.14*sin(sweep.rotation.z),.02);
    bases.forEach((b,i)=>b.rotation.z=(i?-1:1)*t*.67);
    renderer.render(scene,camera);
    if(!ready){host.classList.add('ready');ready=true;}
    if(!paused)notify();
  }
  canvas.addEventListener('pointerdown',e=>{
    drag={x:e.clientX,from:spin};canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag){
      targetSpin=drag.from+(e.clientX-drag.x)*.016;notify();
    }else if(!paused){
      const r=canvas.getBoundingClientRect();
      hover={x:(e.clientX-r.left)/r.width*2-1,y:(e.clientY-r.top)/r.height*2-1};
    }
  });
  canvas.addEventListener('lostpointercapture',()=>drag=null);
  canvas.addEventListener('pointerleave',()=>hover={x:.23,y:.04});
  canvas.addEventListener('webglcontextlost',()=>{lost=true;ready=false;host.classList.remove('ready');});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;notify();});
  document.addEventListener('visibilitychange',notify);
  new ResizeObserver(notify).observe(host);
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;notify();}).observe(host);
  return {
    turn(direction){targetSpin+=direction*PI/6;notify();},
    update(id,color,n,error,complete,calm){
      if(!props.has(id)){
        const root=group(scene,2.17,0,0);
        props.set(id,{root,draw:builders[id](root,materials)});
      }
      if(active!==props.get(id)){
        if(active)active.root.visible=false;
        active=props.get(id);
        active.root.visible=true;spin=targetSpin=0;startTime=elapsed;
      }
      if(n!==step||wrong!==error||done!==complete)pulse=elapsed;
      step=n;wrong=error;done=complete;paused=calm;live=true;
      bright.color.set(color);edge.color.set(color);notify();
    },
    stop(){live=false;cancelAnimationFrame(frame);frame=0;}
  };
}
