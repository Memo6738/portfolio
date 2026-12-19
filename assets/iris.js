export function createIntelligence(THREE, environment) {
  const group = new THREE.Group(), petals = [], orbit = new THREE.Group();
  const metal = new THREE.MeshPhysicalMaterial({color:0x50687c, metalness:1, roughness:.16, clearcoat:1, clearcoatRoughness:.24, envMap:environment, envMapIntensity:1.5});
  const porcelain = new THREE.MeshPhysicalMaterial({color:0xd6e8f4,metalness:.65,roughness:.24,clearcoat:1,envMap:environment,envMapIntensity:1.2,iridescence:.35,iridescenceIOR:1.35});
  const lightMaterial = new THREE.MeshBasicMaterial({color:new THREE.Color(.35,1.3,1.9)});
  const lifeTime={value:0},lifeForce={value:0};
  [metal,porcelain].forEach(material=>{
    material.onBeforeCompile=shader=>{
      shader.uniforms.uLifeTime=lifeTime;shader.uniforms.uLifeForce=lifeForce;
      shader.vertexShader='uniform float uLifeTime; uniform float uLifeForce;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float breath=sin(position.y*3.2+position.x*2.1-uLifeTime*1.7);
        transformed+=normal*breath*(.018+uLifeForce*.035);`);
    };
    material.customProgramCacheKey=()=> 'mca-living-ribbon-v1';
  });
  group.add(orbit);
  // Rubans chanfreinés : huit faces par section pour des reflets continus sur les bords.
  function ribbon(offset) {
    const positions=[],indices=[],N=160;
    const profile=[[-1,-.55],[-.93,-1],[.93,-1],[1,-.55],[1,.55],[.93,1],[-.93,1],[-1,.55]], C=profile.length;
    for(let i=0;i<=N;i++){
      const u=i/N,a=u*2.7-1.35,r=1.65+Math.sin(u*Math.PI)*.34;
      const center=new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,.42*Math.sin(u*Math.PI*2+offset));
      const radial=new THREE.Vector3(Math.cos(a),Math.sin(a),.28*Math.cos(u*Math.PI*2)).normalize();
      const normal=new THREE.Vector3(0,0,1).cross(radial).normalize().cross(radial).normalize();
      const width=.035+Math.pow(Math.sin(u*Math.PI),.7)*.32;
      profile.forEach(([w,h])=>{const p=center.clone().addScaledVector(radial,w*width).addScaledVector(normal,h*.055);positions.push(p.x,p.y,p.z);});
      if(i<N)for(let f=0;f<C;f++){const a=i*C+f,b=i*C+(f+1)%C;indices.push(a,b,b+C,a,b+C,a+C);}
    }
    for(let i=1;i<C-1;i++)indices.push(0,i+1,i,N*C,N*C+i,N*C+i+1);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
  }
  for(let i=0;i<7;i++){
    const pivot=new THREE.Group(), a=i*Math.PI*2/7;
    pivot.rotation.set(.45*Math.sin(a),.55*Math.cos(a),a);
    const mesh=new THREE.Mesh(ribbon(i*.7),i%3===0?porcelain:metal);pivot.add(mesh);
    const trailPoints=[];
    for(let k=0;k<=70;k++){const u=k/70,a=u*2.7-1.35,r=1.65+Math.sin(u*Math.PI)*.34;trailPoints.push(new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,.42*Math.sin(u*Math.PI*2+i*.7)+.07));}
    const curve=new THREE.CatmullRomCurve3(trailPoints);
    const seam=new THREE.Mesh(new THREE.TubeGeometry(curve,90,.01,5,false),lightMaterial);pivot.add(seam);
    orbit.add(pivot);petals.push({pivot,a,mesh,curve});
  }
  const core = new THREE.Mesh(new THREE.TorusKnotGeometry(.42,.095,150,14,2,3),porcelain);group.add(core);
  const center=new THREE.Mesh(new THREE.SphereGeometry(.21,24,16),lightMaterial);group.add(center);
  const aura = new THREE.Group(); group.add(aura);
  const points=[];
  for(let i=0;i<210;i++){const y=1-2*(i+.5)/210,a=i*2.39996323,r=Math.sqrt(1-y*y)*.83;points.push(Math.cos(a)*r,y*.83,Math.sin(a)*r);}
  aura.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3)),new THREE.PointsMaterial({color:0xa9d9f6,size:.023,transparent:true,opacity:.8,depthWrite:false})));
  const couriers=new THREE.InstancedMesh(new THREE.SphereGeometry(.045,9,7),lightMaterial,42);couriers.frustumCulled=false;orbit.add(couriers);
  const dummy=new THREE.Object3D(),point=new THREE.Vector3();
  const ripples=[0,1,2].map(i=>{const m=new THREE.Mesh(new THREE.TorusGeometry(.8,.007,4,100),new THREE.MeshBasicMaterial({color:0x78d5ff,transparent:true,opacity:0,depthWrite:false}));m.rotation.x=i*.6;m.rotation.y=i*.4;group.add(m);return m;});
  const hit=new THREE.Mesh(new THREE.SphereGeometry(2.4,16,12),new THREE.MeshBasicMaterial({visible:false}));group.add(hit);
  let spread=0,followX=0,followY=0;
  return {group,core,hit,metal,orbit,update(dt,t,{expanded=false,entry=1,burst=0,pointerX=0,pointerY=0,calm=false,transit=0}={}){
    const target=Math.max(expanded?1:0,transit*1.6);spread=calm?target:spread+(target-spread)*(1-Math.exp(-dt*3.2));
    followX+=(pointerX-followX)*(1-Math.exp(-dt*2.5));followY+=(pointerY-followY)*(1-Math.exp(-dt*2.5));
    lifeTime.value=t;lifeForce.value=calm?0:.35+burst*.6+Math.abs(followX)*.3;
    const reveal=calm?1:entry, appear=1-Math.pow(1-reveal,3);
    petals.forEach(({pivot,a},i)=>{
      const breathing=calm?0:Math.sin(t*1.1+i*.7)*.065;
      const opening=spread*.75+(1-appear)*2.1+burst*.2+breathing;
      pivot.position.set(Math.cos(a)*opening,Math.sin(a)*opening,spread*Math.sin(i)*.45+breathing*.7);
      pivot.rotation.x=.45*Math.sin(a)+spread*.65+(calm?0:Math.sin(t*.55+i)*.12);
      pivot.rotation.y=.55*Math.cos(a)+spread*.3;
      pivot.rotation.z=a+(calm?0:t*.065*(i%2?1:-1))+spread*.2+followX*.08;
      pivot.scale.setScalar(.78+appear*.22);
      pivot.updateMatrix();
      for(let j=0;j<6;j++){
        const f=calm?j/6:(t*(.13+i*.012)+j/6)%1;
        point.copy(petals[i].curve.getPointAt(f)).applyMatrix4(pivot.matrix);
        dummy.position.copy(point);dummy.scale.setScalar(.35+Math.pow(Math.sin(f*Math.PI),2)*(1+burst*1.4));dummy.updateMatrix();couriers.setMatrixAt(i*6+j,dummy.matrix);
      }
    });
    couriers.instanceMatrix.needsUpdate=true;
    orbit.rotation.y=calm?-.25:Math.sin(t*.23)*.3+followX*.36;
    orbit.rotation.x=calm?.12:Math.sin(t*.19)*.18+followY*.26;
    core.rotation.set(t*.13,t*.18,t*.07);aura.rotation.y=t*.07;
    core.visible=transit<.48;center.visible=transit<.48;
    center.scale.setScalar((1+Math.sin(t*2.4)*.1)*(1-Math.min(1,transit*1.8)));
    aura.scale.setScalar(1+transit*7+(calm?0:Math.sin(t*.8)*.04));aura.children[0].material.opacity=.8*(1-Math.min(1,transit*1.4));
    ripples.forEach((m,i)=>{const f=calm?0:(t*.15+i/3)%1;m.scale.setScalar(.75+f*2.4);m.material.opacity=(1-f)*.16*(1-transit);m.visible=!calm&&transit<.8;});
    group.scale.setScalar(.8+appear*.2);
  }};
}
