import * as THREE from 'three';
import { SVGLoader } from './vendor/SVGLoader.js';

// La géométrie du radar est indépendante de la scène plein écran.
// Un seul tracé paramétrique forme les fibres de l’iris et réagit à la sélection.
function createIris(THREE, color) {
  const fibers = 68, steps = 180, data = new Float32Array(fibers * steps * 6);
  let offset = 0;
  for (let j = 0; j < fibers; j++) {
    for (let i = 0; i < steps; i++) {
      for (let v = 0; v < 2; v++) {
        data[offset++] = (i+v) * Math.PI * 2 / steps;
        data[offset++] = j * Math.PI * 2 / fibers;
        data[offset++] = 0;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data,3));
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{ time:{value:0}, pulse:{value:0}, aperture:{value:0}, tint:{value:color} },
    vertexShader:`
      uniform float time;
      uniform float pulse;
      uniform float aperture;
      varying float strength;
      void main() {
        float a = position.x, layer = position.y;
        float phase = layer + 3.0*a + .45*sin(2.0*a + time);
        float wave = sin(phase+.7*time);
        float z = .28*cos(phase+.7*time);
        float r = .61 + .17*wave + .07*cos(5.0*a + layer*2.0 - time)
                  + .07*sin(2.0*a - time + layer) + pulse*.105;
        r = mix(r*1.26, 1.16 + (r-.61)*.63,aperture);
        float twist = a + .17*sin(layer - time*.35) + .4*z;
        vec3 p = vec3(r*cos(twist),r*sin(twist),z);
        strength = (.21 + .6*(z+.28) + .15*cos(layer+a*4.0-time*2.0))*(1.-aperture*.67);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float strength;
      void main() {
        vec3 light = mix(tint, vec3(1.),smoothstep(.42,.85,strength)*.63);
        gl_FragColor = vec4(light, clamp(strength*.68,.065,.75));
        #include <colorspace_fragment>
      }`
  });
  const iris = new THREE.LineSegments(geometry,material);
  iris.frustumCulled = false;
  return iris;
}


const PI = Math.PI;
const clip = x => Math.min(1,Math.max(0,x));
const ease = x => 1-(1-clip(x))**3;
const TAU = 2*PI;

// Même tracé pour la pastille, le volume central et la fiche détaillée.
// Les côtés et le biseau sont des surfaces distinctes éclairées dans l’espace de la caméra.
function emblem(slug, colour) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill-rule="evenodd">'+window.toolOutlines[slug]+'</svg>';
  const {paths} = new SVGLoader().parse(svg);
  const shapes = paths.flatMap(path=>SVGLoader.createShapes(path));
  const edge = ({perplexity:.095,claude:.105,chatgpt:.125,gemini:.24,mistral:.18,copilot:.17,n8n:.1})[slug];
  const geometry = new THREE.ExtrudeGeometry(shapes,{
    depth:3.1,curveSegments:12,bevelSegments:4,bevelThickness:edge*1.55,
    bevelEnabled:true,bevelSize:edge,bevelOffset:-edge*.35
  });
  geometry.center();
  geometry.rotateX(PI);
  geometry.computeBoundingBox();
  const box=geometry.boundingBox.getSize(new THREE.Vector3());
  const scale=(slug==='n8n'?1.87:slug==='mistral'?1.46:1.64)/Math.max(box.x,box.y);
  geometry.scale(scale,scale,scale);
  const material = new THREE.ShaderMaterial({
    uniforms:{tint:{value:new THREE.Color(colour).convertLinearToSRGB()}, sheen:{value:0}, phase:{value:0}},
    vertexShader:`
      varying vec3 normalV;
      varying vec3 pos;
      void main(){
        normalV=normalize(normalMatrix*normal);
        pos=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 normalV;
      varying vec3 pos;
      uniform vec3 tint;
      uniform float sheen;
      uniform float phase;
      void main(){
        vec3 n=normalize(normalV);
        vec3 R=reflect(vec3(0.,0.,-1.),n);
        float face=smoothstep(.72,.96,n.z);
        float h=pos.y*.48+pos.x*.17+.48;
        float strip=cos((R.y+R.x*.41)*9.+h*1.2+phase);
        float gleam=smoothstep(.84,1.,strip);
        vec3 side=tint*(.16+.38*pow(max(0.,strip+.02),2.)+.5*pos.z);
        side+=vec3(.69,.86,.95)*gleam*.53;
        vec3 porcelain=mix(tint*.74,tint*1.08,h)+vec3(.32)*smoothstep(.59,1.0,h);
        porcelain+=gleam*.14;
        vec3 c=mix(side,porcelain,face);
        float bevel=smoothstep(.22,.7,n.z)*(1.-smoothstep(.78,.97,n.z));
        c+=bevel*(tint*.34+vec3(.41,.44,.47));
        float highlight=exp(-pow(abs((pos.x-pos.y*.44-sheen)*6.),2.));
        c+=vec3(.7,.82,.94)*highlight*.7;
        c+=pow(1.-abs(n.z),4.)*tint*.53;
        gl_FragColor=vec4(c,1.);
      }`
  });
  const piece = new THREE.Mesh(geometry,material);
  piece.visible=false;
  return piece;
}

// Le nuage naît sur la station, décrit une spirale puis épouse les arêtes du volume.
function stream(count) {
  const positions=new Float32Array(count*3);
  const geometry=new THREE.BufferGeometry();
  const attr=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',attr);
  const material=new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    uniforms:{colour:{value:new THREE.Color()},amount:{value:0},size:{value:4}},
    vertexShader:`
      uniform float size;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=size;
      }`,
    fragmentShader:`
      uniform vec3 colour;
      uniform float amount;
      void main(){
        float d=distance(gl_PointCoord,vec2(.5));
        gl_FragColor=vec4(colour,amount*(1.-smoothstep(.04,.5,d)));
        #include <colorspace_fragment>
      }`
  });
  const points=new THREE.Points(geometry,material);
  points.frustumCulled=false;
  points.visible=false;
  const direction=new THREE.Vector3();
  return {points, draw(mesh,angle,t,tint,size) {
    points.visible=t<.97;
    if(!points.visible) return;
    mesh.updateMatrix();
    const src=mesh.geometry.attributes.position;
    material.uniforms.colour.value.copy(tint);
    material.uniforms.amount.value=clip((1-t)*3.2)*.94;
    material.uniforms.size.value=size;
    for(let i=0;i<count;i++){
      const seed=i*.61803398875%1;
      const u=clip((t-seed*.22)*1.44);
      const f=u*u*(3-2*u);
      const spin=angle+f*(2.5+seed*3.6)+(i%2?1:-1)*.92*Math.sin(u*PI);
      const radius=2.376*(1-f)+Math.sin(i*12.7)*.29*Math.sin(u*PI);
      direction.fromBufferAttribute(src,(i*101)%src.count).applyMatrix4(mesh.matrix);
      attr.setXYZ(i,Math.sin(spin)*radius+direction.x*f,Math.cos(spin)*radius+direction.y*f,direction.z*f+.45*Math.sin(u*PI+i));
    }
    attr.needsUpdate=true;
  }};
}

// Points répartis sur des courants elliptiques. Le déplacement et la profondeur
// sont calculés sur la carte graphique sans recréer de géométrie à chaque image.
function currents(tint) {
  const size=innerWidth<700?7400:15800;
  const dots=new Float32Array(3*size);
  let seed=315;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<size;i++){
    dots[i*3]=rnd()*2*Math.PI;
    dots[i*3+1]=rnd();
    dots[i*3+2]=rnd();
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(dots,3));
  const mat=new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    uniforms:{clock:{value:0},tint:{value:tint},react:{value:0},dim:{value:0},size:{value:1}},
    vertexShader:`
      uniform float clock, size, react, dim;
      varying float strength, heat;
      void main(){
        float noise=position.z;
        float band=position.y;
        float a=position.x+clock*(.066+.038*band);
        float shift=2.*a-clock*.25+band*2.7;
        float z=sin(shift)*.65+cos(a+clock*.24)*.33;
        float width=.075+.11*(1.+cos(shift*2.6+a));
        float r=1.69+.38*cos(shift)+.15*sin(3.*a+band*2.+clock*.45)
               +width*(noise-.5)+react*.18;
        r+=smoothstep(.7,1.,band)*.73;
        float glow=pow(noise,17.);
        heat=.2+.8*(.5+.5*cos(a+band*2.+clock*.22));
        strength=(.16+.5*glow+.2*pow(max(0.,z),2.))*(.8+.2*sin(a*8.+clock))
              *(1.-.56*dim);
        vec3 p=vec3(cos(a)*r,sin(a)*r,z*.52);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=max(1.,size*(.52+.72*glow));
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float strength, heat;
      void main(){
        float edge=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));
        vec3 hue=mix(vec3(.115,.36,.95),tint,heat);
        gl_FragColor=vec4(hue,edge*strength);
        #include <colorspace_fragment>
      }`
  });
  const points=new THREE.Points(geo,mat);
  points.frustumCulled=false;
  points.position.z=-1.52;
  return points;
}

// Le guide emploie la même caméra que les emblèmes et le modèle articulé de Mica.
async function makePilot(renderer) {
  const {setup,sculpture,coach,paint,lit,alloy}=await import('./studio.js?v=galerie-1');
  const {scene}=setup(renderer,6.6,6.6);
  const model=sculpture();
  const animate=coach(model,{ice:paint(0xdbf2ff),steel:alloy(0x94b2c8,.78,.26),
    graphite:alloy(0x14334c,.63,.36),glass:alloy(0x030f23,.6,.18),accent:lit(0x76f5d6),light:0x76f5d6});
  scene.add(model.root);
  return {scene,update(t,x,y,age,calm){
    const greet=calm?0:Math.sin(Math.PI*clip(age/1.76));
    const show=calm?1:ease(age/.62);
    model.spread(0);
    model.root.scale.setScalar(.41*show);
    model.root.position.set(.03,-.12+.05*Math.sin(t*2.26)-.26*(1-show),.06);
    model.root.rotation.set(.03+y*.13,-.11+.18*x-.94*(1-show),.042*Math.sin(t*1.72));
    const pose=!calm&&window.MCA?.guidePose;
    animate(t,{x,y},0,{wave:pose?0:greet,...pose});
  }};
}

export function makeRadar(host, renderer) {
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-3.3,3.3,3.3,-3.3,.1,30);
  camera.position.z=9;
  const tint=new THREE.Color(0x76f5d6),target=tint.clone();
  const iris=createIris(THREE,tint);
  iris.position.z=-.6;
  scene.add(iris);
  const halo=currents(tint);
  scene.add(halo);
  let pilot,loading=false,piloting=false,pilotTime=0;

  const keys=window.MCA.TOOLS.map(([,slug])=>slug);
  const count=keys.length, models=new Map();
  const particles=stream(500);
  scene.add(particles.points);

  const hoops=[1.05,1.39,1.91,2.4].map((r,i)=>{
    const ink=new THREE.MeshBasicMaterial({color:0xaddefa,transparent:true,opacity:i===0?.52:.32,depthWrite:false});
    const arc=new THREE.Mesh(new THREE.TorusGeometry(r,i===0?.009:.005,6,180,PI*(1.15+.15*i)),ink);
    arc.position.z=-.62;
    scene.add(arc);
    return arc;
  });
  const sphere=new THREE.SphereGeometry(.021,10,8);
  const rays=Array.from({length:count},(_,i)=>{
    const a=i*TAU/count;
    const direction=new THREE.Vector3(Math.sin(a),Math.cos(a),0);
    const line=new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([direction.clone().multiplyScalar(1.04),direction.clone().multiplyScalar(2.376)]),
      new THREE.LineBasicMaterial({color:0xbadfff,transparent:true,opacity:.23}));
    const dot=new THREE.Mesh(sphere,new THREE.MeshBasicMaterial({color:0xc2eaff,transparent:true,opacity:.75}));
    scene.add(line,dot);
    return {direction,dot};
  });
  const wave=new THREE.Mesh(new THREE.TorusGeometry(1,.008,6,144),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
  scene.add(wave);
  let mx=0,my=0,px=0,py=0;
  host.addEventListener('pointermove',ev=>{
    if(ev.pointerType==='touch')return;
    const b=host.getBoundingClientRect();
    px=2*(ev.clientX-b.left)/b.width-1;
    py=2*(ev.clientY-b.top)/b.height-1;
  });
  host.addEventListener('pointerleave',()=>{px=py=0;});
  let last=-1,active=null,outgoing=null,age=10,aperture=0,angle=0;
  function change(index,calm) {
    if(outgoing)outgoing.visible=false;
    outgoing=active;
    active=null;
    target.set(host.dataset.color||'#76f5d6');
    if(index>=0){
      const slug=keys[index];
      if(!models.has(slug)){
        const mesh=emblem(slug,host.dataset.color);
        scene.add(mesh);models.set(slug,mesh);
      }
      active=models.get(slug);
      angle=index*TAU/count;
      active.visible=true;
    }
    age=calm?10:0;
    last=index;
    host.dataset.model=keys[index]||'iris';
  }
  return (dt,t,calm)=>{
    const index=Number(host.dataset.selected);
    const requested=host.dataset.pilot==='true';
    if(requested&&!loading){
      loading=true;
      makePilot(renderer).then(model=>{
        pilot=model;
        host.dataset.portrait='loaded';
      }).catch(()=>{host.dataset.portrait='fallback';});
    }
    const showGuide=Boolean(requested&&pilot);
    if(showGuide!==piloting){piloting=showGuide;pilotTime=0;}
    if(showGuide)pilotTime+=dt;
    if(index!==last)change(index,calm);
    age=calm?10:age+dt;
    const k=calm?1:1-Math.exp(-dt*12);
    tint.lerp(target,k);
    aperture+=((active||showGuide?1:0)-aperture)*k;
    mx+=((calm?0:px)-mx)*k;my+=((calm?0:py)-my)*k;
    const pulse=Math.exp(-age*4.4);
    const cloud=halo.material.uniforms;
    cloud.clock.value=t;
    cloud.size.value=renderer.domElement.width/345;
    cloud.react.value=pulse;
    cloud.dim.value=aperture;
    halo.rotation.set(-.19+my*.23,.16+mx*.24,.44+mx*.06);
    const uniforms=iris.material.uniforms;
    uniforms.time.value=t*.77;
    uniforms.pulse.value=pulse;
    uniforms.aperture.value=aperture;
    iris.rotation.set(.16*Math.cos(t*.32)+my*.22,.19*Math.sin(t*.25)+mx*.22,t*.09+pulse*.56);
    if(outgoing){
      const exit=clip(age/.19);
      outgoing.rotation.y-=dt*7;
      outgoing.scale.setScalar(Math.max(.001,(1-exit)**2));
      if(exit===1){outgoing.visible=false;outgoing=null;}
    }
    if(active) {
      const appear=clip((age-.05)/.56);
      const spin=1-ease(appear);
      const side=Math.sin(angle)<-.05?-1:1;
      const pop=ease(appear)+.136*Math.sin(PI*clip((age-.24)/.39));
      active.scale.setScalar(Math.max(.001,pop));
      active.position.set(Math.sin(angle)*spin*.78,Math.cos(angle)*spin*.78,.19);
      active.rotation.set(-.14+my*.18+.09*Math.sin(t*1.3)+spin*1.35,
        side*(.29+spin*2.8)+.11*Math.sin(t*1.4)+mx*.16,spin*.95*side+.025*Math.cos(t));
      active.material.uniforms.sheen.value=age<1.12?(age-.66)*4:3+Math.sin(t*1.3)*.65;
      active.material.uniforms.phase.value=Math.sin(t*.67)*1.8;
      particles.draw(active,angle,age/.84,tint,Math.max(2.3,renderer.domElement.width/295));
    }else particles.points.visible=false;
    const f=clip((age-.17)/.71);
    wave.visible=f>0&&f<1;
    wave.scale.setScalar(.87+1.55*ease(f));
    wave.material.color.copy(tint);
    wave.material.opacity=(1-f)**2*.9;
    hoops.forEach((hoop,i)=>{
      hoop.rotation.z=i*1.65+t*.075*(i%2?-1:1)+pulse*.48;
      hoop.rotation.x=(i%2?.18:-.18)+pulse*.32+my*.13;
      hoop.rotation.y=mx*.14;
    });
    rays.forEach(({direction,dot},i)=>{
      const f=calm?.56:(t*.18+i*.337)%1;
      dot.visible=i!==index;dot.position.copy(direction).multiplyScalar(1.04+f*1.28);
      dot.material.opacity=.8*Math.sin(f*PI);
    });
    renderer.render(scene,camera);
    if(showGuide){
      pilot.update(t,mx,my,pilotTime,calm);
      renderer.autoClear=false;
      try{
        renderer.clearDepth();
        renderer.render(pilot.scene,camera);
      }finally{renderer.autoClear=true;}
    }
    host.classList.add('ready');
  };
}

export function makeCourseLogo(host,renderer) {
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1.16,1.16,1.16,-1.16,.1,10);
  camera.position.z=4;
  const model=emblem(host.dataset.tool, getComputedStyle(document.body).getPropertyValue('--tool-color').trim());
  model.visible=true;
  scene.add(model);
  return (dt,t)=>{
    model.rotation.set(-.14+.09*Math.sin(t),.27+.2*Math.sin(t*.85),.025*Math.cos(t));
    model.material.uniforms.phase.value=t;
    model.material.uniforms.sheen.value=(t%6-1.1)*3;
    renderer.render(scene,camera);
    host.classList.add('ready');
  };
}
