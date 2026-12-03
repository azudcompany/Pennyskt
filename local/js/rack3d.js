// Perchero 3D de Penny SKT. three.js r186.
// Cada prenda es una malla curvada con la foto recortada de frente y de espalda (shader propio),
// colgada de una percha que se balancea con física de resorte. Renderiza solo cuando algo se mueve.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RAIL_Y = 1.0, SHOULDER = -0.225, GH = 1.12;
const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
const texCache = new Map();
function loadTex(url){
  if(!url) return Promise.resolve(null);
  if(!texCache.has(url)) texCache.set(url, new Promise(res=>loader.load(url,t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;res(t)},undefined,()=>res(null))));
  return texCache.get(url);
}
// Recorte de una prenda dentro de la hoja de prendas (atlas): cada una queda con su propia textura.
const atlasCache = new Map();
function loadAtlas(url){
  if(!atlasCache.has(url)) atlasCache.set(url,new Promise(res=>{ const im=new Image(); im.crossOrigin='anonymous'; im.onload=()=>res(im); im.onerror=()=>res(null); im.src=url; }));
  return atlasCache.get(url);
}
async function loadCrop(url,r){
  const im=await loadAtlas(url); if(!im) return null;
  const c=document.createElement('canvas'); c.width=r[2]; c.height=r[3];
  c.getContext('2d').drawImage(im,r[0],r[1],r[2],r[3],0,0,r[2],r[3]);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t;
}
function garmentGeometry(w,h,bulge=0.09){
  const g=new THREE.PlaneGeometry(w,h,30,40), p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)/(w/2), v=(p.getY(i)+h/2)/h;
    const across=Math.pow(Math.max(0,1-u*u),0.65);
    const down=0.5+0.5*Math.sin(Math.PI*Math.min(1,v*1.05));
    let z=bulge*w*across*down;
    z+=0.008*Math.sin(v*19+u*2.5)*across*(1-v);
    p.setZ(i,z);
  }
  g.computeVertexNormals(); return g;
}
function garmentMaterial(front,back){
  const m=new THREE.MeshPhysicalMaterial({map:front,side:THREE.DoubleSide,alphaTest:0.5,roughness:0.92,metalness:0,sheen:0.22,sheenRoughness:0.9,sheenColor:new THREE.Color('#fff3e2')});
  m.onBeforeCompile=sh=>{
    sh.uniforms.backMap={value:back||front}; sh.uniforms.hasBack={value:back?1:0};
    sh.fragmentShader='uniform sampler2D backMap;\nuniform float hasBack;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
#ifdef USE_MAP
  vec2 bUv=vec2(1.0-vMapUv.x,vMapUv.y);
  vec4 sampledDiffuseColor;
  if(gl_FrontFacing){ sampledDiffuseColor=texture2D(map,vMapUv); }
  else if(hasBack>0.5){ sampledDiffuseColor=texture2D(backMap,bUv); }
  else { sampledDiffuseColor=vec4(texture2D(map,bUv,6.0).rgb*0.9,texture2D(map,bUv).a); }
  diffuseColor*=sampledDiffuseColor;
#endif`);
  };
  return m;
}
let hookGeo=null, barGeo=null;
function hangerGeometries(){
  if(hookGeo) return [hookGeo,barGeo];
  const V=(x,y)=>new THREE.Vector3(x,y,0);
  hookGeo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.024,-0.012),V(0.022,0.02),V(0,0.032),V(-0.024,0.018),V(-0.02,-0.03),V(0,-0.06),V(0,-0.1)]),60,0.0075,10,false);
  const path=new THREE.CurvePath();
  path.add(new THREE.LineCurve3(V(0,-0.1),V(-0.41,SHOULDER)));
  path.add(new THREE.LineCurve3(V(-0.41,SHOULDER),V(0.41,SHOULDER)));
  path.add(new THREE.LineCurve3(V(0.41,SHOULDER),V(0,-0.1)));
  barGeo=new THREE.TubeGeometry(path,150,0.0075,10,false);
  return [hookGeo,barGeo];
}
// Percha de broches: la prenda cuelga de la cintura.
const CLIP_Y=-0.15;
const clipCache=new Map();
function clipGeometry(w){
  const k=Math.round(w*50)/50;
  if(clipCache.has(k)) return clipCache.get(k);
  const V=(x,y)=>new THREE.Vector3(x,y,0), path=new THREE.CurvePath();
  path.add(new THREE.LineCurve3(V(0,-0.1),V(0,-0.13)));
  path.add(new THREE.LineCurve3(V(0,-0.13),V(-k/2,-0.13)));
  path.add(new THREE.LineCurve3(V(-k/2,-0.13),V(k/2,-0.13)));
  const g=new THREE.TubeGeometry(path,60,0.0075,10,false);
  clipCache.set(k,g); return g;
}
// Prenda en 3D de verdad (armada en Blender, .glb comprimido): volumen real y la espalda de la foto de atrás.
let gltf=null;
function gltfLoader(){
  if(!gltf){ const d=new DRACOLoader(); d.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/libs/draco/gltf/'); gltf=new GLTFLoader(); gltf.setDRACOLoader(d); }
  return gltf;
}
async function buildModel(p){
  const g=await gltfLoader().loadAsync(p.model);
  g.scene.updateMatrixWorld(true);
  const geos=[], maps=[];
  g.scene.traverse(o=>{ if(o.isMesh){ const geo=o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); for(const k of Object.keys(geo.attributes)) if(!['position','normal','uv'].includes(k)) geo.deleteAttribute(k); geos.push(geo);
    const m=o.material; for(const t of [m.map,m.normalMap]) if(t) t.anisotropy=8;
    maps.push({map:m.map,normalMap:m.normalMap||null,normalScale:m.normalScale?m.normalScale.clone():new THREE.Vector2(1,1)}); } });
  const geo=mergeGeometries(geos,true);
  geo.computeBoundingBox(); const bb=geo.boundingBox;
  const h=p.h??GH*(p.scale||1), k=h/(bb.max.y-bb.min.y);
  // arriba al centro en el origen, del mismo alto que las prendas planas
  geo.translate(-(bb.max.x+bb.min.x)/2,-bb.max.y,-(bb.max.z+bb.min.z)/2); geo.scale(k,k,k);
  const top=p.clip?CLIP_Y+0.012:SHOULDER+(p.neck??0.16)*h;
  // tela: color de la foto + relieve (arrugas, costuras y el rib de puños y cintura)
  const mat=()=>maps.map(t=>new THREE.MeshPhysicalMaterial({map:t.map,normalMap:t.normalMap,normalScale:t.normalScale,roughness:0.92,metalness:0,sheen:0.22,sheenRoughness:0.9,sheenColor:new THREE.Color('#fff3e2')}));
  return {geo,w:(bb.max.x-bb.min.x)*k,h,y:top,mat,model:true};
}
const built=new Map();
function buildGarment(p){
  if(built.has(p.id)) return built.get(p.id);
  const pr=(async()=>{
    if(p.model){ try{ return await buildModel(p); }catch(err){ console.warn('Modelo 3D no disponible, va la foto:',err); } }
    const [front,back]=await Promise.all([p.atlas?loadCrop(p.atlas.url,p.atlas.r):loadTex(p.front),loadTex(p.back)]);
    if(!front) return null;
    const asp=front.image.width/front.image.height, h=p.h??GH*(p.scale||1), w=h*asp;
    const geo=garmentGeometry(w,h,p.clip?0.05:0.09);
    const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:front,alphaTest:0.5,side:THREE.DoubleSide});
    const top=p.clip?CLIP_Y+0.012:SHOULDER+(p.neck??0.16)*h;
    return {geo,depth,w,h,y:top-h/2,mat:()=>garmentMaterial(front,back)};
  })();
  built.set(p.id,pr); return pr;
}
function makeMesh(b){const m=new THREE.Mesh(b.geo,b.mat());if(b.depth) m.customDepthMaterial=b.depth;m.castShadow=true;m.receiveShadow=true;m.position.y=b.y;return m}
// Oscurece un poco las prendas de atrás (una o varias telas por prenda).
function tint(mesh,c){ const ms=mesh.material; if(Array.isArray(ms)) ms.forEach(x=>x.color.setScalar(c)); else ms.color.setScalar(c); }
export function webglAvailable(){
  try{ const c=document.createElement('canvas'); return !!(c.getContext('webgl2')||c.getContext('webgl')); }catch(_){ return false; }
}
function setupRenderer(canvas){
  const r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  r.setPixelRatio(Math.min(devicePixelRatio,2)); r.setClearColor(0x000000,0);
  r.toneMapping=THREE.NeutralToneMapping; r.toneMappingExposure=1.0;
  r.shadowMap.enabled=true; r.shadowMap.type=THREE.PCFShadowMap; return r;
}
// side: 1 = luz principal desde la derecha (visor), -1 = desde la izquierda, como entra el sol por las ventanas del local.
function setupLights(scene,renderer,side=1){
  const pm=new THREE.PMREMGenerator(renderer);
  scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture; scene.environmentIntensity=0.35;
  scene.add(new THREE.HemisphereLight('#fff1dc','#3b2b1f',0.55));
  const key=new THREE.DirectionalLight('#ffe8cc',1.7); key.position.set(2.2*side,3.4,3.2);
  key.castShadow=true; key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-3,right:3,top:2.2,bottom:-1.6,near:0.5,far:12});
  key.shadow.bias=-0.0006; key.shadow.normalBias=0.02; key.shadow.radius=4; scene.add(key);
  const rim=new THREE.DirectionalLight('#d6e4ff',0.8); rim.position.set(-2.5*side,2.5,-3); scene.add(rim);
  const fill=new THREE.DirectionalLight('#ffd9b0',0.35); fill.position.set(-3*side,1,2); scene.add(fill);
}
const damp=(a,b,l,dt)=>THREE.MathUtils.damp(a,b,l,dt);
const mod=(a,n)=>((a%n)+n)%n;

export function createRack(container,products,cb={}){
  const canvas=document.createElement('canvas'); canvas.className='rack-canvas'; canvas.setAttribute('aria-hidden','true'); container.appendChild(canvas); canvas.style.touchAction='pan-y';
  const renderer=setupRenderer(canvas), scene=new THREE.Scene(); setupLights(scene,renderer,cb.frame?-1:1);
  const camera=new THREE.PerspectiveCamera(30,1,0.1,50);
  // Con cb.frame el caño 3D se dibuja justo encima del caño del video, con el mismo grosor.
  const railR=cb.frame?0.024:0.017;
  const rail=new THREE.Mesh(new THREE.CylinderGeometry(railR,railR,16,24),new THREE.MeshStandardMaterial({color:'#d9d3c7',metalness:1,roughness:0.28}));
  rail.rotation.z=Math.PI/2; rail.position.y=RAIL_Y; scene.add(rail);
  const hangMat=new THREE.MeshStandardMaterial({color:'#c9c1b2',metalness:0.9,roughness:0.35});
  const [hg1,hg2]=hangerGeometries();
  let readyCount=0, doneCount=0;
  const total=products.length;
  const progress=()=>{ doneCount++; cb.onProgress&&cb.onProgress(readyCount,total); if(doneCount===total&&readyCount===0) cb.onFail&&cb.onFail('textures'); };
  const items=products.map(p=>{
    const pivot=new THREE.Group(); pivot.position.y=RAIL_Y; pivot.visible=false;
    const swing=new THREE.Group(); pivot.add(swing);
    const hook=new THREE.Mesh(hg1,hangMat), bar=new THREE.Mesh(hg2,hangMat);
    hook.position.z=bar.position.z=-0.012; hook.castShadow=bar.castShadow=true; swing.add(hook,bar);
    scene.add(pivot);
    const it={p,pivot,swing,bar,mesh:null,ang:0,vel:0,angX:0,velX:0,flip:0,flipT:0,ready:false,dim:1,asked:false};
    // Cada prenda se carga recién cuando su sección se muestra (o se precarga).
    it.load=()=>{ if(it.asked) return; it.asked=true;
    buildGarment(p).then(b=>{ if(disposed) return; if(!b){ progress(); return; } it.mesh=makeMesh(b); it.noBar=!!b.model; if(p.clip){ bar.geometry=clipGeometry(b.w*0.84); bar.position.z=0.03; } it.mesh.userData.it=it; swing.add(it.mesh); it.ready=true; if(++readyCount===1) cb.onReady&&cb.onReady(); progress(); kick(); }).catch(()=>progress()); };
    return it;
  });
  let disposed=false;
  let order=items.slice(), s=cb.frame?0:2.5, target=0, railVel=0, dragging=false, running=false, visible=true, dragVel=0;
  // intro: corrimiento de las prendas a lo largo del caño mientras aparecen (lo maneja el scroll).
  // held: mientras el perchero todavía no se ve (opacidad 0) no se dibuja nada.
  let intro=0, introT=0, eff=s, held=false;   // en esta versión las prendas ya arrancan en su lugar
  const wrap=()=>order.length>=5;
  const n=()=>order.length;
  const selIndex=()=>wrap()?mod(Math.round(target),n()):THREE.MathUtils.clamp(Math.round(target),0,n()-1);
  let W=1,H=1,asp=1,pxPer=200;
  const SP2=0.33, ANG=1.12;
  let SP1=0.98;             // de la de adelante a la vecina: alcanza para que no se toquen ni al darla vuelta
  let span=cb.span||1.27;   // del caño al ruedo de la prenda más larga de la sección
  let narrowW=1.6;          // ancho que tiene que entrar en el celu (la de adelante y un poco de las vecinas)
  function fit(){
    W=container.clientWidth; H=container.clientHeight; if(!W||!H) return; asp=W/H;
    renderer.setSize(W,H,false); camera.aspect=asp;
    const t=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    const fr=cb.frame&&cb.frame();
    if(fr){
      // Cámara a la altura del caño: el caño cae en fr.rail y el ruedo de las prendas en fr.bottom (fracciones del alto).
      // También tiene que entrar de ancho: en el celu la de adelante y un poco de las vecinas.
      // Si manda el ancho (celu), las prendas quedan más chicas que el lugar: se bajan un poco para no dejar un hueco.
      const k=Math.max(0.25,fr.bottom-fr.rail), needW=asp<0.9?narrowW:3.6;
      const d=Math.max(span/(2*t*k),needW/(2*t*asp));
      const rail=fr.rail+Math.max(0,k-span/(2*d*t))*0.4, cy=RAIL_Y-(0.5-rail)*2*d*t;
      camera.position.set(0,cy,d); camera.lookAt(0,cy,0);
      pxPer=Math.min(SP1*H/(2*d*t)*0.9,W*0.45);
    } else {
      const cy=RAIL_Y-0.6, dH=(1.78/2)/t, needW=asp<0.9?1.5:3.4, dW=(needW/2)/(t*asp);
      camera.position.set(0,cy+0.1,Math.max(dH,dW)); camera.lookAt(0,cy,0);
      pxPer=W*(asp<0.9?0.5:0.2);
    }
    camera.updateProjectionMatrix(); kick();
  }
  function offset(i){ let o=i-eff; if(wrap()){ const N=n(); o=mod(o+N/2,N)-N/2; } return o; }
  function layout(dt){
    const sel=selIndex(), N=n();
    order.forEach((it,i)=>{
      const o=offset(i), ao=Math.abs(o), a=Math.min(ao,1), sg=Math.sign(o);
      const edge=wrap()?THREE.MathUtils.smoothstep(N/2-0.05,N/2-0.7,ao):1;
      it.pivot.visible=it.ready&&ao<7&&edge>0.01;
      it.pivot.position.x=sg*(a*SP1+Math.max(ao-1,0)*SP2);
      it.pivot.position.z=-Math.max(ao-1,0)*0.06+(1-a)*0.05;
      it.pivot.scale.setScalar(edge);
      if(i!==sel) it.flipT=0;
      it.flip=damp(it.flip,it.flipT,7,dt);
      const ry=-sg*a*ANG+it.flip; it.pivot.rotation.y=ry; it.bar.visible=!it.noBar&&Math.cos(ry)>0.05;   // en las 3D la percha queda adentro: solo asoma el gancho
      const acc=-38*it.ang-4.2*it.vel-railVel*5.5*(1+0.15*ao);
      it.vel+=acc*dt; it.ang=THREE.MathUtils.clamp(it.ang+it.vel*dt,-0.4,0.4);
      const accX=-30*it.angX-4*it.velX+Math.abs(railVel)*0.6; it.velX+=accX*dt; it.angX+=it.velX*dt;
      it.swing.rotation.z=it.ang*(1-a*0.6); it.swing.rotation.x=it.angX*0.3;
      if(it.mesh) tint(it.mesh,1-Math.min(ao,2.5)*0.14);
    });
  }
  let last=performance.now();
  function frame(t){
    const dt=Math.min(0.05,Math.max(0,(t-last)/1000)); last=t;
    if(!dragging) s=damp(s,target,8.5,dt);
    intro=Math.abs(intro-introT)<1e-4?introT:damp(intro,introT,4.2,dt);
    const prevEff=eff; eff=s+intro;
    railVel=dragging?dragVel:(eff-prevEff)/Math.max(dt,1e-3);
    layout(dt); renderer.render(scene,camera);
    const settled=!dragging&&intro===introT&&Math.abs(target-s)<1e-4&&order.every(it=>Math.abs(it.ang)<2e-4&&Math.abs(it.vel)<2e-4&&Math.abs(it.flip-it.flipT)<1e-3&&Math.abs(it.angX)<2e-4&&Math.abs(it.velX)<2e-4);
    if(settled){ s=target; eff=s+intro; railVel=0; layout(0); renderer.render(scene,camera); renderer.setAnimationLoop(null); running=false; }
  }
  function kick(){ if(disposed||held) return; if(!running&&visible){ running=true; last=performance.now(); renderer.setAnimationLoop(frame);} }
  function sel(){ if(disposed) return; const i=selIndex(); cb.onSelect&&cb.onSelect(order[i].p,i,n()); }
  function go(i){
    if(wrap()){ const cur=Math.round(target), N=n(); let d=mod(i-cur,N); if(d>N/2) d-=N; target=cur+d; }
    else target=THREE.MathUtils.clamp(i,0,n()-1);
    sel(); kick();
  }
  function step(d){ if(wrap()){ target=Math.round(target)+d; sel(); kick(); } else go(Math.round(target)+d); }
  const ray=new THREE.Raycaster(), ndc=new THREE.Vector2();
  function pick(e){ const r=canvas.getBoundingClientRect(); ndc.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1); ray.setFromCamera(ndc,camera);
    const hits=ray.intersectObjects(order.filter(it=>it.mesh&&it.pivot.visible).map(it=>it.mesh),false); return hits[0]?hits[0].object.userData.it:null; }
  let down=null, lastT=0;
  canvas.addEventListener('pointerdown',e=>{ if(e.button>0) return; down={x:e.clientX,y:e.clientY,s,axis:null}; lastT=performance.now(); dragVel=0; });
  canvas.addEventListener('pointermove',e=>{
    if(!down){ if(e.pointerType==='mouse') canvas.style.cursor=pick(e)?'pointer':'grab'; return; }
    const dx=e.clientX-down.x, dy=e.clientY-down.y;
    if(!down.axis&&Math.hypot(dx,dy)>6){
      down.axis=Math.abs(dx)>=Math.abs(dy)*0.8?'x':'y';
      if(down.axis==='y'){ down=null; return; }
      try{canvas.setPointerCapture(e.pointerId)}catch(_){} dragging=true; canvas.style.cursor='grabbing'; cb.onInteract&&cb.onInteract();
    }
    if(down.axis==='x'){
      const now=performance.now(); let ns=down.s-dx/pxPer;
      if(!wrap()) ns=THREE.MathUtils.clamp(ns,-0.45,n()-0.55);
      dragVel=(ns-s)/Math.max((now-lastT)/1000,1e-3)*0.6+dragVel*0.4; s=ns; lastT=now; target=s; kick();
    }
  });
  function up(e){
    if(!down) return;
    if(!down.axis){ const it=pick(e); if(it){ const i=order.indexOf(it); if(i===selIndex()){ if(it.p.back){ it.flipT=it.flipT?0:Math.PI; cb.onFlip&&cb.onFlip(it.flipT!==0); } else cb.onOpen&&cb.onOpen(it.p); } else go(i); kick(); } }
    else { dragging=false; canvas.style.cursor='grab'; let t2=Math.round(s+dragVel*0.18); if(!wrap()) t2=THREE.MathUtils.clamp(t2,0,n()-1); target=t2; sel(); kick(); }
    down=null;
  }
  canvas.addEventListener('pointerup',up);
  canvas.addEventListener('pointercancel',()=>{ if(down&&down.axis){ dragging=false; target=Math.round(s); sel(); kick(); } down=null; });
  canvas.addEventListener('dragstart',e=>e.preventDefault());
  let wacc=0, wt=0;
  canvas.addEventListener('wheel',e=>{
    const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:(e.shiftKey?e.deltaY:0); if(!d) return;
    e.preventDefault(); const now=performance.now(); if(now-wt>250) wacc=0; wt=now; wacc+=d;
    if(Math.abs(wacc)>60){ step(Math.sign(wacc)); wacc=0; cb.onInteract&&cb.onInteract(); }
  },{passive:false});
  new ResizeObserver(fit).observe(container); fit();
  new IntersectionObserver(es=>{ visible=es[0].isIntersecting; if(visible) kick(); else { renderer.setAnimationLoop(null); running=false; } }).observe(container);
  sel(); kick();
  return {
    go(i){ go(i); }, next(){ step(1); }, prev(){ step(-1); },
    flip(){ const it=order[selIndex()]; if(!it) return false; it.flipT=it.flipT?0:Math.PI; kick(); return it.flipT!==0; },
    // Otra sección: otras prendas, otro largo de caño a ruedo, y entran corriéndose por el caño.
    show(fn,sp,nw,gap){ if(sp) span=sp; if(nw) narrowW=nw; SP1=gap||0.98; fit(); this.setFilter(fn); s=target=0; intro=2.6; introT=0; eff=s+intro; kick(); },
    preload(fn){ items.forEach(it=>{ if(fn(it.p)) it.load(); }); },
    setFilter(fn){ order=items.filter(it=>fn(it.p)); order.forEach(it=>it.load()); items.forEach(it=>{ if(!order.includes(it)) it.pivot.visible=false; it.flipT=0; it.vel+=(Math.random()-0.5)*1.6; }); s=Math.min(2,order.length-1); target=0; sel(); kick(); },
    current(){ return order[selIndex()]?.p; },
    // q de 0 a 1: las prendas entran corriéndose por el caño y se balancean al frenar.
    intro(q){ const v=(1-Math.min(1,Math.max(0,q)))*2.4; if(v!==introT){ introT=v; kick(); } },
    refit(){ fit(); },
    hold(on){ on=!!on; if(on===held) return; held=on; if(on){ renderer.setAnimationLoop(null); running=false; } else kick(); },
    dispose(){ disposed=true; renderer.setAnimationLoop(null); running=false; canvas.remove(); renderer.dispose(); renderer.forceContextLoss(); }
  };
}

export function createViewer(container){
  const canvas=document.createElement('canvas'); canvas.className='viewer-canvas'; container.appendChild(canvas); canvas.style.touchAction='pan-y';
  const renderer=setupRenderer(canvas), scene=new THREE.Scene(); setupLights(scene,renderer);
  const camera=new THREE.PerspectiveCamera(28,1,0.1,30);
  const pivot=new THREE.Group(); scene.add(pivot);
  let mesh=null, rotY=0, rotT=0, vel=0, auto=true, running=false, cur=null, last=0, down=null;
  function render(){ renderer.render(scene,camera); }
  function fit(){ const W=container.clientWidth,H=container.clientHeight; if(!W||!H) return; renderer.setSize(W,H,false); camera.aspect=W/H;
    const t=Math.tan(THREE.MathUtils.degToRad(14)); camera.position.set(0,0.04,Math.max((1.3/2)/t,(1.15/2)/(t*camera.aspect))); camera.lookAt(0,0,0); camera.updateProjectionMatrix(); render(); }
  function frame(t){ const dt=Math.min(0.05,Math.max(0,(t-last)/1000)); last=t;
    if(auto) rotT+=dt*0.45; else if(!down){ rotT+=vel*dt; vel*=Math.pow(0.03,dt); }
    rotY=damp(rotY,rotT,10,dt); pivot.rotation.y=rotY; render(); }
  function start(){ if(!running){ running=true; last=performance.now(); renderer.setAnimationLoop(frame);} }
  function stop(){ renderer.setAnimationLoop(null); running=false; }
  canvas.addEventListener('pointerdown',e=>{ down={x:e.clientX,y:e.clientY,r:rotT,axis:null,lx:e.clientX,lt:performance.now()}; });
  canvas.addEventListener('pointermove',e=>{ if(!down) return; const dx=e.clientX-down.x,dy=e.clientY-down.y;
    if(!down.axis&&Math.hypot(dx,dy)>5){ down.axis=Math.abs(dx)>=Math.abs(dy)*0.8?'x':'y'; if(down.axis==='y'){ down=null; return; } try{canvas.setPointerCapture(e.pointerId)}catch(_){} auto=false; }
    if(down.axis==='x'){ const now=performance.now(); vel=((e.clientX-down.lx)/canvas.clientWidth*6)/Math.max((now-down.lt)/1000,1e-3); down.lx=e.clientX; down.lt=now; rotT=down.r+dx/canvas.clientWidth*6; } });
  const end=()=>{ down=null; }; canvas.addEventListener('pointerup',end); canvas.addEventListener('pointercancel',end);
  new ResizeObserver(fit).observe(container);
  return {
    async show(p){ cur=p; const b=await buildGarment(p); if(cur!==p||!b) return; if(mesh) pivot.remove(mesh);
      mesh=new THREE.Mesh(b.geo,b.mat()); if(b.depth) mesh.customDepthMaterial=b.depth; if(b.model) mesh.position.y=b.h/2; pivot.add(mesh);
      rotY=rotT=-0.45; auto=true; vel=0; fit(); start(); },
    side(back){ auto=false; vel=0; const base=Math.round(rotT/(2*Math.PI))*2*Math.PI; rotT=base+(back?Math.PI:0); start(); },
    start, stop
  };
}
