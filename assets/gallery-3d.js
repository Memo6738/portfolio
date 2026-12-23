import * as T from 'three';
import {group,mesh,box,ball,drum,ring,texture,glow,hatch,dust,setup,gesture,sculpture,coach,alloy,paint,lit,v} from './studio.js?v=galerie-1';

const {PI,sin,cos}=Math,TAU=PI*2;
const {lerp}=T.MathUtils;
const mint=0x76f5d6,blue=0x66bfff;
const steel=alloy(0xacc5da,.8,.24),black=alloy(0x041326,.55,.29);
const graphite=alloy(0x244562,.7,.33),glass=alloy(0x030916,.45,.17);
const ice=paint(0xdbf2ff),neon=lit(mint),sky=lit(blue);
function image(parent,w,h,map,x,y,z,alpha=true){
  map.anisotropy=4;
  return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
    map,transparent:alpha,toneMapped:false,depthWrite:!alpha
  }),x,y,z);
}
function icon(slug,tint='#76f5d6'){
  return texture(256,256,c=>{
    c.fillStyle=tint;c.scale(256/24,256/24);
    for(const [,d] of window.toolOutlines[slug].matchAll(/ d="([^"]+)"/g))c.fill(new Path2D(d),'evenodd');
  });
}
function label(text,w=512){
  return texture(w,128,c=>{
    c.font='800 95px Unbounded,Arial';c.fillStyle='#bfffee';c.textAlign='center';c.fillText(text,w/2,103);
  });
}

// Aperçu illustré, sans nom de client ni numéro d’appareil.
function dashboard(){
  return texture(1400,850,(c,w,h)=>{
    const bg=c.createLinearGradient(0,0,w,h);
    bg.addColorStop(0,'#1c4056');bg.addColorStop(.48,'#0a1a33');bg.addColorStop(1,'#0c2940');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    const text=(s,x,y,px,color='#effbff',weight=500)=>{
      c.font=weight+' '+px+'px Geist,Arial';c.fillStyle=color;c.fillText(s,x,y);
    };
    const rect=(x,y,w,h,r,col)=>{
      c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();
    };
    const aqua='#76f5d6',slate='#a5c5dc';
    rect(0,0,w,109,0,'#07182c');
    rect(38,33,45,45,12,aqua);
    text('T',50,68,35,'#081c30',850);text('TeoPro',98,71,44,'#efffff',750);
    text('Tableau de bord',365,65,25,aqua);text('Réparations',634,65,25,slate);
    text('Clients',854,65,25,slate);text('FR    /    TR',1192,65,24,slate);
    rect(365,104,197,5,2,aqua);
    text('Réparations',48,232,69,'#efffff',620);
    rect(1002,161,352,82,41,aqua);text('+  Prise en charge',1050,214,31,'#0b2132',650);
    const columns=[
      ['À traiter','#65c6ff',['Vélo électrique','Batterie en panne'],['Tablette','Écran fissuré']],
      ['Attente pièce','#ffbe71',['Téléphone','Écran à remplacer']],
      ['Prêtes à récupérer',aqua]
    ];
    columns.forEach(([title,col,...jobs],i)=>{
      const x=45+i*443;
      rect(x,310,421,488,24,'#35597570');
      rect(x+23,356,16,16,8,col);
      text(title,x+58,376,33,'#f1f8ff',600);
      jobs.forEach(([name,detail],j)=>{
        const y=412+j*190;
        rect(x+18,y,384,171,20,'#0b2035');rect(x+18,y+28,5,110,3,col);
        text(name,x+45,y+59,32,'#ecfbff',600);
        text(detail,x+45,y+105,26,slate);
        rect(x+46,y+133,112,7,3,col);rect(x+170,y+133,70,7,3,'#36516b');
      });
      if(!jobs.length){
        c.lineWidth=7;c.strokeStyle=aqua;c.beginPath();c.arc(x+204,556,56,0,TAU);c.stroke();
        c.beginPath();c.moveTo(x+179,554);c.lineTo(x+198,573);c.lineTo(x+233,535);c.stroke();
        text('À jour',x+163,674,31,slate);
      }
    });
    const gloss=c.createLinearGradient(0,0,310,800);
    gloss.addColorStop(0,'#ffffff0d');gloss.addColorStop(.55,'#ffffff03');gloss.addColorStop(.552,'#ffffff00');
    c.fillStyle=gloss;c.fillRect(0,0,w,h);
  });
}

function laptop(root){
  const deck=group(root,0,-1.78,0);
  box(deck,7.92,.22,4.92,steel,0,0,0,.108);
  box(deck,7.83,.07,4.8,graphite,0,-.116,0,.035);
  box(deck,1.58,.058,.1,graphite,0,.077,2.44,.028);
  box(deck,7.24,.056,2.47,black,0,.1,-.74,.026);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)box(deck,.027,.093,.34,black,3.951*s,.006,-1.77+i*.54,.013);
    drum(deck,.112,1.27,graphite,2.72*s,.108,-2.323).rotation.z=PI/2;
    box(deck,.028,.05,.2,neon,s*3.955,0,.31,.013);
  }
  // Les touches sont instanciées pour tenir en un seul appel de dessin.
  const keys=[];
  for(let j=0;j<6;j++){
    const widths=j===5?[1,1,1,1,5,1,1,1,1,1,1]:[1+j*.21,...Array(13).fill(1),1-j*.21];
    let x=-3.52;
    for(const width of widths){
      const size=width*7.04/15;
      if(size>.1)keys.push([x+size*.5,-1.742+j*.397,size-.042]);
      x+=size;
    }
  }
  const cap=box(deck,1,.072,.355,black,0,0,0,.035);
  const keyboard=new T.InstancedMesh(cap.geometry,cap.material,keys.length);
  deck.remove(cap);deck.add(keyboard);
  keys.forEach(([x,z,width],i)=>keyboard.setMatrixAt(i,new T.Matrix4().makeScale(width,1,1).setPosition(x,.162,z)));
  const letters=texture(1510,600,c=>{
    c.fillStyle='#cee5f9';c.font='500 33px Arial';c.textAlign='center';
    const rows=['·1234567890−+=⌫','⇥AZERTYUIOP^$*','⇧QSDFGHJKLM%↵','⇧WXCVBN,;:!⇧','⌘⌥⌃','⌃⌥⌘'];
    keys.forEach(([x,z],i)=>{
      const col=i%15,row=Math.floor(i/15);
      c.fillText(rows[row]?.[col]||'·',755+x*1510/7.04,310+(z+.749)*600/2.39);
    });
  });
  image(deck,7.04,2.39,letters,0,.202,-.749).rotation.x=-PI/2;
  box(deck,2.85,.02,1.58,graphite,0,.108,1.418,.01);
  box(deck,2.79,.019,1.53,steel,0,.112,1.418,.009);
  const hinge=group(deck,0,.16,-2.32);
  box(hinge,7.91,4.83,.18,steel,0,2.415,0,.087);
  box(hinge,7.81,4.72,.083,glass,0,2.405,.077,.041);
  image(hinge,7.53,4.38,dashboard(),0,2.416,.122,false);
  ball(hinge,.055,graphite,0,4.69,.105);
  ball(hinge,.021,sky,0,4.69,.153);
  image(hinge,1.66,.416,label('MCA'),0,2.415,-.095).rotation.y=PI;
  glow(hinge,blue,7,1.7,.26,0,.38,.16);
  box(deck,4.6,.02,.032,neon,0,-.052,2.454,.008);
  return {deck,hinge,yaw:-.46,pitch:.29,size:.936,update(t,p,a,arrive){
    hinge.rotation.x=lerp(1.565,-.185,(1-a)*arrive);
    deck.position.y=-1.85+1.6*a;
    deck.position.z=.42+.31*arrive;
  }};
}

function companion(root){
  const model=sculpture();
  root.add(model.root);
  const animate=coach(model,{ice,steel,graphite,glass,accent:neon,light:mint});
  return {yaw:.17,pitch:.04,size:1.04,update(t,p,a){
    model.spread(0);animate(t,p,0,{wave:a});
    model.root.position.y=-.09;
  }};
}

function radar(root){
  const face=group(root);
  face.rotation.x=PI/2;
  drum(face,2.85,.38,graphite,0,-.12,0);
  drum(face,2.7,.405,black,0,-.095,0);
  ring(face,2.78,.09,steel,0,.06,0,true);
  ring(face,2.76,.033,neon,0,-.24,0,true);
  ring(face,2.6,.016,neon,0,.14,0,true);
  hatch(face,2.35,.17,144,0xbef2ff,.9).position.y=.127;
  for(let i=1;i<5;i++)ring(face,.5*i+.2,.012,graphite,0,.13,0,true);
  const sweep=image(root,4.72,4.72,texture(512,512,c=>{
    c.translate(256,256);
    for(let i=0;i<122;i++){
      c.fillStyle='rgba(77,254,214,'+(.78*(1-i/122)**2)+')';
      c.beginPath();c.moveTo(0,0);c.arc(0,0,249,i*.013,(i+1.2)*.013);c.fill();
    }
  }),0,0,.17);
  const bezel=group(root,0,0,.31);
  drum(bezel,.97,.34,graphite,0,0,0).rotation.x=PI/2;
  drum(bezel,.9,.36,glass,0,0,.014).rotation.x=PI/2;
  ring(bezel,.918,.036,neon,0,0,.152);
  const marks=window.MCA.TOOLS.map(([,slug],i)=>{
    const mark=image(bezel,1.18,1.18,icon(slug),0,0,.216);
    const ang=PI/2-i*TAU/7;
    const node=group(root,1.91*cos(ang),1.91*sin(ang),.23);
    drum(node,.33,.11,graphite,0,0,0).rotation.x=PI/2;
    ring(node,.31,.017,neon,0,0,.071);
    image(node,.393,.393,mark.material.map,0,0,.08);
    return {mark,node};
  });
  const lamp=glow(root,mint,1.74,1.74,.85,0,0,.25);
  image(root,1.85,.463,label('MCA'),0,0,-.319).rotation.y=PI;
  return {yaw:-.35,pitch:.26,size:1.04,update(t,p,a,arrive,step){
    sweep.rotation.z=PI/2-t*1.35;
    marks.forEach(({mark,node},i)=>{
      mark.visible=i===step;
      node.scale.setScalar(i===step?1.26:1);
      node.position.z=.23+(i===step?.18:0);
      if(mark.visible)lamp.position.copy(node.position);
    });
    bezel.position.z=.32+.32*arrive+.1*sin(t*2.7);
  }};
}

function link(root,points){
  const curve=new T.CatmullRomCurve3(points.map(x=>v(...x)));
  const line=mesh(root,new T.TubeGeometry(curve,64,.04,10),lit(mint));
  const packet=ball(root,.11,lit(0xd0ffff),0,0,0);
  glow(packet,mint,1.26,1.26,1);
  return (time,col,enabled)=>{
    line.material.color.set(col);packet.visible=enabled;
    if(enabled)curve.getPointAt(time%1,packet.position);
  };
}

function network(root){
  const hub=group(root,0,.47,-.95);
  box(hub,4.2,1.05,2.4,graphite,0,0,0,.25);
  box(hub,4.26,.4,2.43,ice,0,.37,0,.19);
  box(hub,4.18,.075,2.35,neon,0,.17,0,.037);
  box(hub,3.8,.53,.105,black,0,-.17,1.18,.05);
  const warning=lit(mint);
  for(let i=0;i<6;i++){
    box(hub,.436,.326,.032,steel,-1.45+.53*i,-.168,1.236,.015);
    box(hub,.36,.25,.033,glass,-1.45+.53*i,-.168,1.255,.015);
    box(hub,.18,.04,.034,i===5?warning:neon,-1.45+.53*i,-.05,1.274,.015);
  }
  for(const s of [-1,1]){
    const aerial=group(hub,s*1.7,.45,-.66);
    aerial.rotation.z=-s*.23;
    drum(aerial,.155,1.95,graphite,0,.97,0);
    ball(aerial,.155,graphite,0,1.945,0);
    drum(aerial,.163,.16,neon,0,1.75,0);
    ring(aerial,.159,.033,steel,0,.24,0,true);
  }
  for(let i=0;i<3;i++)ring(hub,.32+i*.32,.043,graphite,0,.57,.45,true,PI/2).rotation.z=PI/4;
  ball(hub,.103,graphite,0,.56,.45);
  const pc=group(root,-2.62,-1.16,1.28);
  pc.rotation.y=.35;
  box(pc,2.85,1.84,.24,steel,0,.08,0,.12);
  box(pc,2.72,1.72,.1,black,0,.08,.096,.049);
  const graph=texture(512,308,c=>{
    c.fillStyle='#0a1e35';c.fillRect(0,0,512,308);
    c.fillStyle='#b9eeff';c.font='600 40px Geist,Arial';c.fillText('Réseau local',34,64);
    for(let i=0;i<30;i++){
      const h=32+109*(.5+.5*cos(i*.51))*Math.abs(sin(i*3.48)) + 37*Math.abs(cos(i*3.5));
      c.fillStyle=i<22?'#71f5d6':'#599ade';c.fillRect(34+i*15,263-h,10,h);
    }
  });
  image(pc,2.53,1.52,graph,0,.08,.15,false);
  box(pc,.45,.67,.24,steel,0,-1.06,0,.06);
  box(pc,1.4,.11,.91,steel,0,-1.4,0,.05);
  const rack=group(root,2.59,-1.58,1.27);
  rack.rotation.y=-.23;
  for(let i=0;i<3;i++){
    const y=i*.68-.53;
    box(rack,2.22,.62,1.52,steel,0,y,0,.16);
    box(rack,2.06,.47,.12,black,0,y,.72,.06);
    for(let j=0;j<7;j++)box(rack,.084,.264,.07,graphite,-.84+j*.14,y,.77,.022);
    ball(rack,.064,warning,.75,y,.783);
    ball(rack,.064,sky,.52,y,.783);
  }
  const routeA=link(root,[[-1.45,.31,.32],[-.77,-.27,.68],[-.68,-1.09,1.05],[-1.42,-1.43,.91],[-2.53,-1.43,.89]]);
  const routeB=link(root,[[1.2,.31,.32],[.94,-.33,1.25],[.38,-1.49,1.7],[1.72,-1.65,1.22]]);
  const beacon=glow(rack,mint,1.7,1.7,.84,.75,.14,.93);
  return {yaw:-.22,pitch:.25,size:.92,update(t,p,a,arrive,step){
    const col=step?0xff656f:mint;
    warning.color.set(col);beacon.material.color.set(col);
    routeA(t*.65,blue,true);routeB(t*.65,col,!step);
    hub.position.y=.47+.12*sin(2*t);rack.position.y=-1.52-.26*a;
  }};
}

function workflow(root){
  function tile(parent,w,h){
    box(parent,w,h,.52,steel,0,0,0,.24);
    box(parent,w-.08,h-.08,.49,graphite,0,0,.085,.23);
    box(parent,w-.19,h-.19,.28,black,0,0,.22,.134);
    box(parent,w*.39,.045,.045,neon,0,-h/2+.065,.226,.02);
  }
  const hub=group(root,0,.75,-.4);
  tile(hub,3.7,3.63);
  image(hub,2.68,2.68,icon('n8n','#ff7b96'),0,.23,.391);
  image(hub,1.48,.37,label('n8n'),0,-.99,.396);
  glow(hub,0xff658c,6,5,.3,0,0,-.8);
  const mail=group(root,-3.05,-1.19,.67);
  tile(mail,2.33,2.16);mail.rotation.y=.43;
  box(mail,1.41,.94,.13,ice,0,0,.4,.06);
  for(const s of [-1,1])box(mail,.882,.076,.065,graphite,s*.337,.175,.479,.03).rotation.z=s*.606;
  const check=group(root,3,-1.24,.93);
  check.rotation.y=-.31;
  tile(check,2.31,2.25);
  const signal=lit(mint);
  ring(check,.721,.052,signal,0,0,.444);
  const done=group(check);
  box(done,.41,.126,.12,neon,-.23,-.114,.43,.06).rotation.z=-.809;
  box(done,.79,.126,.12,neon,.143,.029,.43,.06).rotation.z=.857;
  const waiting=group(check);
  for(let j=-1;j<2;j++)ball(waiting,.083,signal,j*.297,0,.46);
  const routeA=link(root,[[-3.05,-.3,.67],[-3.05,.63,.6],[-2.45,.88,.13],[-1.8,.88,-.4]]);
  const routeB=link(root,[[1.8,.88,-.4],[2.65,.88,.42],[3,.49,.93],[3,-.24,.93]]);
  return {yaw:-.24,pitch:.16,size:1.04,update(t,p,a,arrive,step){
    hub.rotation.z=-.058+.044*sin(t);
    mail.rotation.z=.1+.091*cos(t*1.68);check.rotation.z=-.12+.05*sin(t*.97);
    check.position.z=.93+a*.46;
    const col=step?mint:0xffbd66;
    signal.color.set(col);done.visible=!!step;waiting.visible=!step;
    routeA(t*.52,0xff7992,true);routeB(t*.6,col,!!step);
  }};
}

// Un seul espace de rendu. Les objets sont construits à la première visite.
export function makeGallery(host,renderer){
  const {scene}=setup(renderer,10,10);
  const cam=new T.PerspectiveCamera(24,1,.1,65);
  cam.position.z=18;
  const input=gesture(host,Infinity);
  const factory=[laptop,companion,radar,network,workflow],models=[];
  const set=group(scene),glints=dust(set,13,7.6,6.1,460,0x93dfff);
  const halo=group(set,0,.07,-3.7);
  hatch(halo,4.05,.185,180,0x85e2ff,.63,false);
  const orbital=group(halo);
  const dim=new T.MeshBasicMaterial({color:0x9de8ff,transparent:true,opacity:.32,depthWrite:false});
  ring(halo,3.93,.009,dim,0,0,0);
  for(let i=0;i<3;i++){
    const arc=group(orbital);
    arc.rotation.z=TAU*i/3+.21;
    ring(arc,3.92,.016,i===2?sky:neon,0,0,.01,false,.53);
    ball(arc,.052,neon,3.92,0,.012);
    glow(arc,mint,.7,.7,.67,3.92,0,.053);
  }
  const base=group(set,0,-2.69,0);
  base.rotation.x=.041;
  for(const r of [2.26,2.63,3.48,3.88])ring(base,r,.012,dim,0,0,0,true);
  hatch(base,3.38,.22,132,0x99dbfc,.7);
  for(let i=0;i<4;i++){
    const rim=group(base);
    rim.rotation.y=i*PI/2;
    ring(rim,3.52,.019,i%2?neon:sky,0,0,0,true,.58);
    glow(rim,mint,.78,.62,.75,3.52,0,0);
  }
  glow(base,0x32ffe1,8.5,.91,.29,0,0,0);
  glow(base,0x60baff,11,1.9,.18,0,0,-.4);
  // Limiter le cadrage aux coins des deux parties de l’ordinateur,
  // même lorsque l’écran est orienté vers l’arrière.
  const point=v();
  function frameLaptop({root,deck,hinge}){
    root.updateWorldMatrix(true,true);
    let scale=1;
    const halfHeight=.936*Math.tan(cam.fov*PI/360);
    for(const side of [-1,1])for(const end of [-1,1]){
      const measure=(part,x,y,z)=>{
        point.set(x,y,z).applyMatrix4(part.matrixWorld);
        const limit=Math.max(Math.abs(point.y),Math.abs(point.x)/cam.aspect)/halfHeight;
        scale=Math.min(scale,cam.position.z/Math.max(1,limit+point.z));
      };
      measure(deck,4*side,0,2.46*end);
      measure(hinge,4*side,end>0?4.85:0,.12);
    }
    root.scale.multiplyScalar(scale);
  }
  let current=-1,phase=0,turn=0,tilt=0,feature=0;
  const reset=document.getElementById('exhibit-reset');
  reset.addEventListener('click',input.reset);
  function show(i){
    if(current!==-1)models[current].root.visible=false;
    if(!models[i]){
      const root=group(set);
      models[i]={root,...factory[i](root)};
    }
    current=i;models[i].root.visible=true;
    input.reset();turn=tilt=feature=phase=0;
  }
  return (dt,t,calm)=>{
    const choice=Number(host.dataset.selected),step=Number(host.dataset.step);
    if(current!==choice)show(choice);
    const aspect=host.clientWidth/host.clientHeight;
    if(aspect!==cam.aspect){cam.aspect=aspect;cam.updateProjectionMatrix();}
    set.scale.setScalar(Math.min(1,aspect/1.39));
    const {root,update,size,yaw,pitch}=models[current];
    const p=calm?{x:0,y:0}:input;
    const mix=calm?1:1-Math.exp(-dt*12);
    turn=lerp(turn,input.yaw,mix);tilt=lerp(tilt,input.pitch,mix);
    feature=lerp(feature,step?1:0,calm?1:1-Math.exp(-dt*6.9));
    phase=calm?1:Math.min(1,phase+dt*1.36);
    const arrive=1-(1-phase)**3;
    const y=turn+yaw+sin(t*.72)*.083+p.x*.15-1.42*(1-arrive);
    const x=tilt+pitch+p.y*.081;
    root.scale.setScalar(size*(.22+.78*arrive+.036*sin(PI*phase)));
    root.position.y=.065*sin(1.63*t)-.56*(1-arrive);
    root.rotation.set(x,y,.021*sin(t*.71)-.22*(1-arrive),'YXZ');
    update(t,p,feature,arrive,step);
    if(current===0)frameLaptop(models[current]);
    base.rotation.y=-t*.17+.92*(1-arrive);
    orbital.rotation.z=.16*t+PI*(1-arrive);
    glints.rotation.z=-t*.034;
    renderer.render(scene,cam);
    if(!host.classList.contains('ready')){host.classList.add('ready');host.disabled=false;}
  };
}
