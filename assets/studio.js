import * as T from 'three';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';

const {PI,sin,cos}=Math,TAU=2*PI;
const {lerp,clamp,smoothstep}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const lit=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
const alloy=(color,metalness=.6,roughness=.28)=>new T.MeshStandardMaterial({color,metalness,roughness});
const paint=(color)=>alloy(color,.24,.23);
function mount(parent,o,x=0,y=0,z=0){parent.add(o);o.position.set(x,y,z);return o;}
const group=(p,...a)=>mount(p,new T.Group(),...a);
const mesh=(p,g,m,...a)=>mount(p,new T.Mesh(g,m),...a);
const box=(p,w,h,d,m,x,y,z,r=.06)=>mesh(p,r?new RoundedBoxGeometry(w,h,d,r>.24?6:2,r):new T.BoxGeometry(w,h,d),m,x,y,z);
const ball=(p,r,m,...a)=>mesh(p,new T.SphereGeometry(r,32,20),m,...a);
const drum=(p,r,h,m,...a)=>mesh(p,new T.CylinderGeometry(r,r,h,64),m,...a);
function ring(p,r,t,m,x,y,z,flat=false,arc=TAU){
  const o=mesh(p,new T.TorusGeometry(r,t,8,Math.max(32,Math.ceil(80*r/2)),arc),m,x,y,z);
  if(flat)o.rotation.x=-PI/2;
  return o;
}
function cable(p,pts,r,m){
  const line=new T.CatmullRomCurve3(pts.map(a=>v(...a)));
  return mesh(p,new T.TubeGeometry(line,64,r,8),m);
}
function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}
const flare=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [x,a] of [[0,1],[.12,.8],[.31,.34],[.61,.08],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);
});
function glow(p,col,w,h,opacity,...a) {
  const m=new T.SpriteMaterial({map:flare,color:col,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const o=mount(p,new T.Sprite(m),...a);
  o.scale.set(w,h,1);return o;
}
function hatch(p,r,width,n,col,opacity=.7,flat=true){
  const pts=[];
  for(let i=0;i<n;i++){
    const a=TAU*i/n;
    for(const k of [r,r+width*(i%6?.4:1)])pts.push(v(k*cos(a),k*sin(a),0));
  }
  const lines=mount(p,new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:col,transparent:true,opacity})));
  if(flat)lines.rotation.x=-PI/2;
  return lines;
}
function dust(p,w,h,z,count,col){
  const pts=[];
  for(let i=0;i<count;i++)pts.push(v(w*(Math.random()-.5),h*(Math.random()-.5),z*(Math.random()-.5)));
  return mount(p,new T.Points(new T.BufferGeometry().setFromPoints(pts),new T.PointsMaterial({color:col,map:flare,transparent:true,opacity:.88,size:w*.0075,depthWrite:false,blending:T.AdditiveBlending})));
}
function setup(renderer,w,h) {
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,360);
  camera.position.z=150;
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(room,.035).texture;
  room.dispose();pmrem.dispose();
  const key=mount(scene,new T.DirectionalLight(0xebf8ff,1.9),4,7,5);
  const edge=mount(scene,new T.DirectionalLight(0x73ffe0,2.1),-4,2,-3);
  mount(scene,new T.DirectionalLight(0x488eff,2.4),3,3,-4);
  scene.add(new T.HemisphereLight(0xcfe8ff,0x354f83,.87));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  return {scene,camera,edge};
}
// Le mouvement horizontal manipule l’objet. Les gestes verticaux gardent le défilement natif.
function gesture(host,limit){
  const pointer={x:0,y:0,yaw:0,pitch:0};
  const free=()=>limit>PI||host.classList.contains('inspecting');
  let drag=null,suppress=false,rev=0;
  function change(yaw,pitch){
    pointer.yaw=free()?yaw:clamp(yaw,-limit,limit);
    pointer.pitch=clamp(pitch,free()?-.48:-.12,free()?.48:.12);
    host.dataset.pose=String(++rev);
  }
  host.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    suppress=false;
    drag={x:e.clientX,y:e.clientY,yaw:pointer.yaw,pitch:pointer.pitch,id:e.pointerId};
  });
  host.addEventListener('pointermove',e=>{
    const rect=host.getBoundingClientRect();
    pointer.x=clamp((e.clientX-rect.left)/rect.width*2-1,-1,1);
    pointer.y=clamp((e.clientY-rect.top)/rect.height*2-1,-1,1);
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!suppress&&Math.hypot(dx,dy)<6)return;
    if(!suppress&&e.pointerType==='touch'&&Math.abs(dy)>Math.abs(dx))return;
    if(!suppress)host.setPointerCapture(e.pointerId);
    suppress=true;host.classList.add('dragging');
    change(drag.yaw+dx/rect.width*(free()?7:1.55),drag.pitch+dy/rect.height*(free()?3:.6));
  });
  const end=()=>{drag=null;host.classList.remove('dragging');};
  host.addEventListener('pointercancel',end);
  host.addEventListener('pointerup',end);
  host.addEventListener('pointerleave',()=>{pointer.x=pointer.y=0;if(!suppress)end();});
  host.addEventListener('click',e=>{
    if(suppress&&e.detail){e.preventDefault();e.stopImmediatePropagation();}
    suppress=false;
  },true);
  pointer.reset=()=>change(0,0);
  host.addEventListener('keydown',e=>{
    if(e.key==='Escape')pointer.reset();
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();change(pointer.yaw+(e.key==='ArrowUp'?1:-1)*(free()?.5:.13),pointer.pitch);
    }
  });
  return pointer;
}


// Les sous-ensembles gardent leur point d’attache et une trajectoire d’ouverture.
function sculpture(){
  const root=new T.Group(),parts=[];
  const part=(parent,x,y,z,dx,dy,dz)=>{
    const g=group(parent,x,y,z);
    parts.push({g,origin:g.position.clone(),delta:v(dx,dy,dz)});
    return g;
  };
  return {root,part,spread(amount){
    for(const {g,origin,delta} of parts)g.position.copy(origin).addScaledVector(delta,amount);
  }};
}
function coach({root,part},m) {
  const {ice,steel,graphite,glass,accent,light}=m;
  const neck=part(root,0,-.96,0,0,-.27,0);
  drum(neck,.55,.69,graphite,0,.43,0);
  ring(neck,.56,.052,accent,0,.34,0,true);
  box(neck,2.1,1.35,1.51,ice,0,-.21,0,.62);
  box(neck,1.05,.5,.18,glass,0,-.17,.746,.1);
  const mark=texture(512,184,c=>{
    c.font='800 125px Unbounded,Arial';c.fillStyle='#abfff3';c.textAlign='center';c.fillText('MCA',256,140);
  });
  mesh(neck,new T.PlaneGeometry(.86,.31),new T.MeshBasicMaterial({map:mark,transparent:true}),0,-.16,.842);
  drum(neck,.62,.22,graphite,0,-.9,0);
  ring(neck,.51,.072,accent,0,-1.03,0,true);
  glow(neck,light,2,1.1,.42,0,-1.08,0);
  const head=part(root,0,.76,0,0,.52,0);
  box(head,3.55,2.48,2.34,ice,0,0,0,.92);
  const face=part(head,0,0,.95,0,0,1.16);
  box(face,3.22,1.99,.64,steel,0,0,0,.32);
  box(face,3.12,1.86,.68,glass,0,0,.06,.33);
  for(let i=0;i<5;i++)box(head,1.8-i*.11,.07,.07,graphite,0,.57-.24*i,-1.16);
  const eyes=[],hands=[],brows=[];
  const chip=part(head,0,.01,1.07,0,0,.29);
  box(chip,2.64,1.69,.13,graphite,0,0,0);
  box(chip,.91,.92,.16,accent,0,0,.1);
  for(let i=0;i<6;i++)box(chip,2.3,.04,.05,steel,0,i*.17-.43,.065);
  for(const s of [-1,1]){
    const ear=part(head,s*1.79,-.08,-.13,s*.63,0,0);
    ear.rotation.z=-s*PI/2;
    drum(ear,.8,.39,graphite);drum(ear,.71,.24,steel,0,.21,0);
    ring(ear,.57,.047,accent,0,.34,0,true);drum(ear,.46,.115,ice,0,.35,0);
    const eye=group(face,s*.68,.03,.426);
    box(eye,.27,.54,.092,accent,0,0,0,.1);
    glow(eye,light,.98,1.24,.42,0,0,.1);
    eyes.push(eye);
    const brow=box(face,.39,.057,.044,accent,s*.69,.51,.435,.017);
    brows.push(brow);
    const hand=part(root,s*1.54,-1,.21,s*.6,-.49,.47);
    hand.rotation.z=s*.48;
    ball(hand,.54,ice).scale.set(.85,1.3,1);
    ring(hand,.452,.042,steel,0,.05,0,true);
    ring(hand,.454,.022,accent,0,.12,0,true);
    hands.push(hand);
  }
  const smile=cable(face,[[-.27,-.28,.417],[0,-.39,.417],[.27,-.28,.417]],.03,accent);
  const antenna=part(head,-1.12,1.14,-.27,-.1,.39,0);
  antenna.rotation.z=.27;
  drum(antenna,.045,.67,steel,0,.22,0);
  ball(antenna,.135,accent,0,.61,0);
  const lamp=glow(antenna,light,.85,.85,.68,0,.61,0);
  const star=group(root,2.06,.04,1.02);
  for(const axis of ['x','y','z']){
    const tip=mesh(star,new T.OctahedronGeometry(.39),accent);
    tip.scale.setScalar(.29);tip.scale[axis]=1;
  }
  glow(star,light,1.27,1.27,.64);
  // Deux arcs lumineux avec une ouverture pilotée par les phonèmes.
  const lips=new T.BufferGeometry(),coords=new T.BufferAttribute(new Float32Array(2*41*3),3);
  lips.setAttribute('position',coords);
  const triangles=[];
  for(let i=0;i<80;i+=2)triangles.push(i,i+1,i+2,i+1,i+3,i+2);
  lips.setIndex(triangles);
  const mouth=mesh(face,lips,accent,0,-.415,.45);
  mouth.frustumCulled=false;
  function pronounce({width=.56,curve=.08,open=0}){
    for(let i=0;i<=40;i++){
      const angle=PI*i/40,x=-cos(angle),arc=sin(angle);
      const bend=curve*(x*x-.5);
      const gap=(.046+open*.69)*arc;
      coords.setXYZ(2*i,x*width*.69,bend+gap,0);
      coords.setXYZ(2*i+1,x*width*.69,bend-gap,0);
    }
    coords.needsUpdate=true;
  }
  let attention=0,emphasis=0;
  let lookX=0,lookY=0,last=0;
  return (t,p,open,mood={})=>{
    const dt=clamp(t-last,0,.07);last=t;
    lookX=lerp(lookX,p.x,1-Math.exp(-dt*9));
    lookY=lerp(lookY,p.y,1-Math.exp(-dt*9));
    const wave=mood.wave||0,thinking=mood.thinking||0,talk=mood.talk||0;
    attention=lerp(attention,mood.listen||0,1-Math.exp(-dt*9));
    emphasis=lerp(emphasis,mood.energy||0,1-Math.exp(-dt*12));
    const lift=mood.question||0,heard=attention*(mood.level||0);
    const blink=1-.92*Math.pow(Math.max(0,cos(t*1.86+PI+.42*sin(t*1.87))),94);
    const wink=wave*Math.pow(Math.max(0,cos(t*5)),6);
    eyes.forEach((e,i)=>{
      e.scale.y=Math.max(.08,blink*(1-(i?0:wink))*(1-.5*thinking)*(1+.12*attention+.22*lift-.15*emphasis));
      e.scale.x=1+.22*wave+.15*attention+.13*emphasis;
      e.position.y=.03-lookY*.15+.04*sin(t*2.7)+.09*talk+.08*heard+lift*(i?.11:.045);
      e.position.x=(i?1:-1)*.68+lookX*.16;
      const brow=brows[i];
      brow.visible=!!(talk||attention>.1||thinking);
      brow.position.x=e.position.x;
      brow.position.y=e.position.y+.47+.08*emphasis+(i?.075:-.035)*(attention+lift);
      brow.rotation.z=(i?-1:1)*(.13+.22*lift-.29*thinking+.1*sin(t*3));
      brow.scale.x=.8+.23*emphasis;
    });
    smile.visible=talk<.12;
    smile.position.y=.04*sin(t*2.7);
    mouth.visible=!smile.visible;
    if(mouth.visible)pronounce(mood);
    smile.scale.x=1-.31*attention+.2*heard;
    head.rotation.set(.07+lookY*.26+.047*sin(t*1.7)+emphasis*.19-.1*lift-.12*attention+.07*heard,
      lookX*.43+.12*sin(t*.8)+thinking*.25,.05*cos(t*1.4)+wave*.17-thinking*.21+attention*.23-lift*.14+.075*talk*sin(t*2.7));
    head.position.y+=.047*sin(t*2.3)+wave*.14;
    hands[1].position.y+=.21+.1*sin(t*2)+attention*1.23+emphasis*.65;
    hands[1].position.x+=attention*.58+emphasis*.42;
    hands[1].position.z+=attention*.63+emphasis*.64;
    hands[1].rotation.z=.62+.18*sin(t*2)-attention*.81-emphasis*.45;
    hands[0].position.x-=wave*(.75+.16*cos(t*11));
    hands[0].position.y+=wave*(1.9+.08*cos(t*11))+.13*cos(t*1.8);
    hands[0].position.z+=wave*.71;
    hands[0].rotation.z=-.42+.18*cos(t*1.24)+wave*(.48+.65*sin(t*11));
    antenna.rotation.z=.27+.08*cos(t*3)+wave*.23*sin(t*10)-.26*attention-.26*emphasis;
    lamp.material.opacity=.56+.2*cos(t*(thinking?17:3))+.16*talk+.25*heard+.28*emphasis;
    star.rotation.y=t;star.position.y=.14+.095*sin(t*2);
    star.position.x=2.35+open*.76;star.position.y+=attention*1.04+emphasis*.51;
    star.scale.setScalar(.85+.18*sin(t*3.1)+emphasis*.56+.27*heard);
  };
}


function mechanism({root,part},m) {
  const {steel,ice,graphite,accent}=m;
  const gears=[];
  for(const [x,y,z,n,s] of [[-.94,-.39,.06,18,1],[1.1,.68,-.08,11,-1],[1.19,-1.16,.05,10,-1]]){
    const r=n*.08;
    const axle=part(root,x,y,z,x*.41,y*.53,-.42);
    const gear=part(axle,0,0,0,0,0,.79);
    const shape=new T.Shape();
    for(let i=0;i<n;i++)for(const [a,d] of [[0,-.102],[.14,.11],[.42,.11],[.56,-.102]]){
      const theta=(i+a)*TAU/n;
      shape[i===0&&!a?'moveTo':'lineTo']((r+d)*cos(theta),(r+d)*sin(theta));
    }
    shape.closePath();
    const hole=new T.Path();hole.absarc(0,0,r*.58,0,TAU,true);shape.holes.push(hole);
    mesh(gear,new T.ExtrudeGeometry(shape,{depth:.47,bevelSize:.034,bevelThickness:.033,bevelSegments:3}),s===1?ice:steel,0,0,-.24);
    for(let i=0;i<3;i++)box(gear,r*1.35,.17,.22,graphite,0,0,0).rotation.z=i*PI/3;
    ring(gear,.73*r,.026,accent,0,0,.267);
    const bearing=part(axle,0,0,.32,0,0,1.26);
    for(const [size,d,mat,depth] of [[.42*r,.36,graphite,-.17],[.31*r,.09,steel,.034],[.15*r,.12,accent,.064]]){
      drum(bearing,size,d,mat,0,0,depth).rotation.x=PI/2;
    }
    ring(bearing,.38*r,.03,accent,0,0,.036);
    drum(axle,.135,1.46,steel,0,0,-.5).rotation.x=PI/2;
    gears.push({gear,s,n});
  }
  const link=cable(root,[[-2.25,.18,-.76],[-2,1.6,-.74],[0,2.1,-.74],[2.28,1.87,-.75],[2.41,.2,-.63],[1.29,-1.68,-.65]],.043,accent);
  const bead=ball(root,.11,ice);glow(bead,m.light,.98,.98,.84);
  return t=>{
    gears.forEach(({gear,s,n},i)=>gear.rotation.z=(t*6.6*s+[0,4,.65][i])/n);
    link.geometry.parameters.path.getPoint((t*.27)%1,bead.position);
  };
}
function rack({root,part},m) {
  const {steel,ice,glass,graphite,accent}=m;
  const leds=[];
  for(let i=-1;i<=1;i++){
    const row=part(root,0,i*1.06,0,0,i*.87,-i*.45);
    box(row,3.98,.97,2.68,steel,0,0,0,.16);
    const front=part(row,0,0,1.32,0,0,.72);
    box(front,3.78,.79,.19,graphite);
    box(front,1.02,.52,.08,glass,1.06,0,.125);
    for(let j=0;j<10;j++)box(front,.067,.53,.06,steel,j*.16-1.6,0,.13,.025);
    for(let j=0;j<3;j++)leds.push(ball(front,.064,accent,.78+.26*j,0,.182));
    for(let j=0;j<2;j++){
      const fan=group(row,j?1:-1,.486,0);
      drum(fan,.78,.024,graphite);
      for(let k=0;k<8;k++){
        const blade=group(fan);blade.rotation.y=TAU*k/8;
        box(blade,.41,.026,.26,steel,.42,.02,0,.02).rotation.y=-.44;
      }
      ring(fan,.72,.021,accent,0,.03,0,true);
    }
    for(const s of [-1,1])box(row,.03,.095,2.21,accent,1.99*s,.14,0);
  }
  return t=>leds.forEach((led,i)=>led.visible=sin(i*12+Math.floor(t*4)*2)>.0||i%3===0);
}
function display({root,part},m) {
  const {ice,graphite,accent,steel,glass}=m;
  const panel=part(root,0,.15,0,-.31,.26,-.96);
  box(panel,4.52,3.14,.34,steel,0,0,0,.16);
  box(panel,4.34,2.97,.17,graphite,0,0,.17,.08);
  for(let i=0;i<3;i++)ball(panel,.074,[accent,steel,ice][i],-1.9+i*.24,1.18,.27);
  box(panel,3.93,.028,.03,steel,0,.93,.29);
  box(panel,1.35,1.7,.04,glass,-1.16,-.19,.28);
  for(let i=0;i<4;i++)box(panel,i===1?.71:1.04,.086,.04,i===0?accent:steel,-1.68+(i===1?.355:.52),.36-i*.29,.33);
  const chart=part(root,.74,-.1,.46,.54,-.22,.57);
  const bars=[];
  for(let i=0;i<5;i++){
    const b=group(chart,(i-2)*.428,-.85,0);
    box(b,.31,1,.27,i%2?steel:accent,0,.5,0);
    bars.push(b);
  }
  const arrow=part(root,-.72,-.74,1.29,-.47,-.72,1.01);
  const cursor=new T.Shape([v(0,0),v(.27,-1.2),v(.51,-.82),v(.83,-1.31),v(1,-1.18),v(.7,-.72),v(1.14,-.65)]);
  mesh(arrow,new T.ExtrudeGeometry(cursor,{depth:.13,bevelSize:.03,bevelThickness:.045,bevelSegments:3}),ice);
  const notice=part(root,1.7,1.45,.64,.59,.56,.4);
  box(notice,1.18,.85,.29,accent,0,0,0,.145);
  for(const s of [-1,1])box(notice,.24,.46,.1,graphite,s*.087,0,.16,.1).rotation.z=-s*.69;
  return (t,p)=>{
    bars.forEach((b,i)=>b.scale.y=.48+.22*i+.25*sin(2*t+i));
    arrow.position.x+=.6*p.x+.17*sin(t);arrow.position.y+=-.44*p.y+.2*cos(t);
    notice.rotation.z=.12*cos(t*2);notice.scale.setScalar(1+.045*cos(t*3));
  };
}
function alliance({root,part},m) {
  const links=[];
  for(const s of [-1,1]) {
    const link=part(root,s*.93,s*.58,0,s*.7,s*.48,s*.14);
    const points=[];
    for(const d of [1,-1])for(let i=0;i<=30;i++){
      const a=i/30*PI-PI/2;
      points.push(v(d*(.54+.8*cos(a)),d*.8*sin(a),0));
    }
    const arc=new T.CatmullRomCurve3(points,true);
    mesh(link,new T.TubeGeometry(arc,128,.304,20,true),s===1?alloy(0xffbb55,.82,.18):m.ice);
    const line=group(link,0,0,.285);
    mesh(line,new T.TubeGeometry(arc,128,.036,10,true),m.accent);
    const dot=ball(line,.085,m.ice);glow(dot,m.light,.6,.6,.74);
    links.push({link,arc,s,dot});
  }
  return t=>{
    for(const {link,arc,s,dot} of links){
      link.rotation.set(s*.79+sin(t)*.18,0,.55,'ZXY');
      arc.getPointAt((t*.25+.5+s*.25)%1,dot.position);
    }
  };
}


function podium(scene,m){
  const base=group(scene,0,-2.62);
  base.rotation.x=.265;
  drum(base,2.77,.16,m.graphite,0,-.18,0);
  drum(base,2.65,.18,m.steel,0,-.05,0);
  drum(base,2.55,.14,lit(0x102337));
  ring(base,2.7,.034,m.accent,0,-.09,0,true);
  ring(base,2.29,.018,m.accent,0,.085,0,true);
  ring(base,1.34,.04,m.steel,0,.09,0,true);
  ring(base,1.1,.046,m.accent,0,.12,0,true);
  const marks=hatch(base,1.67,.51,90,0xaed8fc);marks.position.y=.107;
  const outer=group(base);
  for(let j=0;j<3;j++){
    const arc=group(outer);arc.rotation.y=j*TAU/3;
    ring(arc,3.06,.023,m.accent,0,0,0,true,PI*.49);
    ball(arc,.062,m.accent,3.06,0,0);
  }
  const halo=glow(scene,m.light,5.6,1.46,.63,0,-2.34,1);
  const light=glow(scene,m.light,3.6,.32,.54,0,-2.51,1.26);
  const frame=hatch(scene,3.79,.19,144,0xaccfe8,.65,false);
  frame.position.set(0,.27,-3);
  const scope=group(scene,0,.27,-3);
  for(let i=0;i<3;i++){
    const arc=group(scope);arc.rotation.z=i*TAU/3;
    ring(arc,3.61,.011,m.steel,0,0,0,false,1.85);
    ring(arc,3.61,.019,m.accent,0,0,0,false,.27);
    ball(arc,.058,m.accent,3.61,0,0);
  }
  const particles=dust(scene,7.45,7.45,3.4,410,0x85eefa);
  const spot=mount(scene,new T.PointLight(m.light,6,6),0,-2.04,.5);
  return t=>{
    outer.rotation.y=-t*.32;marks.rotation.z=t*.24;
    scope.rotation.z=t*.13;frame.rotation.z=-t*.06;
    particles.rotation.z=t*.04;
    for(const o of [halo,light])o.material.color.copy(m.accent.color);
    spot.color.copy(m.accent.color);
  };
}
export function makeStudio(host,renderer){
  const {scene,camera,edge}=setup(renderer,10,10);
  const pointer=gesture(host,Infinity),M=window.MCA;
  const palette=[0x76f5d6,0xff7789,0x56c9ff,0xbf92ff,0xffbb55];
  const base={ice:paint(0xdbf2ff),steel:alloy(0x94b2c8,.78,.26),graphite:alloy(0x14334c,.63,.36),
    glass:alloy(0x030f23,.6,.18),accent:lit(palette[0]),light:palette[0]};
  const platform=podium(scene,base);
  const create=[coach,mechanism,rack,display,alliance];
  const models=[];
  let hello=-10,lastTime=0;
  host.addEventListener('pointerenter',()=>{hello=lastTime;});
  host.addEventListener('focus',()=>{hello=lastTime;});
  function build(i) {
    const model=sculpture();
    model.animate=create[i](model,{...base,accent:lit(palette[i]),light:palette[i]});
    scene.add(model.root);model.root.visible=false;
    models[i]=model;return model;
  }
  let active=0,expanded=0,turn=0,tilt=0,progress=1;
  build(0);
  const target=new T.Color(),origin=new T.Color(palette[0]);
  const smooth=(x,y,dt,calm)=>calm?y:lerp(x,y,1-Math.exp(-dt*11));
  return (dt,t,calm)=>{
    const choice=M.service||0;
    if(active!==choice) {
      if(!models[choice])build(choice);
      active=choice;progress=0;
      origin.copy(base.accent.color);pointer.reset();turn=tilt=0;
    }
    progress=calm?1:Math.min(1,progress+dt*1.72);
    expanded=smooth(expanded,Number(!!M.coreExpanded),dt,calm);
    const fade=1-Math.pow(1-progress,3);
    base.accent.color.copy(origin).lerp(target.set(palette[choice]),fade);
    edge.color.copy(base.accent.color);
    const p=calm?{x:0,y:0}:pointer;
    turn=smooth(turn,pointer.yaw,dt,calm);tilt=smooth(tilt,pointer.pitch,dt,calm);
    platform(t);
    const model=models[active];
    for(const o of models)if(o)o.root.visible=o===model;
    const root=model.root;
    const tx=active===2?.37:.11;
    const ry=active===2?-.48:-.26;
    root.position.y=.3+sin(t*1.5)*.084-.74*(1-fade);
    root.rotation.set(tx+tilt+p.y*.09,ry+turn+p.x*.18+.13*sin(.72*t)-1.51*(1-fade),.04*sin(t),'YXZ');
    root.scale.setScalar((1.06-.18*expanded)*(.08+.92*fade+.09*sin(progress*PI)));
    lastTime=t;
    const wave=calm||expanded>.1?0:Math.max(0,sin(PI*clamp((t-hello)/1.9,0,1)));
    model.spread(expanded);model.animate(t,p,expanded,{wave});
    renderer.render(scene,camera);host.classList.add('ready');
  };
}


export function makeNetwork(host,renderer){
  const {scene,camera}=setup(renderer,100,90);
  const M=window.MCA,pointer=gesture(host,.235);
  const steel=paint(0xacc7dd),dark=alloy(0x061625,.51,.28),matte=alloy(0x4c6d89,.53,.42);
  const world=group(scene),grid=new T.GridHelper(180,36,0x498ead,0x477f9f);
  const deck=lit(0x091b30),edge=alloy(0x11608a,.82,.22);
  grid.material.transparent=true;grid.material.opacity=.19;
  grid.position.y=-1.52;world.add(grid);
  const sparks=dust(world,110,15,144,640,0x85e2ff);
  const layout={internet:[36,11],routeur:[14,40],switch:[50,41],serveur:[82,18],poste:[24,70],camera:[77,70]};
  const status={down:0xff675f,fix:0xffcc88,ok:0x77ffd4};
  let fault={},lastPlan=false,plan=0,revision=-1,start=0;
  addEventListener('net:fault',e=>{
    fault=e.detail;host.dataset.fault=fault.s||'';
    for(const node of host.querySelectorAll('.net-node'))node.dataset.fault=node.dataset.k===fault.k?fault.s:'';
  });
  const units={};
  for(const key of Object.keys(M.NET)){
    const station=group(world),unit=group(station),signal=lit(0x9cdbfc);
    const ui=host.querySelector('[data-k="'+key+'"]');
    const base=group(station);
    const size=key==='switch'?9.5:8.25;
    drum(base,size,1.3,edge,0,-.55,0);
    drum(base,size*.94,.34,deck,0,.1,0);
    hatch(base,size*.72,.8,48,0x8cdfeb,.67).position.y=.3;
    ring(base,size,.17,signal,0,-.4,0,true);
    ring(base,size*.84,.085,signal,0,.3,0,true);
    const rot=group(base);
    for(const s of [-1,1]){
      const arm=group(rot);arm.rotation.y=s*PI/2;
      ring(arm,size+.8,.164,signal,0,.29,0,true,PI*.56);
      ball(arm,.29,signal,size+.8,.29,0);
    }
    const aura=glow(base,0x69ffd5,29,14,.61,0,1.24,3.8);
    const hatchMarks=hatch(base,size+.88,.98,54,0x7fdef9,.72);
    hatchMarks.position.y=.35;

    if(key==='internet'){
      ball(unit,4.62,dark);
      for(const r of [0,1.3,-1.3,2.7,-2.7])ring(unit,Math.sqrt(4.69**2-r*r),.066,signal,0,r,0,true);
      for(let j=0;j<7;j++)ring(unit,4.68,.058,signal).rotation.y=j*PI/7;
      glow(unit,0x52d5ff,16,16,.47,0,0,3.8);
      mesh(unit,new T.TorusGeometry(6.12,.1,8,80),signal).rotation.x=1.16;
    }else if(key==='serveur'){
      for(const side of [-1,1]){
        for(let i=0;i<8;i++)box(unit,.13,.8,4,matte,side*4.99,i-3.5,0,.03);
      }
      for(let j=0;j<2;j++){
        const fan=group(unit,j?2.16:-2.16,4.4,0);
        drum(fan,1.73,.11,dark);
        ring(fan,1.51,.055,signal,0,.09,0,true);
        drum(fan,.36,.25,steel);
        for(let k=0;k<8;k++){
          const blade=group(fan);blade.rotation.y=TAU*k/8;
          box(blade,.96,.08,.37,matte,.92,.09,0,.04).rotation.y=-.39;
        }
      }
      for(const row of [-1,0,1]){
        box(unit,10,2.75,6,steel,0,row*3,0);
        box(unit,9.3,2.2,.25,dark,0,row*3,3);
        for(let j=0;j<7;j++)box(unit,.26,1.31,.16,matte,-3.69+j*.65,row*3,3.17);
        for(let j=0;j<2;j++)box(unit,.56,.56,.18,signal,2.6+j,row*3,3.17);
      }
    }else if(key==='routeur'||key==='switch'){
      const router=key==='routeur';
      box(unit,router?11:14,3,6,steel,0,0,0,.52);
      for(let j=0;j<6;j++)box(unit,5,.06,.22,matte,0,1.515,-1.96+j*.62);
      box(unit,router?10.4:13.6,2.4,.28,dark,0,0,3);
      if(router)for(const d of [-1,1]){
        box(unit,.53,5,.53,steel,4.4*d,3.3,-2.3).rotation.z=-.15*d;
        box(unit,.54,.54,.54,signal,4.78*d,5.75,-2.3);
      }
      box(unit,router?10.4:13.6,2.4,.15,dark,0,0,-3);
      for(let i=0;i<4;i++)box(unit,1.3,1,.14,matte,i*1.68-3,0,-3.14);
      box(unit,1,1,.14,signal,3.98,0,-3.14);
      const slots=router?6:9;
      for(let j=0;j<slots;j++){
        const x=(j-(slots-1)/2)*1.4;
        box(unit,1.1,.9,.13,matte,x,-.22,3.15);
        box(unit,.48,.22,.15,signal,x,.64,3.15);
      }
    }else if(key==='poste'){
      box(unit,12.5,8,1,steel,0,1,0);
      box(unit,11.8,7.3,.24,dark,0,1,.5);
      box(unit,1.35,2.7,1,matte,0,-3.6);
      box(unit,1.34,.12,.1,signal,0,-2.83,.56);
      box(unit,6,.45,3,steel,0,-4.75);
      box(unit,7.2,.33,1.8,matte,0,-4.75,3.7);
      box(unit,6.8,.08,1.48,dark,0,-4.57,3.7);
      for(let j=0;j<4;j++)box(unit,3+j%3,.29,.12,j===0||j===3?signal:matte,-2.2+(j%3)*.65,3.3-j*1.23,.7);
    }else{
      box(unit,5,.8,4,steel,0,-4.7);
      for(const s of [-1,1])for(const a of [-1,1])drum(unit,.21,.08,dark,1.82*s,-4.27,a*1.35);
      box(unit,1.4,4,1.4,matte,0,-3);
      const head=new T.Group();unit.add(head);head.rotation.y=-.62;
      box(head,6.8,6,8,steel,0,.7,0,1.1);
      mesh(head,new T.CylinderGeometry(2.47,2.47,1.4,36),dark,0,.7,4).rotation.x=Math.PI/2;
      mesh(head,new T.TorusGeometry(1.75,.22,10,64),signal,0,.7,4.78);
      mesh(head,new T.SphereGeometry(1.27,40,30),dark,0,.7,4.5);
      ring(head,1.3,.048,matte,0,.7,4.9);
      for(let j=0;j<8;j++){
        const a=j*TAU/8;
        ball(head,.092,signal,2.18*cos(a),.7+2.18*sin(a),4.68);
      }
      box(head,.96,.2,.08,signal,0,-1.92,4.02);
      for(const s of [-1,1])for(let i=0;i<5;i++)box(head,.05,.18,4,matte,s*3.4,i*.49-.54,0);
    }


    const ht=key==='routeur'||key==='switch'?3.26:6.25;
    unit.position.y=ht;
    units[key]={station,ui,base,unit,signal,rot,aura,ht,hatchMarks,level:0};
  }
  const lines=M.NET_LINKS.map(([a,b])=>{
    const track=group(world),pipe=lit(0x448ca2);
    box(track,1.29,.29,1,deck,0,-.04,0,0);
    for(const s of [-1,1])box(track,.225,.21,1,pipe,.46*s,.2,0,0);
    const bead=ball(world,.79,lit(0xeafffc));
    const trail=glow(bead,0x52ffe0,9,9,.96);
    const pulses=Array.from({length:6},(_,i)=>ball(world,.72-i*.093,lit(0x52fee3)));
    return {a,b,track,pipe,bead,trail,pulses};
  });
  // Inspection à la demande. Les copies partagent les matériaux et les géométries.
  const viewer=group(scene),stage=group(viewer);
  stage.scale.setScalar(8.7);
  const platform=podium(stage,{steel,glass:dark,accent:lit(0x62ffe0),graphite:dark,light:0x62ffe0});
  let showing='',replica=null,opened=0,tilt=0,spin=0;
  const toScreen=v(),dir=v();
  const gap=.78;
  return (dt,t,calm)=>{
    const damping=calm?1:1-Math.exp(-dt*9);
    if(showing!==(M.inspect||'')){
      if(replica) viewer.remove(replica);
      showing=M.inspect||'';opened=tilt=spin=0;
      pointer.reset();
      if(showing){
        replica=units[showing].unit.clone();
        viewer.add(replica);
      }
    }
    viewer.visible=!!showing;world.visible=!showing;
    if(showing){
      opened=calm?1:Math.min(1,opened+dt*1.65);
      const zoom=1-(1-opened)**3;
      spin=lerp(spin,pointer.yaw,damping);
      tilt=lerp(tilt,pointer.pitch,damping);
      platform(t);
      const scale=showing==='switch'?3.74:showing==='camera'?4.43:4.09;
      replica.scale.setScalar(scale*(.23+.77*zoom));
      replica.position.set(0,4.6+1.23*sin(t*1.54),0);
      replica.rotation.set(.28+tilt+(calm?0:pointer.y*.12),
        (showing==='camera'?.2:-.38)+spin+(calm?0:pointer.x*.25)+.27*sin(t*.81)-1.4*(1-zoom),0,'YXZ');
      renderer.render(scene,camera);return;
    }
    if(M.revision!==revision){revision=M.revision;start=t;}
    if(lastPlan!==!!M.plan){pointer.reset();lastPlan=!!M.plan;}
    plan=lerp(plan,Number(lastPlan),damping);
    if(Math.abs(plan-Number(lastPlan))<.002)plan=Number(lastPlan);
    const orbit=world.rotation;
    orbit.x=lerp(orbit.x||.68,.68+pointer.pitch+plan*.32,damping);
    orbit.y=lerp(orbit.y,pointer.yaw,damping);
    sparks.position.y=sin(t*.46);
    const path=M.path;
    const step=calm?0:((t-start)/gap)%(path.length-.17);
    const bad=M.offline?'internet':fault.s==='down'?fault.k:'';
    const blocked=path.indexOf(bad);
    for(const [key,d] of Object.entries(units)){
      const {ui,unit,station,rot,aura,signal,ht,hatchMarks}=d;
      const [x,y]=layout[key],target=M.NET[key].p;
      const xx=lerp(x,target[0],plan),yy=lerp(y,target[1],plan);
      station.position.set(xx-50,0,(yy-45+ht*cos(orbit.x))/sin(orbit.x));
      const picked=M.sel===key,hover=ui.matches(':hover,:focus-visible');
      const index=path.indexOf(key),active=index>=0&&(blocked<0||index<blocked);
      const pulse=active&&Math.abs(index-step)<.41&&!calm?1:0;
      const tint=bad===key?status.down:fault.k===key&&fault.s?status[fault.s]:active?0x63ffe0:0x6bb2dd;
      const level=picked||hover?1:pulse?.54:0;
      d.level=lerp(d.level,level,damping);
      signal.color.set(tint);
      aura.material.color.copy(signal.color);aura.material.opacity=(active?.49:.19)+.34*d.level;
      rot.visible=active||hover||picked;rot.rotation.y=t*.66;
      hatchMarks.visible=hover||picked||!!pulse;
      const yaw=key==='camera'?.14:key==='poste'?.26:key==='internet'?t*.36:-.32;
      unit.rotation.set(.31-orbit.x+.05*sin(t),yaw*(1-plan*.75)+.085*cos(t*.92),0);
      unit.position.y=ht+.34*sin(t*1.35+x)+d.level*1.92;
      unit.scale.setScalar(1+.15*d.level);
    }
    world.updateMatrixWorld(true);
    for(const {station,ui,ht} of Object.values(units)){
      toScreen.set(0,ht,0).applyMatrix4(station.matrixWorld);
      const x=clamp(50+toScreen.x,11,89),y=clamp((45-toScreen.y)/.9,8,86);
      const px=x.toFixed(2)+'%',py=y.toFixed(2)+'%';
      if(ui.style.left!==px)ui.style.left=px;
      if(ui.style.top!==py)ui.style.top=py;
    }
    for(const {a,b,track,pipe,bead,trail,pulses} of lines){
      const from=units[a].station.position,to=units[b].station.position;
      dir.subVectors(to,from);
      track.position.copy(from).lerp(to,.5);
      track.rotation.y=Math.atan2(dir.x,dir.z);track.scale.z=Math.max(1,dir.length()-15.5);
      const ia=path.indexOf(a),ib=path.indexOf(b),index=Math.min(ia,ib);
      const on=index>=0&&Math.abs(ia-ib)===1;
      const failed=bad&&(a===bad||b===bad);
      const live=on&&(blocked<0||index<blocked);
      pipe.color.set(failed?status.down:live?0x55ffde:0x417290);
      const f=step-index;
      bead.visible=live&&f>=0&&f<1;
      for(const [i,pulse] of pulses.entries()){
        const u=f-.05*(i+1);
        pulse.visible=bead.visible&&u>0&&(!failed||f<.53);
        if(pulse.visible) {
          pulse.position.copy(from).lerp(to,ia<ib?u:1-u);pulse.position.y=.68;
        }
      }
      if(bead.visible){
        const position=failed?Math.min(f,.48):f;
        bead.position.copy(from).lerp(to,ia<ib?position:1-position);
        bead.position.y=.71;
        trail.material.color.set(failed?status.down:0x59ffed);
      }
    }
    renderer.render(scene,camera);host.classList.add('ready');
  };
}

// Même personnage sur le présentoir et dans la conversation. Une seule petite
// surface suit le passage entre le bouton et l’en-tête du dialogue.
export function makeCompanion(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);
  renderer.setSize(320,320,false);
  const {scene,camera,edge}=setup(renderer,6.35,6.35);
  const model=sculpture(),accent=lit(0x71ffe4);
  const update=coach(model,{ice:paint(0xdbf2ff),steel:alloy(0x94b2c8,.78,.26),
    graphite:alloy(0x14334c,.63,.36),glass:alloy(0x030f23,.6,.18),accent,light:0x76f5d6});
  scene.add(model.root);
  return (time,p,mood)=>{
    model.spread(0);
    model.root.position.set(.1,-.28+.09*sin(time*2.1)+.09*mood.wave,0);
    model.root.rotation.set(.035+.055*p.y,-.13+.14*p.x+.042*cos(time),.034*sin(time*1.5));
    accent.color.set(mood.thinking?0x9bc6ff:mood.listen?0xffdda3:0x76f5d6);
    edge.color.copy(accent.color);
    update(time,p,0,mood);renderer.render(scene,camera);
  };
}

// Les objets de la galerie utilisent les mêmes matériaux, gestes et articulations que Mica.
export {group,mesh,box,ball,drum,ring,cable,texture,glow,hatch,dust,setup,gesture,sculpture,coach,alloy,paint,lit,v};
