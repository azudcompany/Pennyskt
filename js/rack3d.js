// Visor 3D de la prenda (detalle). three.js r186.
// La prenda es una malla curvada con la foto recortada de frente y de espalda (shader propio); se gira arrastrando.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SHOULDER = -0.225, GH = 1.12;
const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
const texCache = new Map();
function loadTex(url){
  if(!url) return Promise.resolve(null);
  if(!texCache.has(url)) texCache.set(url, new Promise(res=>loader.load(url,t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;res(t)},undefined,()=>res(null))));
  return texCache.get(url);
}
function garmentGeometry(w,h){
  const g=new THREE.PlaneGeometry(w,h,30,40), p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)/(w/2), v=(p.getY(i)+h/2)/h;
    const across=Math.pow(Math.max(0,1-u*u),0.65);
    const down=0.5+0.5*Math.sin(Math.PI*Math.min(1,v*1.05));
    let z=0.09*w*across*down;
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
const built=new Map();
function buildGarment(p){
  if(built.has(p.id)) return built.get(p.id);
  const pr=(async()=>{
    const [front,back]=await Promise.all([loadTex(p.front),loadTex(p.back)]);
    if(!front) return null;
    const asp=front.image.width/front.image.height, h=GH*(p.scale||1), w=h*asp;
    const geo=garmentGeometry(w,h);
    const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:front,alphaTest:0.5,side:THREE.DoubleSide});
    const top=SHOULDER+(p.neck??0.16)*h;
    return {geo,depth,w,h,y:top-h/2,mat:()=>garmentMaterial(front,back)};
  })();
  built.set(p.id,pr); return pr;
}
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
      mesh=new THREE.Mesh(b.geo,b.mat()); mesh.customDepthMaterial=b.depth; pivot.add(mesh);
      rotY=rotT=-0.45; auto=true; vel=0; fit(); start(); },
    side(back){ auto=false; vel=0; const base=Math.round(rotT/(2*Math.PI))*2*Math.PI; rotT=base+(back?Math.PI:0); start(); },
    start, stop
  };
}
