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
        r = mix(r*1.14, 1.13 + (r-.61)*.63,aperture);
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

export function makeRadar(host, renderer) {
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-3.3,3.3,3.3,-3.3,.1,30);
  camera.position.z=9;
  const tint=new THREE.Color(0x76f5d6),target=tint.clone();
  const iris=createIris(THREE,tint);
  iris.position.z=-.6;
  scene.add(iris);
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
    if(index!==last)change(index,calm);
    age=calm?10:age+dt;
    const k=calm?1:1-Math.exp(-dt*12);
    tint.lerp(target,k);
    aperture+=((active?1:0)-aperture)*k;
    mx+=((calm?0:px)-mx)*k;my+=((calm?0:py)-my)*k;
    const pulse=Math.exp(-age*4.4);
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
      hoop.rotation.x=(i%2?.18:-.18)+pulse*.32;
    });
    rays.forEach(({direction,dot},i)=>{
      const f=calm?.56:(t*.18+i*.337)%1;
      dot.visible=i!==index;dot.position.copy(direction).multiplyScalar(1.04+f*1.28);
      dot.material.opacity=.8*Math.sin(f*PI);
    });
    renderer.render(scene,camera);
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
