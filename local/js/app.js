// Tienda Penny SKT: local con zonas, perchero, detalle, bolsa.
// El perchero 3D se carga aparte (js/rack3d.js) y si no puede arrancar se usa una fila de prendas en 2D.
// Las zonas del local (botones sobre la foto) viven en js/zones.js; el catálogo real en js/catalog.js.
import { ASSETS, PRODUCTS, PANTS, SIZES, CATEGORIES, FREE_SHIPPING, TRANSFER_DISCOUNT } from './data.js';
import { ITEMS, itemById, itemsOf, img, sortSizes, CAT_LABEL, OUTFITS } from './catalog.js';
import { createZones } from './zones.js';

let zones = null;   // zonas del local (se crean más abajo, cuando ya existen la bolsa y el detalle)

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const byId = (id) => PRODUCTS.find((p) => p.id === id);
const money = (n) => '$' + Math.round(n).toLocaleString('es-AR');
const transfer = (n) => n * (1 - TRANSFER_DISCOUNT);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento: la bolsa vive solo en esta visita */ } },
};

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2400);
}

/* ---------- avisos ---------- */
const NOTICES = ['Envío gratis a sucursal desde $120.000', '3 cuotas sin interés con tarjeta', '20% off pagando con transferencia'];
if (!reduceMotion) {
  let i = 0;
  setInterval(() => {
    const p = $('#ann');
    p.style.opacity = 0;
    setTimeout(() => { i = (i + 1) % NOTICES.length; p.textContent = NOTICES[i]; p.style.opacity = 1; }, 400);
  }, 4200);
}

/* ---------- entrada al local y perchero: una sola escena ----------
   Al bajar, el video avanza cuadro a cuadro y la cámara gira hasta quedar frente al caño.
   Ahí el fondo se desenfoca y las prendas reales entran por ese mismo caño: el perchero 3D
   se dibuja encima del caño del video y desde ese momento se pueden pasar las prendas.
   Si el video no carga, la foto hace el recorrido con CSS (paneo a la izquierda y acercamiento). */
let rack = null;    // perchero 3D (se crea en start3D)
let viewer = null;  // visor 3D del detalle
const walk = $('#walk');
const stage = $('#stage');
const walkVideo = $('#walkVideo');
const rackLayer = $('#rackLayer');
const V_END = 0.66;            // el video termina en este punto del recorrido
const Q0 = 0.64, Q1 = 0.80;    // la toma termina con el perchero armado: el 3D lo reemplaza en el mismo lugar; después queda fijo un rato
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
let walkP = 0, ticking = false, videoReady = false, vCur = 0, vTarget = 0, vRaf = 0, pending = 0, live = false, introQ = 0, rackShown = 0;
function walkProgress() {
  if (reduceMotion) return 1;
  const r = walk.getBoundingClientRect();
  return clamp01(-r.top / (walk.offsetHeight - innerHeight));
}
// Dónde cae el caño del video en pantalla (el video se recorta con object-fit: cover y object-position 50% 25%).
function railOnScreen() {
  const W = stage.clientWidth, H = stage.clientHeight;
  const aspect = walkVideo.videoWidth ? walkVideo.videoWidth / walkVideo.videoHeight : ASSETS.videoAspect;
  const rh = Math.max(H, W / aspect);
  return (ASSETS.railInVideo * rh - (rh - H) * 0.25) / H;
}
// Caño y ruedo de las prendas, como fracción del alto de la escena. Las prendas terminan arriba de los controles.
let frameFr = { rail: 0.2, bottom: 0.76 };
// La toma termina con las prendas del tamaño que tienen en compu (del caño al ruedo: VIDEO_SPAN del alto).
// En el celu el panel de abajo es más alto: al aparecer, las prendas se achican hasta quedar arriba del panel.
const VIDEO_SPAN = 0.5266;
let uiBottom = 0.73, frameU = -1;
function measureFrame() {
  const H = stage.clientHeight || innerHeight;
  const rail = railOnScreen();
  uiBottom = Math.max(rail + 0.25, ($('#rackUi').offsetTop - 14) / H);
  walk.style.setProperty('--rail', rail.toFixed(4));
  walk.style.setProperty('--gb', uiBottom.toFixed(4));
  walk.style.setProperty('--tb', walk.offsetTop + 'px');   // lo que tapan el aviso y el header al cargar: los botones de abajo quedan a la vista
  frameU = -1;
  fitFrame(frameUi);
}
let frameUi = 0;
function fitFrame(u) {
  frameUi = u;
  if (Math.abs(u - frameU) < 0.002) return;
  frameU = u;
  const rail = railOnScreen();
  const atVideo = rail + VIDEO_SPAN;
  frameFr = { rail, bottom: atVideo + (uiBottom - atVideo) * u };
  rack?.refit?.();
}
new ResizeObserver(measureFrame).observe(stage);
new ResizeObserver(measureFrame).observe($('#rackUi'));
function setLive(on) {
  if (on === live) return;
  live = on;
  walk.classList.toggle('live', on);
  rackLayer.inert = !on;
}
function seekTo(t) { pending = t; if (!walkVideo.seeking) walkVideo.currentTime = t; }
walkVideo.addEventListener('seeked', () => { if (Math.abs(walkVideo.currentTime - pending) > 0.01) walkVideo.currentTime = pending; });
function easeVideo() {
  if (vRaf) return;
  const step = () => {
    const d = vTarget - vCur;
    vCur = Math.abs(d) < 0.004 ? vTarget : vCur + d * 0.2;
    seekTo(vCur);
    vRaf = vCur === vTarget ? 0 : requestAnimationFrame(step);
  };
  vRaf = requestAnimationFrame(step);
}
function applyScroll() {
  walkP = walkProgress();
  const v = clamp01(walkP / V_END);
  const q = clamp01((walkP - Q0) / (Q1 - Q0));
  const s = walk.style;
  s.setProperty('--p', walkP.toFixed(4));
  s.setProperty('--v', v.toFixed(4));
  s.setProperty('--q', smooth(q / 0.35).toFixed(4));
  rackShown = smooth(q / 0.35);
  s.setProperty('--r', rackShown.toFixed(4));
  const u = smooth((q - 0.35) / 0.4);
  s.setProperty('--u', u.toFixed(4));
  fitFrame(u);
  walk.classList.toggle('past-copy', walkP > 0.26);
  zones?.setWalk(v, walkP);
  setLive(q > 0.35);
  introQ = 1;   // sin deslizar: las prendas ya están en su lugar al final de la toma
  rack?.intro?.(introQ);
  rack?.hold?.(rackShown <= 0);  // mientras no se ve, el 3D no dibuja: el video queda con todo el procesador
  if (videoReady) { vTarget = v * Math.max(0, walkVideo.duration - 0.04); easeVideo(); }
}
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { applyScroll(); ticking = false; });
}
$('#walkBlur').src = ASSETS.railBlur;
addEventListener('scroll', onScroll, { passive: true });
if (!reduceMotion) {
  walkVideo.addEventListener('loadeddata', () => { videoReady = true; walk.classList.add('has-video'); measureFrame(); applyScroll(); }, { once: true });
  walkVideo.addEventListener('error', () => { videoReady = false; walk.classList.remove('has-video'); });
  walkVideo.src = ASSETS.walkVideo;
  walkVideo.load();
  // iOS solo decodifica cuadros de un video que alguna vez arrancó.
  walkVideo.play().then(() => walkVideo.pause()).catch(() => {});
}
$('#rackHint').textContent = matchMedia('(pointer: coarse)').matches
  ? 'Deslizá para pasar, tocá para dar vuelta'
  : 'Arrastrá para pasar las prendas';

/* ---------- paneles laterales ---------- */
const scrim = $('#scrim');
let openPanel = null;
let lastFocus = null;
function openDrawer(el) {
  if (openPanel && openPanel !== el) closeDrawer({ keepScrim: true });
  if (!openPanel) lastFocus = document.activeElement;
  el.classList.add('on');
  el.setAttribute('aria-hidden', 'false');
  scrim.classList.add('on');
  openPanel = el;
  syncLock();
  setTimeout(() => $('[data-close]', el)?.focus(), 60);
}
function closeDrawer({ keepScrim = false } = {}) {
  const el = openPanel;
  if (!el) return;
  el.classList.remove('on');
  el.setAttribute('aria-hidden', 'true');
  if (el.id === 'pd') { viewer?.stop(); clearHash(); pdItem = null; }
  openPanel = null;
  if (!keepScrim) {
    scrim.classList.remove('on');
    syncLock();
    lastFocus?.focus?.({ preventScroll: true });
  }
}
let zoneLocked = false;
function syncLock() { document.body.style.overflow = openPanel || zoneLocked ? 'hidden' : ''; }
scrim.addEventListener('click', () => closeDrawer());
$$('[data-close]').forEach((b) => b.addEventListener('click', () => closeDrawer()));
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (openPanel) closeDrawer();
  else if (zones?.isOpen()) zones.close();
});
$('#menuBtn').addEventListener('click', () => openDrawer($('#mnav')));
$$('.mnav a').forEach((a) => a.addEventListener('click', () => closeDrawer()));
$('#accBtn').addEventListener('click', () => toast('En la web final acá entrás a tu cuenta y tus compras'));
$('#searchBtn').addEventListener('click', () => {
  $('#tienda').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  setTimeout(() => $('#q').focus({ preventScroll: true }), 500);
});

/* ---------- talles ---------- */
function sizeButtons(p, selected) {
  return SIZES.map((s) => {
    const ok = p.sizes.includes(s);
    return `<button class="sz" role="radio" aria-checked="${s === selected}" ${ok ? '' : 'disabled aria-disabled="true"'} data-s="${s}">${s}</button>`;
  }).join('');
}
function bindSizes(box, onPick) {
  box.addEventListener('click', (e) => {
    const b = e.target.closest('.sz');
    if (!b || b.disabled) return;
    $$('.sz', box).forEach((x) => x.setAttribute('aria-checked', x === b));
    onPick(b.dataset.s);
  });
}
function askForSize(box) {
  box.classList.remove('shake');
  void box.offsetWidth;
  box.classList.add('shake');
  toast('Elegí un talle');
}

/* ---------- bolsa (se guarda en el navegador) ---------- */
const CART_KEY = 'penny-bolsa-v1';
const cart = store.get(CART_KEY, []).filter((x) => x && x.key && x.q > 0);
function saveCart() { store.set(CART_KEY, cart); }
function addToCart(item) {
  const found = cart.find((x) => x.key === item.key);
  found ? found.q++ : cart.push({ ...item, q: 1 });
  saveCart();
  drawCart();
  const c = $('#bagCount');
  c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
  toast(`${item.name}, talle ${item.size}, en tu bolsa`);
}
function addGarment(p, size) { addToCart({ key: `${p.id}-${size}`, id: p.id, name: `${p.name} ${p.color}`, size, price: p.price, img: p.front }); }
function addPants(id) { const c = PANTS.find((x) => x.id === id); if (c) addToCart({ key: c.id, id: c.id, name: c.name, size: c.size, price: c.price, img: c.img }); }
function drawCart() {
  const total = cart.reduce((a, x) => a + x.price * x.q, 0);
  const count = cart.reduce((a, x) => a + x.q, 0);
  const c = $('#bagCount'); c.textContent = count; c.dataset.n = count;
  $('#citems').innerHTML = cart.length
    ? cart.map((x, i) => `<div class="ci"><img src="${esc(x.img)}" alt=""><div><div class="n">${esc(x.name)}</div><div class="m">Talle ${esc(x.size)}</div><div class="qty"><button data-i="${i}" data-d="-1" aria-label="Quitar uno">−</button><span>${x.q}</span><button data-i="${i}" data-d="1" aria-label="Sumar uno">+</button></div></div><div class="p price">${money(x.price * x.q)}</div></div>`).join('')
    : '<p class="c-empty">Tu bolsa está vacía. Elegí algo del local.</p>';
  const left = FREE_SHIPPING - total;
  $('#shipTxt').innerHTML = total === 0 ? `Envío gratis a sucursal desde <strong>${money(FREE_SHIPPING)}</strong>`
    : left > 0 ? `Te faltan <strong>${money(left)}</strong> para el envío gratis` : '<strong>Tenés envío gratis a sucursal</strong>';
  $('#shipBar').style.width = Math.min(100, (total / FREE_SHIPPING) * 100) + '%';
  $('#sub').textContent = money(total);
  $('#subTr').textContent = money(transfer(total));
  const hasPants = cart.some((x) => PANTS.some((p) => p.id === x.id));
  const sg = PANTS[0];
  $('#suggest').innerHTML = cart.length && !hasPants
    ? `<div class="suggest"><img src="${sg.img}" alt=""><div><strong>${sg.name}</strong><br>${left > 0 ? 'Sumalo y llegás al envío gratis' : money(sg.price)}</div><button data-p="${sg.id}">Sumar</button></div>` : '';
}
$('#citems').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  const i = +b.dataset.i;
  cart[i].q += +b.dataset.d;
  if (cart[i].q <= 0) cart.splice(i, 1);
  saveCart(); drawCart();
});
$('#suggest').addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b) addPants(b.dataset.p); });
$('#bagBtn').addEventListener('click', () => openDrawer($('#cart')));
$('#checkout').addEventListener('click', () => toast(cart.length ? 'En la web final esto sigue al pago con Tiendanube' : 'Agregá una prenda primero'));

/* ---------- panel de la prenda elegida en el perchero ---------- */
let current = PRODUCTS[0];
let pickSize = null;
function showPick(p) {
  current = p; pickSize = null;
  $('#pkName').textContent = p.name;
  $('#pkColor').textContent = p.color;
  $('#pkPrice').textContent = money(p.price);
  $('#pkTr').textContent = `${money(transfer(p.price))} con transferencia`;
  $('#pkSizes').innerHTML = sizeButtons(p, null);
  $('#pkFlip').textContent = 'Ver espalda';
}
bindSizes($('#pkSizes'), (s) => { pickSize = s; });
$('#pkAdd').addEventListener('click', () => (pickSize ? addGarment(current, pickSize) : askForSize($('#pkSizes'))));
$('#pkFlip').addEventListener('click', () => {
  if (rack) { const back = rack.flip(); $('#pkFlip').textContent = back ? 'Ver frente' : 'Ver espalda'; hideHint(); }
  else openDetail(current.id, 'back');
});
$('#pkMore').addEventListener('click', () => openDetail(current.id));

/* ---------- filtros del perchero ---------- */
let filter = CATEGORIES[0];
$('#tabs').innerHTML = CATEGORIES.map((c, i) => `<button class="tab" role="tab" aria-selected="${i === 0}" data-k="${c.key}">${c.label} <small>${PRODUCTS.filter(c.test).length}</small></button>`).join('');
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('.tab');
  if (!b) return;
  $$('.tab', $('#tabs')).forEach((x) => x.setAttribute('aria-selected', x === b));
  filter = CATEGORIES.find((c) => c.key === b.dataset.k);
  if (rack) rack.setFilter(filter.test); else if (fallbackOn) renderFallback();
});

/* ---------- perchero: 3D, y si no se puede, fila 2D ---------- */
let rack3dModule = null;
let fallbackOn = false;
let hintGone = false;
function hideHint() { if (hintGone) return; hintGone = true; $('#rackHint').classList.add('gone'); }
function setLoading(text, ratio) {
  $('#rackMsgTxt').textContent = text;
  $('#rackBar').style.width = `${Math.round(ratio * 100)}%`;
}
function hideLoading() { $('#rackMsg').classList.add('gone'); }

function renderFallback() {
  fallbackOn = true;
  hideLoading();
  $$('.rarrow').forEach((b) => (b.hidden = false));
  $('#rackHint').textContent = 'Deslizá las prendas';
  const list = PRODUCTS.filter(filter.test);
  const fb = $('#fallback');
  fb.classList.add('on');
  fb.innerHTML = list.map((p, i) => `<button class="fb-item${i === 0 ? ' on' : ''}" data-id="${p.id}" aria-label="${esc(p.name)} ${esc(p.color)}"><img src="${p.front}" alt="" loading="lazy" onerror="this.closest('.fb-item').remove()"><span>${esc(p.name)}</span></button>`).join('');
  showPick(list[0]);
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting && en.intersectionRatio > 0.6) {
        $$('.fb-item', fb).forEach((x) => x.classList.toggle('on', x === en.target));
        showPick(byId(en.target.dataset.id));
      }
    });
  }, { root: fb, threshold: [0.6] });
  $$('.fb-item', fb).forEach((x) => io.observe(x));
}
$('#fallback').addEventListener('click', (e) => { const b = e.target.closest('.fb-item'); if (b) openDetail(b.dataset.id); });
function fallbackStep(d) {
  const fb = $('#fallback');
  fb.scrollBy({ left: d * (fb.querySelector('.fb-item')?.offsetWidth || 260), behavior: reduceMotion ? 'auto' : 'smooth' });
}

async function start3D() {
  setLoading('Preparando el perchero…', 0.05);
  let r = null;
  const giveUp = setTimeout(() => { if (!r?.ready) { r?.dispose(); r = null; rack = null; renderFallback(); } }, 15000);
  try {
    rack3dModule = await import('./rack3d.js');
    if (!rack3dModule.webglAvailable()) throw new Error('webgl');
    if (fallbackOn) return;
    r = rack3dModule.createRack($('#rack'), PRODUCTS, {
      frame: () => frameFr,
      onSelect: (p) => showPick(p),
      onProgress: (n, total) => setLoading(`Colgando las prendas… ${n} de ${total}`, n / total),
      onReady: () => { r.ready = true; clearTimeout(giveUp); hideLoading(); },
      onFail: () => { clearTimeout(giveUp); r?.dispose(); r = null; rack = null; renderFallback(); },
      onInteract: hideHint,
      onFlip: (back) => { $('#pkFlip').textContent = back ? 'Ver frente' : 'Ver espalda'; hideHint(); },
    });
    rack = r;
    rack.hold(rackShown <= 0);
    rack.intro(introQ);
    if (filter !== CATEGORIES[0] && rack) rack.setFilter(filter.test);
  } catch (err) {
    clearTimeout(giveUp);
    console.warn('Perchero 3D no disponible, uso la versión 2D:', err);
    renderFallback();
  }
}
// El 3D se carga después del video: al primer scroll o a los 2,5 s, lo que pase antes.
let started3D = false;
function kickoff3D() { if (started3D) return; started3D = true; removeEventListener('scroll', kickoff3D); start3D(); }
if (reduceMotion) kickoff3D();
else { addEventListener('scroll', kickoff3D, { passive: true }); setTimeout(kickoff3D, 2500); }

$('#prev').addEventListener('click', () => { rack ? rack.prev() : fallbackStep(-1); hideHint(); });
$('#next').addEventListener('click', () => { rack ? rack.next() : fallbackStep(1); hideHint(); });
$('#rack').addEventListener('keydown', (e) => {
  if (!rack) return;
  if (e.key === 'ArrowRight') { rack.next(); e.preventDefault(); }
  if (e.key === 'ArrowLeft') { rack.prev(); e.preventDefault(); }
  if (e.key === 'Enter') openDetail(current.id);
  if (e.key === ' ') { $('#pkFlip').click(); e.preventDefault(); }
});

/* ---------- detalle de prenda (con link propio: #prenda-id) ---------- */
let detail = null;
let detailSize = null;
function setView(v) {
  $$('#pdViews button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v));
  const look = v === 'look';
  $('#pdLook').hidden = !look;
  $('#pd3d').style.visibility = look ? 'hidden' : 'visible';
  $('#pdHint').hidden = look || !viewer;
  if (!look && viewer) viewer.side(v === 'back');
  if (!look && !viewer) { const img = $('#pd3d img'); if (img) img.src = v === 'back' && detail.back ? detail.back : detail.front; }
}
function openDetail(id, view = 'front') {
  const p = byId(id);
  if (!p) return;
  detail = p; detailSize = null; pdItem = null;
  $('#pd').classList.remove('cat');
  $('#pdColors').hidden = true; $('#pdOne').hidden = true; $('#pdSizes').hidden = false; $('#pdSizeLbl').hidden = false;
  $('#pdName').textContent = p.name;
  $('#pdColor').textContent = `${p.color}, ${p.cat === 'buzo' ? 'buzo' : 'campera'} de diseño propio`;
  $('#pdPrice').innerHTML = money(p.price);
  $('#pdTr').textContent = `${money(transfer(p.price))} con transferencia`;
  $('#pdSizes').innerHTML = sizeButtons(p, null);
  $('#pdDesc').textContent = p.desc;
  $('#pdLook').src = p.look; $('#pdLook').alt = `${p.name} puesto`;
  $('#pdViews [data-v=back]').hidden = !p.back;
  $('#guide').hidden = true;
  $('#combo').innerHTML = PANTS.map((c) => `<div class="cc"><img src="${c.img}" alt="" loading="lazy"><b>${c.name}</b><span class="price">${money(c.price)}</span><button data-p="${c.id}">Sumar</button></div>`).join('');
  openDrawer($('#pd'));
  history.replaceState(null, '', `#prenda-${p.id}`);
  if (!viewer && rack3dModule && rack && rack3dModule.webglAvailable()) {
    try { $('#pd3d').innerHTML = ''; viewer = rack3dModule.createViewer($('#pd3d')); } catch { viewer = null; }
  }
  if (viewer) viewer.show(p);
  else $('#pd3d').innerHTML = `<img src="${p.front}" alt="${esc(p.name)}" style="position:absolute;inset:8%;width:84%;height:84%;object-fit:contain">`;
  setView(view === 'back' && p.back ? 'back' : 'front');
}
function clearHash() { if (location.hash.startsWith('#prenda-')) history.replaceState(null, '', location.pathname + location.search); }
function openFromHash() {
  const z = location.hash.match(/^#zona-([\w-]+)$/);
  if (z) { zones.open(z[1]); return; }
  const m = location.hash.match(/^#prenda-([\w-]+)$/);
  if (!m) return;
  if (byId(m[1])) openDetail(m[1]);
  else if (itemById(m[1])) openItem(m[1]);
}
addEventListener('hashchange', openFromHash);
$('#pdViews').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); });
bindSizes($('#pdSizes'), (s) => { if (pdItem) pdItemSize = s; else detailSize = s; });
$('#pdAdd').addEventListener('click', () => {
  if (pdItem) {
    const v = pdItem.variants[pdVi];
    if (v.sizes.length && !pdItemSize) return askForSize($('#pdSizes'));
    addItem(pdItem, pdVi, pdItemSize || 'Único');
  } else {
    if (!detailSize) return askForSize($('#pdSizes'));
    addGarment(detail, detailSize);
  }
  closeDrawer({ keepScrim: true });
  setTimeout(() => openDrawer($('#cart')), 300);
});
$('#combo').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-p]');
  if (!b) return;
  addPants(b.dataset.p); b.textContent = 'Sumado';
});
$('#guideBtn').addEventListener('click', () => { $('#guide').hidden = !$('#guide').hidden; });
$('#pdShare').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}#prenda-${detail.id}`;
  try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch { toast(url); }
});
$$('[data-guide]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openDetail(current.id); $('#guide').hidden = false; }));

/* ---------- detalle de un producto del catálogo (foto de la tienda, colores, talles) ---------- */
let pdItem = null, pdVi = 0, pdItemSize = null;
const capf = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const COMBINE = { remeras: ['pantalones', 'bermudas-y-shorts', 'accesorios'], camisas: ['pantalones', 'bermudas-y-shorts', 'accesorios'],
  buzos: ['pantalones', 'accesorios', 'remeras'], chalecos: ['remeras', 'pantalones', 'accesorios'], pantalones: ['remeras', 'camisas', 'accesorios'],
  'bermudas-y-shorts': ['remeras', 'camisas', 'accesorios'], mallas: ['accesorios', 'remeras', 'camisas'], accesorios: ['remeras', 'pantalones', 'camisas'] };
function hashOf(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function combosFor(p) {
  return (COMBINE[p.cat] || ['remeras', 'pantalones', 'accesorios']).map((c, i) => {
    const list = itemsOf(c);
    return list[(hashOf(p.id) + i * 7) % list.length];
  });
}
function setItemVariant(i) {
  const p = pdItem;
  pdVi = i; pdItemSize = null;
  const v = p.variants[i];
  $$('#pdColors .clr').forEach((b) => b.setAttribute('aria-checked', +b.dataset.i === i));
  $('#pdLook').src = img(v.img, 1024);
  $('#pdLook').alt = `${p.name} ${v.color}`.trim();
  $('#pdColor').textContent = [capf(v.color), (p.sub || CAT_LABEL[p.cat]).toLowerCase()].filter(Boolean).join(', ');
  const sizes = sortSizes(v.sizes);
  $('#pdSizes').hidden = !sizes.length; $('#pdSizeLbl').hidden = !sizes.length; $('#pdOne').hidden = !!sizes.length;
  $('#pdSizes').innerHTML = sizes.map((s) => `<button class="sz" role="radio" aria-checked="false" data-s="${esc(s)}">${esc(s)}</button>`).join('');
}
function openItem(id, vi = 0) {
  const p = itemById(id);
  if (!p) return;
  pdItem = p; detail = null;
  $('#pd').classList.add('cat');
  $('#pdLook').hidden = false;
  viewer?.stop();
  $('#pdName').textContent = p.name;
  $('#pdPrice').innerHTML = money(p.price) + (p.compare ? ` <s>${money(p.compare)}</s>` : '');
  $('#pdTr').textContent = `${money(transfer(p.price))} con transferencia`;
  const many = p.variants.length > 1;
  $('#pdColors').hidden = !many;
  $('#pdColors').innerHTML = many ? p.variants.map((v, i) => `<button class="clr" role="radio" aria-checked="false" data-i="${i}"><img src="${img(v.img, 240)}" alt=""><span>${esc(capf(v.color) || 'Único')}</span></button>`).join('') : '';
  setItemVariant(Math.min(vi, p.variants.length - 1));
  $('#guide').hidden = true;
  $('#pdDesc').textContent = 'Foto, precio y talles de la tienda actual. En la web final la descripción y el stock llegan solos desde Tiendanube.';
  $('#combo').innerHTML = combosFor(p).map((c) => `<div class="cc"><img src="${img(c.variants[0].img, 320)}" alt="" loading="lazy"><b>${esc(c.name)}</b><span class="price">${money(c.price)}</span><button data-item="${c.id}">Ver</button></div>`).join('');
  openDrawer($('#pd'));
  $('#pd .d-body').scrollTop = 0;
  history.replaceState(null, '', `#prenda-${p.id}`);
}
$('#pdColors').addEventListener('click', (e) => { const b = e.target.closest('.clr'); if (b && pdItem) setItemVariant(+b.dataset.i); });
function addItem(p, vi, size) {
  const v = p.variants[vi];
  addToCart({ key: `${p.id}-${vi}-${size}`, id: p.id, name: `${p.name}${v.color ? ' ' + capf(v.color) : ''}`, size, price: p.price, img: img(v.img, 240) });
}

/* ---------- zonas del local ---------- */
zones = createZones({
  walk, stage, reduceMotion,
  onWalk: () => $('#perchero').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }),
  onProduct: (id, vi) => openItem(id, vi),
  onLock: (on) => { zoneLocked = on; syncLock(); },
});
$('#rackAll').textContent = `Ver los ${itemsOf('buzos').length}`;
$('#rackAll').setAttribute('aria-label', `Ver los ${itemsOf('buzos').length} buzos y camperas`);

/* ---------- grilla con búsqueda, categorías y orden (catálogo real) ---------- */
const SORTS = {
  featured: () => 0,
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
};
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const GRID_CATS = [['all', 'Todo'], ...Object.entries(CAT_LABEL)];
let gridCat = 'all', gridShown = 24;
$('#gcats').innerHTML = GRID_CATS.map(([k, label]) => `<button class="gcat" role="tab" aria-selected="${k === 'all'}" data-k="${k}">${label} <small>${k === 'all' ? ITEMS.length : itemsOf(k).length}</small></button>`).join('');
$('#gcats').addEventListener('click', (e) => {
  const b = e.target.closest('.gcat');
  if (!b) return;
  gridCat = b.dataset.k; gridShown = 24;
  $$('.gcat', $('#gcats')).forEach((x) => x.setAttribute('aria-selected', x === b));
  renderGrid();
});
function gridList() {
  const k = norm($('#q').value.trim());
  return ITEMS.filter((p) => (gridCat === 'all' || p.cat === gridCat)
    && (!k || norm(`${p.name} ${p.sub} ${CAT_LABEL[p.cat]} ${p.variants.map((v) => v.color).join(' ')}`).includes(k)))
    .sort(SORTS[$('#sort').value]);
}
function renderGrid() {
  const q = $('#q').value.trim();
  const list = gridList();
  $('#grid').innerHTML = list.slice(0, gridShown).map((p) => {
    const v = p.variants[0], v2 = p.variants[1];
    const sizes = sortSizes(v.sizes);
    return `<article class="card">
    <button class="card-img photo" data-item="${p.id}" aria-label="Ver ${esc(p.name)}">${v2 && v2.img !== v.img ? `<img class="alt" src="${img(v2.img, 480)}" alt="" loading="lazy">` : ''}<img src="${img(v.img, 480)}" alt="${esc(p.name)}" loading="lazy">${p.compare ? '<span class="badge">Oferta</span>' : ''}</button>
    <h3>${esc(p.name)}</h3><p class="col">${p.variants.length > 1 ? `${p.variants.length} colores` : esc(capf(v.color))}</p>
    <p class="cp"><b class="price">${money(p.price)}</b><span class="price">${money(transfer(p.price))} con transferencia</span></p>
    <div class="qs" data-item="${p.id}">${sizes.length ? `<span class="qs-l">Agregar talle</span>${sizes.slice(0, 7).map((s) => `<button data-s="${esc(s)}" aria-label="Agregar talle ${esc(s)}">${esc(s)}</button>`).join('')}` : '<button class="qs-one" data-s="Único">Agregar a la bolsa</button>'}</div>
  </article>`;
  }).join('');
  $('#result').textContent = q ? `${list.length} ${list.length === 1 ? 'producto' : 'productos'} para “${q}”` : '';
  const empty = $('#empty');
  empty.hidden = list.length > 0;
  if (!list.length) empty.textContent = `No hay productos que coincidan con “${q}”. Probá con un color, como negro, o un tipo, como baggy.`;
  $('#more').hidden = list.length <= gridShown;
  $('#more').textContent = `Ver más (${list.length - gridShown})`;
}
$('#q').addEventListener('input', () => { gridShown = 24; renderGrid(); });
$('#sort').addEventListener('change', renderGrid);
$('#more').addEventListener('click', () => { gridShown += 24; renderGrid(); });
$('#grid').addEventListener('click', (e) => {
  const b = e.target.closest('.qs button');
  if (b) addItem(itemById(b.parentElement.dataset.item), 0, b.dataset.s);
});
document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]');
  if (o) { openDetail(o.dataset.open); return; }
  const it = e.target.closest('[data-item]:not(.qs)');
  if (it && !e.target.closest('.qs')) { openItem(it.dataset.item); return; }
  const z = e.target.closest('[data-zone-open]');
  if (z) { e.preventDefault(); closeDrawer(); zones.open(z.dataset.zoneOpen); return; }
  const w = e.target.closest('[data-walk]');
  if (w) { e.preventDefault(); closeDrawer(); if (zones.isOpen()) zones.close(); $('#perchero').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
  const lk = e.target.closest('[data-look]');
  if (lk) zones.open('outfits', { look: lk.dataset.look });
});

/* ---------- outfits de la crew ---------- */
const crew = $('#crewRow');
crew.innerHTML = OUTFITS.map((o) => `<button class="look" data-look="${o.id}"><img src="${o.photo}" alt="Outfit ${esc(o.name)}" loading="lazy"><b>${esc(o.name)}</b><span>${esc(o.desc)}</span></button>`).join('');
$('#crewNext').addEventListener('click', () => crew.scrollBy({ left: crew.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' }));
$('#crewPrev').addEventListener('click', () => crew.scrollBy({ left: -crew.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' }));

/* ---------- inicio ---------- */
measureFrame();
applyScroll();
showPick(PRODUCTS[0]);
renderGrid();
drawCart();
openFromHash();
