// El local entero en una sola escena: la foto del local (con los caños vacíos) de fondo y las prendas en 3D
// colgadas en esos mismos caños. Acercarse a un perchero es mover la misma cámara sobre la misma foto:
// nunca se cambia de escenario. three.js r186.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadGarment, garmentMaterials } from './models.js';

export const IW = 2688, IH = 1520;              // tamaño de la foto
const FOV = 45;                                  // cámara virtual de la foto (vertical)
const F = (IH / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
// Punto de la foto (u, v en píxeles) a d metros de la cámara.
const P = (u, v, d) => new THREE.Vector3(((u - IW / 2) / F) * d, (-(v - IH / 2) / F) * d, -d);
const damp = THREE.MathUtils.damp;
const clamp = THREE.MathUtils.clamp;
const mod = (a, n) => ((a % n) + n) % n;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ---------- texturas ---------- */
const loader = new THREE.TextureLoader();
loader.setCrossOrigin('anonymous');
const texCache = new Map();
function loadTex(url) {
  if (!url) return Promise.resolve(null);
  if (!texCache.has(url)) texCache.set(url, new Promise((res) => loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, () => res(null))));
  return texCache.get(url);
}
// Recorte de una prenda dentro de la hoja de prendas (atlas): cada una queda con su propia textura.
const atlasCache = new Map();
function loadAtlas(url) {
  if (!atlasCache.has(url)) atlasCache.set(url, new Promise((res) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = url; }));
  return atlasCache.get(url);
}
async function loadCrop(url, r) {
  const im = await loadAtlas(url);
  if (!im) return null;
  const c = document.createElement('canvas');
  c.width = r[2]; c.height = r[3];
  c.getContext('2d').drawImage(im, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/* ---------- prenda: malla curvada con la foto recortada de frente y de espalda ---------- */
function garmentGeometry(w, h, bulge) {
  const g = new THREE.PlaneGeometry(w, h, 24, 32), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (w / 2), v = (p.getY(i) + h / 2) / h;
    const across = Math.pow(Math.max(0, 1 - u * u), 0.65);
    const down = 0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, v * 1.05));
    p.setZ(i, bulge * w * across * down + 0.006 * Math.sin(v * 19 + u * 2.5) * across * (1 - v));
  }
  g.computeVertexNormals();
  return g;
}
function garmentMaterial(front, back) {
  const m = new THREE.MeshStandardMaterial({ map: front, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.backMap = { value: back || front }; sh.uniforms.hasBack = { value: back ? 1 : 0 };
    sh.fragmentShader = 'uniform sampler2D backMap;\nuniform float hasBack;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec2 bUv=vec2(1.0-vMapUv.x,vMapUv.y);
  vec4 sampledDiffuseColor;
  if(gl_FrontFacing){ sampledDiffuseColor=texture2D(map,vMapUv); }
  else if(hasBack>0.5){ sampledDiffuseColor=texture2D(backMap,bUv); }
  else { sampledDiffuseColor=vec4(texture2D(map,bUv,5.0).rgb*0.82,texture2D(map,bUv).a); }
  diffuseColor*=sampledDiffuseColor;
#endif`);
  };
  return m;
}
const woodMat = new THREE.MeshStandardMaterial({ color: '#a8713f', roughness: 0.6, metalness: 0 });
const hookMat = new THREE.MeshStandardMaterial({ color: '#b9b3a8', roughness: 0.35, metalness: 0.9 });
const steelMat = new THREE.MeshStandardMaterial({ color: '#2b2926', roughness: 0.45, metalness: 0.7 });
const V = (x, y) => new THREE.Vector3(x, y, 0);
const hookGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.02, -0.006), V(0.019, 0.016), V(0, 0.027), V(-0.019, 0.014), V(-0.016, -0.022), V(0, -0.045), V(0, -0.07)]), 40, 0.0035, 8, false);
function shoulderGeo() {
  const path = new THREE.CurvePath();
  path.add(new THREE.LineCurve3(V(0, -0.07), V(-0.2, -0.14)));
  path.add(new THREE.QuadraticBezierCurve3(V(-0.2, -0.14), V(0, -0.125), V(0.2, -0.14)));
  path.add(new THREE.LineCurve3(V(0.2, -0.14), V(0, -0.07)));
  return new THREE.TubeGeometry(path, 80, 0.0065, 8, false);
}
const SHOULDER_GEO = shoulderGeo();
const CLIP_Y = -0.1;
function clipGeo(w) {
  const path = new THREE.CurvePath();
  path.add(new THREE.LineCurve3(V(0, -0.07), V(0, CLIP_Y)));
  path.add(new THREE.LineCurve3(V(-w / 2, CLIP_Y), V(w / 2, CLIP_Y)));
  return new THREE.TubeGeometry(path, 40, 0.006, 8, false);
}

/* ---------- escena ---------- */
export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export function createStore(container, { background, racks, onReady, onSelect, onFlip, onInteract }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'store-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.autoClear = false;

  // Fondo: la foto del local, recortada igual que se recortaría con object-fit: cover.
  const bgScene = new THREE.Scene();
  const bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgMat = new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false });
  bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat));

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  scene.add(new THREE.HemisphereLight('#ffeedd', '#4a3524', 0.75));
  const key = new THREE.DirectionalLight('#ffdcae', 1.55); key.position.set(-2.5, 3, 1.5); scene.add(key);   // sol del ventanal
  const fill = new THREE.DirectionalLight('#ffe9cf', 0.55); fill.position.set(2.5, 2, 3); scene.add(fill);     // luces del techo
  const camera = new THREE.PerspectiveCamera(FOV, IW / IH, 0.05, 60);

  let W = 1, H = 1, ox = 0.5, view = { x: 0, y: 0, w: IW, h: IH };
  let running = false, held = false, disposed = false;

  /* ---------- percheros ---------- */
  const all = [];          // todas las prendas
  const R = {};            // percheros por id
  for (const [id, cfg] of Object.entries(racks)) {
    const A = P(...cfg.A), B = P(...cfg.B);
    const rk = { id, cfg, A, B, dir: B.clone().sub(A), len: A.distanceTo(B), items: [], order: [], s: cfg.start ?? 0, target: cfg.start ?? 0, open: 0, openT: 0, railVel: 0 };
    rk.dir.normalize();
    if (cfg.stand) addStand(rk);
    cfg.items.forEach((p, i) => {
      const pivot = new THREE.Group(); scene.add(pivot);
      const swing = new THREE.Group(); pivot.add(swing);
      swing.add(new THREE.Mesh(hookGeo, hookMat));
      const it = { p, i, rk, pivot, swing, mesh: null, hanger: null, ang: 0, vel: 0, flip: 0, flipT: 0, ready: false, back: !!p.back };
      rk.items.push(it); all.push(it);
    });
    rk.order = rk.items.slice();
    R[id] = rk;
  }
  function addStand(rk) {
    // Perchero de pie (pantalones): caño, parantes y pies en metal negro.
    const g = new THREE.Group();
    const c = rk.A.clone().add(rk.B).multiplyScalar(0.5), L = rk.len + 0.16, legs = rk.cfg.stand;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, L, 16), steelMat);
    bar.rotation.z = Math.PI / 2; g.add(bar);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, legs, 12), steelMat);
      post.position.set(s * L / 2, -legs / 2, 0); g.add(post);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.5), steelMat);
      foot.position.set(s * L / 2, -legs, 0); g.add(foot);
      for (const z of [-0.23, 0.23]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 14), steelMat);
        wheel.rotation.x = Math.PI / 2; wheel.position.set(s * L / 2, -legs - 0.04, z); g.add(wheel);
      }
    }
    g.position.copy(c);
    g.rotation.y = Math.atan2(-rk.dir.z, rk.dir.x);
    scene.add(g);
  }
  // Cargar las prendas.
  let pending = all.length;
  const doneOne = () => { if (--pending === 0) { onReady && onReady(); kick(); } };
  for (const it of all) {
    const p = it.p, cfg = it.rk.cfg;
    const frontP = p.atlas ? loadCrop(p.atlas.url, p.atlas.r) : loadTex(p.front);
    Promise.all([frontP, loadTex(p.back)]).then(([front, back]) => {
      if (disposed || !front) { doneOne(); return; }
      const img = front.image, asp = img.width / img.height;
      const h = (p.h || cfg.h) * (p.scale || 1), w = h * asp;
      const bottom = cfg.hanger === 'clip';
      const mesh = new THREE.Mesh(garmentGeometry(w, h, bottom ? 0.05 : 0.09), garmentMaterial(front, back));
      mesh.material.color.set(cfg.tint || '#f6ece0');
      const top = bottom ? CLIP_Y + 0.004 : -0.14 + (p.neck ?? 0.12) * h;
      mesh.position.y = top - h / 2;
      mesh.userData.it = it;
      const hanger = new THREE.Mesh(bottom ? clipGeo(w * 0.86) : SHOULDER_GEO, woodMat);
      hanger.position.z = bottom ? 0.004 : -0.01;
      it.swing.add(hanger, mesh);
      it.mesh = mesh; it.hanger = hanger; it.ready = true;
      doneOne();
      if (p.model) toModel(it, h, top, bottom);
    });
  }
  // Primero se ve la foto recortada; cuando llega el modelo 3D de la prenda, la reemplaza en el mismo lugar.
  // En el caño de la pared van apretadas, así que el espesor se achica un poco para que no se metan una en otra.
  function toModel(it, h, top, bottom) {
    loadGarment(it.p.model).then((g) => {
      if (disposed) return;
      const cfg = it.rk.cfg;
      const mesh = new THREE.Mesh(g.geo, garmentMaterials(g.maps, { roughness: 0.95, sheen: 0.15 }));
      const tint = new THREE.Color(cfg.tint || '#f6ece0');
      mesh.material.forEach((m) => m.color.copy(tint));
      mesh.scale.set(h, h, h * (cfg.type === 'wall' ? 0.72 : 0.9));
      mesh.position.y = top;
      mesh.userData.it = it;
      const old = it.mesh;
      it.swing.remove(old); old.geometry.dispose(); old.material.dispose();
      it.swing.add(mesh); it.mesh = mesh;
      if (!bottom) it.hanger.visible = false;        // la percha queda adentro del buzo
      kick();
    }).catch((err) => console.warn('Modelo 3D no disponible, queda la foto:', err));
  }

  /* ---------- dónde va cada prenda ---------- */
  const yawToCam = (v) => Math.atan2(-v.x, -v.z);
  const tmp = new THREE.Vector3();
  function layoutRack(rk, dt) {
    const cfg = rk.cfg, N = rk.order.length;
    const sel = mod(Math.round(rk.target), N);
    rk.order.forEach((it, i) => {
      if (!it.ready) { it.pivot.visible = false; return; }
      let ry, pos;
      if (cfg.type === 'wall') {
        // Caño contra la pared, de frente a la cámara: se pasan como en el local, la de adelante se corre y viene la siguiente.
        let o = i - rk.s;
        o = mod(o + 1.5, N) - 1.5;
        const t = cfg.t0 + (o >= 0 ? o * cfg.step : o * cfg.out) / rk.len;
        pos = tmp.copy(rk.A).addScaledVector(rk.dir, t * rk.len);
        it.pivot.visible = o > -1.45 && t < 1.15;
        ry = yawToCam(pos) * cfg.face + it.flip;
      } else {
        // Perchero de pie: cerrado, todas de costado; abierto, la elegida de frente y las demás de costado a los lados.
        const c = (N - 1) / 2;
        const oc = i - c;                                   // cerrado: parejas sobre el caño
        let o = i - rk.s; if (N >= 5) o = mod(o + N / 2, N) - N / 2;
        const ao = Math.abs(o), a = Math.min(ao, 1), sg = Math.sign(o) || 1;
        const openX = sg * (a * cfg.sp1 + Math.max(ao - 1, 0) * cfg.sp2);
        const closedX = oc * cfg.sp2;
        const k = rk.open;
        const x = closedX + (openX - closedX) * k;
        pos = tmp.copy(rk.A).add(rk.B).multiplyScalar(0.5).addScaledVector(rk.dir, x);
        const edge = N >= 5 ? THREE.MathUtils.smoothstep(N / 2 - 0.05, N / 2 - 0.7, ao) : 1;
        it.pivot.visible = k < 0.5 || edge > 0.02;
        const side = yawToCam(pos) + Math.atan2(rk.dir.z, rk.dir.x) * 0 - cfg.ang;
        const ryOpen = yawToCam(pos) - sg * a * cfg.ang + it.flip;
        ry = side + (ryOpen - side) * k;
        if (k > 0.5) it.pivot.scale.setScalar(Math.max(edge, 0.001)); else it.pivot.scale.setScalar(1);
        if (k > 0) pos.z += (1 - a) * 0.04 * k;
      }
      if (i !== sel) it.flipT = 0;
      it.flip = damp(it.flip, it.flipT, 7, dt);
      it.pivot.position.copy(pos);
      it.pivot.rotation.y = ry;
      const acc = -38 * it.ang - 4.2 * it.vel - rk.railVel * 5 ;
      it.vel += acc * dt; it.ang = clamp(it.ang + it.vel * dt, -0.35, 0.35);
      it.swing.rotation.z = it.ang * 0.6;
    });
  }

  /* ---------- cámara: la misma foto, más o menos cerca ---------- */
  function heroView() {
    const s = Math.max(W / IW, H / IH), w = W / s, h = H / s;
    return { x: (IW - w) * ox, y: (IH - h) * 0.25, w, h };
  }
  // Encuadre para que el rectángulo r (en píxeles de la foto) entre en la zona libre de la pantalla.
  function frameFor(r, area) {
    const a = area || { x: 0, y: 0, w: W, h: H };
    const s = Math.max(Math.min(a.w / r.w, a.h / r.h), Math.max(W / IW, H / IH));
    const w = W / s, h = H / s;
    let x = r.x + r.w / 2 - (a.x + a.w / 2) / s;
    let y = r.y + r.h / 2 - (a.y + a.h / 2) / s;
    x = clamp(x, 0, IW - w); y = clamp(y, 0, IH - h);
    return { x, y, w, h };
  }
  function mix(a, b, t) {
    const lw = Math.exp(Math.log(a.w) + (Math.log(b.w) - Math.log(a.w)) * t);
    const k = (a.w - lw) / (a.w - b.w || 1);
    const tt = Math.abs(a.w - b.w) < 1e-3 ? t : clamp(k, 0, 1);
    return { x: a.x + (b.x - a.x) * tt, y: a.y + (b.y - a.y) * tt, w: lw, h: lw * (H / W) };
  }
  let zoom = { rect: null, area: null, z: 0 };
  function applyView() {
    const hv = heroView();
    view = zoom.rect && zoom.z > 0 ? mix(hv, frameFor(zoom.rect, zoom.area), ease(clamp(zoom.z, 0, 1))) : hv;
    camera.setViewOffset(IW, IH, view.x, view.y, view.w, view.h);
    camera.updateProjectionMatrix();
    if (bgMat.map) { bgMat.map.repeat.set(view.w / IW, view.h / IH); bgMat.map.offset.set(view.x / IW, 1 - (view.y + view.h) / IH); }
  }
  function fit() {
    W = container.clientWidth; H = container.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    applyView(); kick();
  }
  loadTex(background).then((t) => { if (!t) return; t.anisotropy = 8; bgMat.map = t; bgMat.needsUpdate = true; applyView(); kick(); });

  /* ---------- bucle (solo dibuja cuando algo se mueve) ---------- */
  let active = null, dragging = false, dragVel = 0, last = performance.now(), anim = null;
  function frame(t) {
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    if (anim) {
      const k = clamp((t - anim.t0) / anim.ms, 0, 1);
      zoom.z = anim.from + (anim.to - anim.from) * k;
      if (k >= 1) { const done = anim.done; anim = null; done && done(); }
    }
    applyView();
    let moving = !!anim || dragging;
    for (const rk of Object.values(R)) {
      const prev = rk.s;
      if (!(dragging && rk === active)) rk.s = damp(rk.s, rk.target, 8.5, dt);
      rk.open = Math.abs(rk.open - rk.openT) < 1e-3 ? rk.openT : damp(rk.open, rk.openT, 6, dt);
      rk.railVel = dragging && rk === active ? dragVel : (rk.s - prev) / Math.max(dt, 1e-3);
      layoutRack(rk, dt);
      if (Math.abs(rk.s - rk.target) > 1e-4 || rk.open !== rk.openT || rk.order.some((it) => Math.abs(it.ang) > 2e-4 || Math.abs(it.vel) > 2e-4 || Math.abs(it.flip - it.flipT) > 1e-3)) moving = true;
    }
    if (!window.__skipRender) {   // el grabador de videos puede saltear el dibujo de cuadros que no guarda
      renderer.clear();
      renderer.render(bgScene, bgCam);
      renderer.render(scene, camera);
    }
    if (!moving) { for (const rk of Object.values(R)) rk.s = rk.target; renderer.setAnimationLoop(null); running = false; }
  }
  function kick() { if (disposed || held) return; if (!running) { running = true; last = performance.now(); renderer.setAnimationLoop(frame); } }

  /* ---------- tocar y deslizar el perchero activo ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    if (!active) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(active.order.filter((it) => it.mesh && it.pivot.visible).map((it) => it.mesh), false);
    return hits[0] ? hits[0].object.userData.it : null;
  }
  const selIndex = (rk) => mod(Math.round(rk.target), rk.order.length);
  function sel() { if (!active) return; const i = selIndex(active); onSelect && onSelect(active.id, active.order[i].p, i, active.order.length); }
  function go(i) {
    if (!active) return;
    const N = active.order.length, cur = Math.round(active.target);
    let d = mod(i - cur, N); if (d > N / 2) d -= N;
    active.target = cur + d; sel(); kick();
  }
  function step(d) { if (!active) return; active.target = Math.round(active.target) + d; sel(); kick(); }
  let down = null, lastT = 0;
  const pxPerStep = () => Math.max(70, Math.min(W, H) * 0.22);
  canvas.addEventListener('pointerdown', (e) => { if (!active || e.button > 0) return; down = { x: e.clientX, y: e.clientY, s: active.s, axis: null }; lastT = performance.now(); dragVel = 0; });
  canvas.addEventListener('pointermove', (e) => {
    if (!down || !active) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.axis && Math.hypot(dx, dy) > 6) {
      down.axis = Math.abs(dx) >= Math.abs(dy) * 0.8 ? 'x' : 'y';
      if (down.axis === 'y') { down = null; return; }
      try { canvas.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
      dragging = true; onInteract && onInteract();
    }
    if (down.axis === 'x') {
      const now = performance.now(), ns = down.s - dx / pxPerStep();
      dragVel = ((ns - active.s) / Math.max((now - lastT) / 1000, 1e-3)) * 0.6 + dragVel * 0.4;
      active.s = ns; active.target = ns; lastT = now; kick();
    }
  });
  function up(e) {
    if (!down || !active) { down = null; return; }
    if (!down.axis) {
      const it = pick(e);
      if (it) {
        const i = active.order.indexOf(it);
        if (i === selIndex(active)) { if (it.back) { it.flipT = it.flipT ? 0 : Math.PI; onFlip && onFlip(it.flipT !== 0); } else onFlip && onFlip(null, it.p); }
        else go(i);
        kick();
      }
    } else {
      dragging = false;
      active.target = Math.round(active.s + dragVel * 0.18);
      sel(); kick();
    }
    down = null;
  }
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => { if (down && down.axis && active) { dragging = false; active.target = Math.round(active.s); sel(); kick(); } down = null; });
  let wacc = 0, wt = 0;
  canvas.addEventListener('wheel', (e) => {
    if (!active) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
    if (!d) return;
    e.preventDefault();
    const now = performance.now(); if (now - wt > 250) wacc = 0; wt = now; wacc += d;
    if (Math.abs(wacc) > 60) { step(Math.sign(wacc)); wacc = 0; onInteract && onInteract(); }
  }, { passive: false });

  new ResizeObserver(fit).observe(container);
  fit();
  window.__storeKick = kick;   // para el grabador: vuelve a dibujar la escena

  return {
    // Encuadre: rect en píxeles de la foto, area libre en la pantalla, z de 0 (local entero) a 1 (cerca).
    // Si hay un acercamiento en curso hacia el mismo z, no se corta (antes quedaba la promesa colgada y la página trabada).
    setZoom(rect, area, z) {
      if (anim) {
        if (Math.abs(z - anim.to) < 1e-3) return;
        const d = anim.done; anim = null; d && d();
      }
      zoom = { rect, area, z }; applyView(); kick();
    },
    // Cambia solo el lugar libre de la pantalla (resize) sin tocar la animación.
    setArea(area) { zoom.area = area; applyView(); kick(); },
    animateZoom(rect, area, to, ms = 1100) {
      if (anim) { const d = anim.done; anim = null; d && d(); }
      return new Promise((done) => {
        if (rect) zoom.rect = rect;
        if (area) zoom.area = area;
        anim = { from: zoom.z, to, t0: performance.now(), ms: ms * Math.abs(to - zoom.z), done };
        if (anim.ms < 16) { zoom.z = to; anim = null; applyView(); kick(); done(); return; }
        kick();
      });
    },
    zoomLevel: () => zoom.z,
    setPan(x) { if (Math.abs(x - ox) < 1e-4) return; ox = x; applyView(); kick(); },
    // El perchero que responde al dedo. Los de pie se abren: la elegida queda de frente.
    activate(id) {
      if (active && active.id !== id && active.cfg.type === 'free') active.openT = 0;
      active = id ? R[id] : null;
      if (active) { if (active.cfg.type === 'free') active.openT = 1; sel(); }
      canvas.style.cursor = active ? 'grab' : '';
      canvas.style.pointerEvents = active ? 'auto' : 'none';
      kick();
    },
    active: () => active?.id || null,
    next() { step(1); }, prev() { step(-1); },
    flip() { if (!active) return false; const it = active.order[selIndex(active)]; if (!it || !it.back) return false; it.flipT = it.flipT ? 0 : Math.PI; kick(); return it.flipT !== 0; },
    current() { return active ? active.order[selIndex(active)]?.p : null; },
    setFilter(fn) {
      if (!active) return;
      active.order = active.items.filter((it) => fn(it.p));
      active.items.forEach((it) => { if (!active.order.includes(it)) it.pivot.visible = false; it.flipT = 0; it.vel += (Math.random() - 0.5) * 1.4; });
      active.s = active.target = 0; sel(); kick();
    },
    rackRect: (id) => (H > W * 1.1 && R[id]?.cfg.frameM) || R[id]?.cfg.frame,
    hold(on) { held = !!on; if (held) { renderer.setAnimationLoop(null); running = false; } else kick(); },
    dispose() { disposed = true; renderer.setAnimationLoop(null); canvas.remove(); renderer.dispose(); },
  };
}
