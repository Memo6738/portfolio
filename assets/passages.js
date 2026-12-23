import * as T from 'three';

const {sin,cos,PI,pow}=Math, TAU=2*PI;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const color=hex=>new T.Color(hex);
const ease=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const mix=T.MathUtils.lerp;

// Une graine fixe garde le même paysage à chaque aller-retour.
function randomSource(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function surface(w,h,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}
const halo=surface(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.06,.87],[.19,.54],[.38,.25],[.64,.07],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);
});
const lightFX={transparent:true,depthWrite:false,blending:T.AdditiveBlending};
function glow(group,pos,hex,w,h=w,alpha=.7) {
  const sprite=new T.Sprite(new T.SpriteMaterial({...lightFX,map:halo,color:hex,opacity:alpha,fog:false}));
  sprite.position.copy(pos);sprite.scale.set(w,h,1);group.add(sprite);
  return sprite;
}
function mesh(group,geometry,material,x=0,y=0,z=0) {
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z);group.add(m);return m;
}
function lights(scene) {
  scene.add(new T.HemisphereLight(0xd6faff,0x5384d0,1.8));
  for (const [x,y,z,c,strength] of [[-3,6,2,0xdbfeff,2.4],[2,1,-2,0x56b3ff,2.7],[5,4,0,0x41ffcb,1.4]]) {
    const l=new T.DirectionalLight(c,strength);
    l.position.set(x,y,z);scene.add(l);
  }
}

// Regrouper les filaments et les particules par matériau limite les appels GPU.
function batch() {
  const positions=[],colors=[];
  const point=(p,c)=>{positions.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);};
  function path(n,fn,tint) {
    let a=fn(0);
    for(let i=1;i<=n;i++) {
      const t=i/n,b=fn(t),c=typeof tint==='function'?tint(t):tint;
      point(a,c);point(b,c);a=b;
    }
  }
  function draw(parent,opacity=1,size=0,add=true) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const opt={vertexColors:true,...(add?lightFX:{transparent:true,depthWrite:false}),opacity};
    const m=size?new T.Points(g,new T.PointsMaterial({...opt,size,map:halo}))
      :new T.LineSegments(g,new T.LineBasicMaterial(opt));
    parent.add(m);return m;
  }
  return {point,path,draw};
}
function instances(scene,items,material) {
  const cubes=new T.InstancedMesh(new T.BoxGeometry(),material,items.length);
  const dummy=new T.Object3D();
  items.forEach(([x,y,z,w,h,d,c,rotation=0],i)=>{
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=rotation;
    dummy.updateMatrix();
    cubes.setMatrixAt(i,dummy.matrix);cubes.setColorAt(i,color(c));
  });
  scene.add(cubes);return cubes;
}
function ribbon(parent,n,sample,shade,opacity=1,add=false) {
  const pos=[],rgb=[],index=[];
  for(let i=0;i<=n;i++) {
    for(let j=0;j<2;j++) {
      const p=sample(i/n,j);
      pos.push(p.x,p.y,p.z);
      const c=shade(i/n,j);rgb.push(c.r,c.g,c.b);
    }
    const a=2*i;
    if(i)index.push(a-2,a-1,a,a,a-1,a+1);
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  return mesh(parent,geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,
    transparent:opacity<1,opacity,...(add?lightFX:{}),forceSinglePass:true}));
}
function view(fov=54) {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(fov,1,.075,130);
  return {scene,camera,paint(render,aspect,progress) {
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    this.move(progress,Math.min(1,aspect/1.26));
    render.render(scene,camera);
  }};
}


// Du foyer de l’iris à l’intérieur de sa fibre optique.
function iris() {
  const shot=view(64),{scene,camera}=shot,rand=randomSource(273);
  const threads=batch(),ticks=batch(),dust=batch(),streaks=batch();
  const axis=z=>v(1.75*sin(z*.154),1.2*cos(z*.235),-z);
  function polar(z,a,r) {
    return axis(z).add(v(r*cos(a),r*sin(a),0));
  }
  scene.fog=new T.FogExp2(0x0b2543,.045);
  function fibre(z,a,k=0) {
    const b=a+z*.213+.24*sin(.43*z+a*2);
    const r=3.63+.52*sin(b*4-z*.4)+.48*cos(b*2+.45*z)+k;
    return polar(z,b,r);
  }
  // Soies irisées sur un noyau sombre, interrompues par les graduations du radar.
  const teal=color(0x60ffe1),blue=color(0x348bff),ice=color(0xd0ffff);
  for(let i=0;i<164;i++) {
    const a=TAU*i/164,tint=blue.clone().lerp(teal,.5+.49*sin(3*a));
    const intensity=.12+.8*pow(rand(),4);
    threads.path(180,t=>fibre(t*59-3,a),t=>tint.clone().multiplyScalar(intensity*(.63+.37*cos(t*31+a*5))));
    if(i%8===0) {
      ribbon(scene,180,(t,j)=>fibre(t*59-3,a+.024*j,-.015),
        (t,j)=>tint.clone().multiplyScalar((1-.75*j)*(.3+.23*sin(t*34+a*3))),.8,true);
    }
  }
  for(let i=0;i<12;i++){
    const z=1.6+i*4.45,ang=rand()*TAU;
    const ring=(a,r)=>polar(z+.48*sin(a*2+ang),a+ang,r);
    for(let k=0;k<4;k++){
      const c=[teal,blue,ice,teal][k],r=[2.92,3.43,2.77,3.15][k];
      const f=t=>t*TAU*(k===0?1:.4)+k*1.83;
      ticks.path(140,t=>ring(f(t),r),c.clone().multiplyScalar(k===0?.34:.67));
      if(k===1||k===2)ribbon(scene,72,(t,j)=>ring(f(t),r+j*.042),t=>c.clone().multiplyScalar(sin(t*PI)),.96,true);
    }
    for(let k=0;k<112;k++){
      const a=TAU*k/112;
      ticks.path(1,t=>ring(a,3+t*(k%7?.063:.23)),k%7?color(0x385280):teal);
      if(k%28===0)glow(scene,ring(a,2.98),0x38ffed,1.5,1.5,.51);
    }
  }
  for(let i=0;i<2300;i++){
    const a=rand()*TAU,r=1.2+rand()*2.2,z=rand()*52;
    const c=rand()>.35?teal:ice;
    dust.point(polar(z,a,r),c);
    if(i%6===0)streaks.path(2,t=>polar(z+1.15*t,a,r),c.clone().multiplyScalar(rand()*.7));
  }
  threads.draw(scene,.63);ticks.draw(scene);dust.draw(scene,.95,.092);streaks.draw(scene,.69);
  const light=glow(scene,v(),0x38ffe1,10,10,.65);
  const star=glow(scene,v(),0xf0ffff,1.7);
  const flare=glow(scene,v(),0x96fff6,19,.27,.87);
  shot.move=(t,fit)=>{
    const z=-9+38*t;
    const pos=axis(z);
    const target=axis(z+9);
    pos.x+=.7*sin(TAU*t);pos.y+=.39*cos(7*t);
    target.x-=4*(1-2*t)*fit;
    camera.position.copy(pos);camera.lookAt(target);
    camera.rotateZ(-.98+2.2*t+.45*sin(t*6));
    for(const g of [light,star,flare])g.position.copy(axis(z+15));
  };
  return shot;
}


// Travelling entre les cadres d’une galerie lumineuse.
function exhibition(){
  const shot=view(59),{scene,camera}=shot,rand=randomSource(8506);
  const frames=batch(),specks=batch(),tracks=batch();
  const sea=color(0x66ffde),sky=color(0x549fff),white=color(0xe0ffff);
  scene.fog=new T.FogExp2(0x081b30,.055);
  function frame(z){
    const roll=.66*sin(z*.154)+z*.043,a=cos(roll),b=sin(roll);
    return (x,y)=>v(a*x-b*y+sin(z*.19),a*y+b*x,-z);
  }
  for(let i=0;i<18;i++){
    const z=i*2.9-4,pos=frame(z),tint=i%3?sky:sea;
    const rect=new T.CurvePath();
    const corners=[[-4,-2.5],[4,-2.5],[4,2.5],[-4,2.5]];
    corners.forEach(([x,y],j)=>{
      rect.add(new T.LineCurve3(pos(x,y),pos(...corners[(j+1)%4])));
      if((j+i)%2===0)glow(scene,pos(x,y),tint,2,2,.56);
      frames.path(1,t=>pos(x*(1-t*.16),y),white);
      frames.path(1,t=>pos(x,y*(1-t*.19)),white);
    });
    const trace=(t,k)=>rect.getPoint(t).multiplyScalar(1+k).setZ(-z);
    for(let j=0;j<5;j++)frames.path(104,t=>trace(t,j*.044),tint.clone().multiplyScalar(j?.13:.92));
    ribbon(scene,104,(t,j)=>trace(t,j*.12),(_,j)=>tint.clone().multiplyScalar(j?0:.45),.8,true);
    for(let j=0;j<40;j++)frames.path(1,t=>pos(j*.19-3.74,2.7+t*(j%5?.048:.17)),tint);
  }
  for(let i=0;i<1050;i++){
    const z=rand()*50,x=(rand()-.5)*11,y=(rand()-.5)*8;
    specks.point(frame(z)(x,y),rand()>.5?sea:white);
    if(i%11===0)tracks.path(10,t=>frame(z+4*t)(x,y),t=>sky.clone().multiplyScalar(t*.51));
  }
  frames.draw(scene);specks.draw(scene,.85,.085);tracks.draw(scene);
  glow(scene,v(0,0,-38),0x51d5ff,24,17,.92);
  shot.move=(t,fit)=>{
    const z=-9+42*t;
    camera.position.copy(frame(z)(.75*sin(t*TAU),.4*cos(t*TAU)));
    camera.lookAt(frame(z+10)(0,0));
    camera.rotateZ(.69*sin(z*.154)+z*.043-.36*fit);
  };
  return shot;
}

// Survol du circuit. Les pistes changent de direction à 45° autour du processeur.
function board() {
  const shot=view(52),{scene,camera}=shot,rand=randomSource(456);
  lights(scene);
  scene.fog=new T.FogExp2(0x0b2540,.053);
  const blocks=[],lamps=[],lanes=[],dots=batch(),paths=batch();
  blocks.push([0,-.17,0,45,.3,45,0x051224]);
  const cardinal=(side,x,y,z)=>[v(x,y,z),v(z,y,-x),v(-x,y,-z),v(-z,y,x)][side];
  for(let side=0;side<4;side++) {
    for(let i=0;i<36;i++) {
      const x=(i-17.5)*.117;
      const pin=cardinal(side,x,.075,2.52);
      blocks.push([pin.x,pin.y,pin.z,.075,.12,.48,0xb2d9e3,side*PI/2]);
      const lead=3+.062*(18-Math.abs(i-17.5))+.36*Math.floor(i/6);
      const bend=x*1.9;
      const trail=[cardinal(side,x,.012,2.67),cardinal(side,x,.012,lead),
        cardinal(side,bend,.012,lead+Math.abs(x-bend)),cardinal(side,bend,.012,16)];
      const hot=i%5===1||i%7===0;
      const hex=hot?(i%2?0x28ebdb:0x47a4ff):0x224163;
      for(let j=0;j<3;j++){
        const a=trail[j],b=trail[j+1],m=a.clone().lerp(b,.5);
        lamps.push([m.x,m.y,m.z,hot?.041:.022,.018,a.distanceTo(b)+.01,hex,Math.atan2(b.x-a.x,b.z-a.z)]);
      }
      if(hot) {
        const curve=new T.CurvePath();
        for(let j=0;j<3;j++)curve.add(new T.LineCurve3(trail[j],trail[j+1]));
        lanes.push({curve,offset:rand(),speed:.56+rand(),sign:i%3===0?-1:1});
      }
    }
  }
  for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
    const x=i*1.1,z=j*1.1;
    if(Math.abs(x)<4.4||Math.abs(z)<4.4) {
      if(Math.abs(x)>6||Math.abs(z)>6) {
        if(rand()>.16)continue;
      } else continue;
    }
    const w=.28+rand()*.77,h=.09+1.24*pow(rand(),4),d=.42+rand()*.62;
    blocks.push([x,h/2,z,w,h,d,0x0c243d],[x,h+.025,z,w*.94,.045,d*.94,0x233d59]);
    for(let k=0;k<6;k++){
      const dz=z+d*(k-2.5)/6;
      for(const sign of [-1,1])blocks.push([x+sign*w*.5,.065,dz,.085,.12,.05,0x577692]);
    }
    if(rand()>.58){
      lamps.push([x,h+.052,z-d*.31,w*.62,.018,.024,rand()>.54?0x31ffe4:0x538fff]);
      dots.point(v(x,h+.1,z),color(0x5dfce4));
    }
  }
  for(let i=0;i<640;i++) {
    const x=rand()*32-16,z=rand()*32-16;
    paths.path(1,t=>v(x,.004,z+rand()*.05+t*1.8),color(0x1b395c));
  }
  for(const [w,y,h,c] of [[4.84,.22,.4,0x14293e],[4.62,.45,.07,0x85e2ef],[4.53,.54,.12,0x193750],[4.27,.62,.06,0x6bb2cd],[4.19,.67,.1,0x07172b]]) {
    blocks.push([0,y,0,w,h,w,c]);
  }
  const cover=surface(1024,1024,(ctx,w,h)=>{
    ctx.fillStyle='#06192f';ctx.fillRect(0,0,w,h);
    for(let i=0;i<900;i++){
      ctx.fillStyle='rgba(120,197,245,'+rand()*.11+')';ctx.fillRect(0,rand()*h,w,1);
    }
    ctx.lineWidth=3;ctx.strokeStyle='#4b9eb6';ctx.strokeRect(28,28,w-56,h-56);
    ctx.textAlign='center';ctx.fillStyle='#dbfaff';ctx.font='800 245px Unbounded, Arial';
    ctx.fillText('MCA',512,590,840);
    ctx.font='500 33px "Geist Mono", monospace';ctx.fillStyle='#81efef';
    ctx.fillText('M E H M E T   C A N   A S L A N',512,690);
    for(let i=0;i<55;i++){
      ctx.fillRect(92+i*15.3,88,5,i%6===0?37:16);
      ctx.fillRect(92+i*15.3,932,5,i%6===0?-37:-16);
    }
  });
  const lid=mesh(scene,new T.PlaneGeometry(4.18,4.18),new T.MeshBasicMaterial({map:cover}),0,.723,0);
  lid.rotation.x=-PI/2;
  for(let side=0;side<4;side++){
    for(let i=0;i<4;i++) {
      const p=cardinal(side,i-1.5,.74,2.11);
      lamps.push([p.x,p.y,p.z,.88,.042,.029,0x52ffed,side*PI/2]);
    }
    const a=cardinal(side,2.12,.8,2.12);
    glow(scene,a,0x1affd0,2,2,.73);glow(scene,a,0xc3ffff,.35);
  }
  instances(scene,blocks,new T.MeshStandardMaterial({roughness:.37,metalness:.43}));
  instances(scene,lamps,new T.MeshBasicMaterial());
  paths.draw(scene,.6);dots.draw(scene,.77,.31);
  const signal=new T.InstancedMesh(new T.SphereGeometry(.068,8,6),new T.MeshBasicMaterial({color:0xe1ffff}),lanes.length);
  signal.instanceMatrix.setUsage(T.DynamicDrawUsage);signal.frustumCulled=false;scene.add(signal);
  const sparks=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(lanes.length*3),3);
  sparks.setAttribute('position',positions);
  const pulses=new T.Points(sparks,new T.PointsMaterial({map:halo,color:0x32ffed,size:1.75,...lightFX}));
  pulses.frustumCulled=false;scene.add(pulses);
  const matrix=new T.Matrix4();
  const rim=new T.PointLight(0x36e7ff,52,15);scene.add(rim);
  shot.move=(t,fit)=>{
    const u=t-.5;
    const distance=7.6+Math.abs(u)*8+3.45*(1/fit-1);
    const turn=.32+u*2.7;
    const pitch=.87-.47*sin(u*6);
    camera.position.set(distance*sin(turn)*cos(pitch),distance*sin(pitch),distance*cos(turn)*cos(pitch)-u*17);
    camera.lookAt(0,.35,-u*13);camera.rotateZ(u*-.56-.095);
    rim.position.set(3.2*cos(t*TAU),2,3.8*sin(t*TAU));
    lanes.forEach(({curve,offset,speed,sign},i)=>{
      const p=curve.getPoint((offset+2+t*speed*sign)%1);
      p.y=.083;
      signal.setMatrixAt(i,matrix.makeTranslation(p.x,p.y,p.z));positions.setXYZ(i,p.x,p.y,p.z);
    });
    positions.needsUpdate=true;signal.instanceMatrix.needsUpdate=true;
  };
  return shot;
}


// Quatre dates suspendues le long de la même courbe que les flux du réseau.
function timeline() {
  const shot=view(56),{scene,camera}=shot,rand=randomSource(869);
  scene.fog=new T.FogExp2(0x0d2044,.049);
  const links=batch(),particles=batch(),stars=batch(),ticks=batch();
  const blue=color(0x5c82ff),orchid=color(0xca98ff),gold=color(0xffcb95);
  const years=Array.from(document.querySelectorAll('#parcours .journey-date'),el=>el.textContent.match(/\d{4}/)?.[0]).filter(Boolean).reverse();
  const labels=[];
  function sample(z,k,s) {
    const a=z*.29+k*PI+s*.68+sin(z*.42)*.62;
    const r=2.36+.44*cos(z*.91+s)+.33*s;
    return v(1.65*r*cos(a)+1.2*sin(z*.49+.5*s),r*sin(a)+s*.62,-z);
  }
  for(const k of [0,1]){
    for(let i=0;i<62;i++) {
      const s=(i-31)/31;
      const tint=(k?blue:orchid).clone().lerp(k?orchid:gold,.5+.48*sin(s*4));
      links.path(210,t=>sample(53*t-15,k,s),t=>tint.clone().multiplyScalar((.12+.87*pow(cos(s*4+t*19),8))*.57));
    }
    for(let i=0;i<7;i++){
      const s=rand()*2-1;
      ribbon(scene,256,(t,j)=>sample(53*t-15,k,s+j*.017),
        t=>gold.clone().lerp(k?blue:orchid,.5+.45*cos(t*36+s)),.69,true);
    }
    for(let i=0;i<8000;i++){
      const z=rand()*52-14,s=rand()*2.5-1.25;
      const p=sample(z,k,s);
      p.x+=.6*(rand()-.5);p.y+=.9*(rand()-.5);
      particles.point(p,(k?blue:orchid).clone().lerp(gold,rand()));
    }
  }
  for(let i=0;i<3000;i++)stars.point(v(rand()*30-15,rand()*17-8,12-rand()*54),color(0xc3ebff));
  links.draw(scene,.6);particles.draw(scene,.82,.075);stars.draw(scene,.65,.046);
  for(let i=0;i<years.length;i++){
    const sign=i%2===0?-1:1;
    const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,
      map:surface(1536,512,(c,w,h)=>{
        c.textAlign='center';c.textBaseline='middle';
        const g=c.createLinearGradient(0,40,0,480);
        g.addColorStop(0,'#ffffff');g.addColorStop(.4,'#e6fcff');g.addColorStop(.82,'#a8b8fc');g.addColorStop(1,'#716dc5');
        c.fillStyle=g;c.font='800 430px Unbounded, Arial';c.fillText(years[i],w*.5,h*.51,w*.95);
      })});
    const label=mesh(scene,new T.PlaneGeometry(5.82,1.94),mat,sign*1.35,.2,-8*i);
    label.rotation.y=-sign*.24;
    labels.push(label);
    const pos=v(sign*1.35,-.96,-8*i);
    glow(scene,pos,0x8e66ff,9,7,.27);glow(scene,pos,0xffb7ad,6,.12,.87);
    for(let k=0;k<41;k++){
      ticks.path(1,t=>v(pos.x+(k-20)*.093,pos.y-t*(k%5?.046:.14),pos.z),color(0xffd9ab));
    }
  }
  ticks.draw(scene,.97);
  shot.move=(t,fit)=>{
    const u=(t-.25)*6;
    const step=Math.floor(u),f=u-step;
    const stage=step+mix(f,ease(f,.17,.83),.54);
    const z=stage*8;
    const pos=-cos(stage*PI);
    camera.position.set(pos*.92,.29*sin(stage*PI),6.85-z);
    camera.lookAt(pos*1.19,.1,-z);camera.rotateZ(.18*sin(stage*PI));
    labels.forEach((m,i)=>{
      const d=camera.position.z-m.position.z;
      m.position.x=(i%2===0?-1:1)*(.93+.42*fit);
      m.scale.setScalar(Math.min(1,fit*1.23));
      m.material.opacity=ease(d,3.8,5.75)*(1-ease(d,9.3,14));
    });
  };
  return shot;
}


// L’avion est plié en six facettes. Les deux traînées partent réellement du bord des ailes.
function letter() {
  const shot=view(49),{scene,camera}=shot,rand=randomSource(211);
  const plane=new T.Group();
  scene.add(plane);
  const seam=batch(),wind=batch(),stars=batch(),air=batch();
  const nose=v(2.94,0,0),keel=v(-1.85,-.94,0),wingTips=[];
  const mint=color(0x73ffe5),blue=color(0x498cfe);
  for(const s of [-1,1]) {
    const fold=v(-1.76,.03,s*.34),tip=v(-2.87,.21,s*2.15),inner=v(-1.63,-.24,s*.13);
    wingTips.push(tip);
    const top=[0xffffff,s===1?0x8dbfe2:0xb0f9f8,s===1?0xe8feff:0x589ad9];
    const facets=[
      [[nose,fold,tip],top],
      [[nose,fold,inner],[0xd8ffff,0x46709e,0x091734]],
      [[nose,inner,keel],[0x8cdfff,0x263957,0x51cfe1]]
    ];
    for(const [vertices,shades] of facets) {
      const geom=new T.BufferGeometry().setFromPoints(vertices);
      geom.setAttribute('color',new T.Float32BufferAttribute(shades.flatMap(c=>color(c).toArray()),3));
      mesh(plane,geom,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
      for(let j=0;j<3;j++)seam.path(1,t=>vertices[j].clone().lerp(vertices[(j+1)%3],t),color(0xbeffff));
    }
    const a=tip.clone().lerp(fold,.23),b=tip.clone().lerp(fold,.31);
    const r=nose.clone().lerp(a,.15);
    const stripe=new T.BufferGeometry().setFromPoints([a,b,r]);
    mesh(plane,stripe,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x287a98,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    glow(plane,tip,0x5efde7,1.3,1.3,.83);
  }
  seam.draw(plane,.88);
  glow(plane,nose,0x8affff,.65,.65,.74);
  const trails=[];
  for(const s of [-1,1]){
    for(let i=0;i<18;i++) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(97*3),3).setUsage(T.DynamicDrawUsage));
      const mat=new T.LineBasicMaterial({...lightFX,color:i%3===0?0x62ffe3:0x5494ff,opacity:i===0?1:.21});
      const line=new T.Line(geo,mat);line.frustumCulled=false;scene.add(line);
      trails.push({s,i,attr:geo.attributes.position});
    }
  }
  for(let i=0;i<180;i++){
    const y=rand()*18-9,z=-1-rand()*12,r=.34+rand()*2;
    wind.path(64,t=>v(t*42-21,y+sin(t*6+r)*r+t*3,z),blue.clone().multiplyScalar(rand()*.18));
  }
  for(let i=0;i<3000;i++){
    const x=rand()*54-24,y=rand()*22-11,z=-rand()*18;
    const c=mint.clone().lerp(blue,rand());
    stars.point(v(x,y,z),c);
    if(i%8===0)air.path(1,t=>v(x+t*.54,y+t*.15,z),c.clone().multiplyScalar(.35*rand()));
  }
  wind.draw(scene,.47);
  const sparks=stars.draw(scene,.96,.095),gust=air.draw(scene,.6);
  glow(scene,v(-5,-2,-6),0x198bff,23,11,.36);
  glow(scene,v(5,2,-5),0x1afcea,21,17,.34);
  const sun=glow(scene,v(6,2,-7),0x97ffea,3.8,3.8,.81);
  glow(scene,sun.position,0x81efff,24,.24,.68);
  shot.move=(t,fit)=>{
    const u=t-.5;
    camera.position.set(0,0,8.35);camera.lookAt(0,0,0);
    plane.position.set((9*u+34*u*u*u)*fit,1.04+u*4.8-.96*cos(u*8),2.6*sin(8*u));
    plane.rotation.set(.92+.65*sin(9*u+.34),-.13+.66*sin(u*8),.19+.23*cos(u*8),'ZYX');
    plane.scale.setScalar(Math.min(.94,fit*1.29));
    plane.updateMatrixWorld();
    const anchors=wingTips.map(p=>plane.localToWorld(p.clone()));
    for(const {s,i,attr} of trails){
      const start=anchors[s===1?1:0];
      const spread=i/18;
      for(let j=0;j<97;j++) {
        const f=j/96,a=f*10+9*u+spread*.9;
        attr.setXYZ(j,start.x-19*f,
          start.y-5.7*f+sin(a)*f*5.2+s*f*spread*1.6,
          start.z-6*f+cos(a+spread)*f*3.1);
      }
      attr.needsUpdate=true;
    }
    sparks.position.x=gust.position.x=-15*u;
    sparks.position.y=gust.position.y=-4*u;
    camera.rotateZ(-.16*cos(u*7)+.21*sin(u*7));
  };
  return shot;
}


// L’animation est calée sur les limites réelles des sections, y compris si un
// accordéon s’ouvre. Le navigateur garde le contrôle de la molette et du tactile.
export function passages(warmView) {
  const chapters=[...document.querySelectorAll('#contenu > section')];
  const panels=chapters.map(el=>el.firstElementChild);
  const factories=[iris,exhibition,board,timeline,letter],shots=[];
  if(chapters.length!==factories.length+1)return;
  const layer=document.createElement('div');
  layer.className='passage';layer.hidden=true;layer.setAttribute('aria-hidden','true');
  const canvas=document.createElement('canvas');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  layer.append(canvas);document.body.prepend(layer);
  const jump=document.createElement('a');
  jump.className='next-chapter';jump.hidden=true;
  const arrow=document.createElement('span');
  arrow.textContent='↓';arrow.setAttribute('aria-hidden','true');
  jump.append(arrow);
  const title=document.createTextNode('');
  jump.append(title);
  document.getElementById('contenu').before(jump);
  let on=false,lost=false,dirty=true,lastWidth,lastHeight,lastY,eye,segments,slot=-1;
  let front=null,rear=null,focus,first=true;
  const radar=chapters[0].querySelector('.radar-stage');
  const prepare=i=>{
    if(!shots[i])shots[i]=factories[i]();
    return shots[i];
  };
  const measure=()=>{
    const rects=chapters.map(el=>el.getBoundingClientRect());
    const rx=radar.offsetLeft+radar.offsetWidth/2;
    const ry=radar.offsetTop+radar.offsetHeight/2;
    const pin=panels[0];
    const x=rx-(radar.offsetParent===pin?0:pin.offsetLeft);
    focus={origin:x+'px '+ry+'px',dx:innerWidth/2-rx-(radar.offsetParent===pin?pin.offsetLeft:0),
      dy:rects[0].height-innerHeight*.46-ry};
    segments=rects.slice(1).map((next,i)=>{
      const start=scrollY+Math.max(rects[i].top,rects[i].bottom-innerHeight);
      return {start,end:scrollY+next.top};
    });
    dirty=false;
  };
  const ro=new ResizeObserver(()=>dirty=true);
  chapters.forEach(el=>ro.observe(el));
  function reset() {
    rear?.classList.remove('offstage');rear=null;
    if(!front)return;
    front.classList.remove('travelling','offstage');
    for(const key of ['opacity','transform','transform-origin','--leave'])front.style.removeProperty(key);
    front=null;
  }
  function toggle(enable) {
    if(enable===on)return;
    // Conserver la section lue lors d’une pause ou d’un changement de préférence.
    const reference=chapters.find(el=>el.getBoundingClientRect().bottom>=innerHeight*.5)||chapters.at(-1);
    const top=reference.getBoundingClientRect().top;
    const anchored=scrollY>0;
    reset();jump.hidden=layer.hidden=true;slot=-1;
    document.body.classList.toggle('en-vol',enable);
    // Le navigateur a pu commencer à viser une ancre avant le chargement du module.
    const target=first&&enable&&location.hash?document.getElementById(location.hash.slice(1)):null;
    const dest=target?.closest('#contenu > .chapter');
    if(dest){
      const box=dest.getBoundingClientRect();
      const last=Math.max(box.top,box.bottom-innerHeight);
      const offset=T.MathUtils.clamp(target.getBoundingClientRect().top-98,box.top,last);
      scrollBy({top:offset,behavior:'instant'});
    }else if(anchored){
      const offset=reference.getBoundingClientRect().top-top;
      if(Math.abs(offset)>.5)scrollBy({top:offset,behavior:'instant'});
    }
    first=false;
    on=enable;eye=lastY=undefined;dirty=true;
    if(enable)chapters.slice(0,-1).forEach(el=>ahead.observe(el));
    else ahead.disconnect();
  }
  // Anticiper la scène suivante pendant la lecture. Les textures et les
  // programmes GPU déjà chargés servent aussi pour le trajet inverse.
  const idle=window.requestIdleCallback||((fn)=>setTimeout(fn,60));
  const ahead=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting||entry.intersectionRatio<.2)continue;
      ahead.unobserve(entry.target);
      const i=chapters.indexOf(entry.target);
      setTimeout(()=>idle(()=>{
        if(!on||lost)return;
        try{
          if(!shots[i]){
            const shot=prepare(i);
            renderer.compileAsync(shot.scene,shot.camera).catch(()=>{});
          }
          idle(()=>{if(on)warmView(chapters[i+1]);});
        }catch(e){fail(e);}
      }),i===0?420:270);
    }
  },{threshold:.2});
  function fail(e) {
    lost=true;toggle(false);console.warn('Défilement classique',e);
  }
  canvas.addEventListener('webglcontextlost',()=>{lost=true;toggle(false);});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;});
  // Le focus clavier doit toujours rejoindre un contenu lisible.
  document.addEventListener('focusin',event=>{
    if(!on||!event.target.matches(':focus-visible'))return;
    const el=event.target.closest('section');
    if(!chapters.includes(el))return;
    const box=el.getBoundingClientRect();
    const item=event.target.getBoundingClientRect();
    const last=Math.max(box.top,box.bottom-innerHeight);
    if(item.top<80||item.bottom>innerHeight||box.top>1||last< -1||front){
      reset();
      const top=T.MathUtils.clamp(event.target.getBoundingClientRect().top-innerHeight*.42,box.top,last);
      scrollBy({top,behavior:'instant'});eye=undefined;dirty=true;
    }
  });
  function panel(i,t,delta,distance) {
    const departing=t<.5,index=i+(departing?0:1);
    const el=panels[index];
    const other=panels[departing?i+1:i];
    if(front!==el||rear!==other)reset();
    const edge=departing?t:1-t;
    const q=ease(edge,.069,.267);
    if(edge<.002){reset();return;}
    front=el;
    rear=other;
    rear.classList.add('offstage');
    el.classList.add('travelling');
    el.classList.toggle('offstage',edge>.24);
    el.style.opacity=String(1-ease(edge,.104,.211));
    if(q===1)return;
    const direction=departing?1:-1;
    const dive=i===0&&departing;
    if(dive)el.style.setProperty('--leave',1-ease(edge,.066,.136));
    const horiz=(i%2?-1:1)*direction;
    const scale=dive?1+q*1.52:1-.31*q;
    el.style.transformOrigin=dive?focus.origin:'50% 50%';
    const y=delta+direction*edge*distance+q*(dive?focus.dy:-direction*innerHeight*.09);
    const x=q*(dive?focus.dx:innerWidth*.054*horiz);
    el.style.transform='translate3d('+x+'px,'+y+'px,0) perspective(1350px) '+
      'rotateX('+(-direction*q*(dive?6:19))+'deg) rotateY('+(q*horiz*(dive?3:16))+'deg) '+
      'rotateZ('+(q*horiz*(dive?-16:4))+'deg) scale('+scale+')';
  }
  function update(dt,calm) {
    toggle(!calm&&!lost);
    if(!on)return;
    const w=innerWidth,h=innerHeight,y=scrollY;
    if(w!==lastWidth||h!==lastHeight) {
      dirty=true;lastWidth=w;lastHeight=h;
    }
    if(!dirty&&y===lastY&&eye===y)return;
    if(dirty)measure();
    lastY=y;
    // Lisser les crans d’une molette. Un lien direct ou une grande enjambée reste instantané.
    eye=eye===undefined||Math.abs(y-eye)>h*.58?y:mix(eye,y,1-Math.exp(-dt*20));
    if(Math.abs(y-eye)<.4)eye=y;
    const i=segments.findIndex(s=>eye>s.start&&eye<s.end);
    if(i===-1){
      reset();slot=-1;jump.hidden=layer.hidden=true;return;
    }
    const {start,end}=segments[i];
    const t=(eye-start)/(end-start);
    panel(i,t,y-eye,end-start);
    const a=ease(Math.min(t,1-t),.133,.231);
    if(!a){jump.hidden=layer.hidden=true;return;}
    // Une seule surface WebGL, redessinée uniquement si le point de vue change.
    const dpr=Math.min(devicePixelRatio*1.2,2,Math.sqrt(2950000/(w*h)));
    const width=Math.round(dpr*w),height=Math.round(dpr*h);
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    if(slot!==i) {
      slot=i;layer.dataset.scene=factories[i].name;
      const hash='#'+chapters[i+1].id;
      jump.href=hash;
      title.data=document.querySelector('.mast a[href="'+hash+'"]').firstChild.textContent.trim();
    }
    const cue=ease(Math.min(t,1-t),.24,.32);
    jump.hidden=cue===0;
    if(cue){
      jump.style.opacity=String(cue);
      jump.style.setProperty('--arc',((t-.24)/.52*360)+'deg');
    }
    layer.hidden=false;
    layer.style.opacity=String(a);
    prepare(i).paint(renderer,w/h,t);
  }
  return (dt,calm)=>{
    try{update(dt,calm);}catch(error){fail(error);}
  };
}

// Les deux vignettes reprennent les décors des transitions à l’échelle de la section.
export function makeChronicle(host,renderer){
  const shot=timeline();
  const items=Array.from(document.querySelectorAll('#parcours li'));
  let current=.75,target=.75;
  items.forEach((item,index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label',item.querySelector('.journey-date').textContent+' — '+item.querySelector('h4').textContent);
    button.setAttribute('aria-pressed',String(index===0));
    const show=()=>{
      if(host.dataset.pose===String(index))return;
      target=.75-index/6;host.dataset.pose=String(index);
      for(const row of items)row.querySelector('button').setAttribute('aria-pressed',String(row===item));
    };
    button.onclick=show;
    button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show();});
    button.onfocus=show;
    item.append(button);
  });
  return (dt,t,calm)=>{
    current=calm?target:mix(current,target,1-Math.exp(-dt*8));
    shot.paint(renderer,host.clientWidth/host.clientHeight,current+(calm?0:.006*sin(t*1.1)));
    host.classList.add('ready');
  };
}

export function makePaper(host,renderer){
  const shot=letter();
  let current=.48,target=.48;
  host.addEventListener('pointermove',e=>{
    const rect=host.getBoundingClientRect();
    target=.33+.24*(e.clientX-rect.left)/rect.width;
  });
  host.onpointerleave=()=>{target=.48;};
  host.onclick=()=>document.getElementById('nom').focus();
  document.querySelectorAll('#contact-form input:not([type=hidden]),#contact-form textarea').forEach((input,i)=>{
    input.addEventListener('focus',()=>{target=.36+i*.061;});
    input.addEventListener('blur',()=>{target=.48;});
  });
  return (dt,t,calm)=>{
    current=calm?.48:mix(current,target,1-Math.exp(-dt*5.7));
    shot.paint(renderer,host.clientWidth/host.clientHeight,current+(calm?0:.018*sin(t*1.23)));
    host.classList.add('ready');
  };
}
