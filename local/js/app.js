// Tienda Penny SKT: local con zonas, perchero, detalle, bolsa.
// El perchero 3D se carga aparte (js/rack3d.js) y si no puede arrancar se usa una fila de prendas en 2D.
// Las zonas del local (botones sobre la foto) viven en js/zones.js; el catálogo real en js/catalog.js.
import { ASSETS, PRODUCTS, PANTS, SIZES, CATEGORIES, FREE_SHIPPING, TRANSFER_DISCOUNT, RACK_GEO, ATLAS, ZONES } from './data.js';
import { ITEMS, itemById, itemsOf, img, sortSizes, CAT_LABEL, OUTFITS, ensureItem } from './catalog.js';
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

/* ---------- el local ----------
   La foto del local con los caños vacíos y las prendas en 3D colgadas ahí desde que abre la página (js/store3d.js).
   Bajar acerca la cámara al perchero de buzos; tocar otro perchero la acerca a ese. Llegando, se abre la escena
   aparte de ese perchero (js/rack3d.js), con su fondo: ahí se pasan las prendas, se dan vuelta y se elige talle.
   Si el navegador no tiene 3D, queda la foto y los percheros se abren como lista. */
let shop = null;        // escena 3D del local
let viewer = null;      // visor 3D del detalle
let store3d = null;     // módulo de la escena (también trae el visor)
const walk = $('#walk');
const stage = $('#stage');
const LIVE = 0.55;      // desde acá del recorrido el perchero de buzos ya se usa
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
let walkP = 0, ticking = false, rackId = null, focusId = null;
let rack = null, rackLoading = null, rackFailed = false, holdT = 0;   // escena aparte de los percheros
function walkProgress() {
  const r = walk.getBoundingClientRect();
  return clamp01(-r.top / (walk.offsetHeight - innerHeight));
}
// Lugar libre de la escena arriba del panel de la prenda: ahí tiene que entrar el perchero al acercarse.
// Arriba se descuenta lo que tapa el header; abajo, el panel (que sube si la escena se sale de la pantalla).
function uiArea() {
  const W = stage.clientWidth, H = stage.clientHeight, r = stage.getBoundingClientRect();
  const covered = Math.max(0, $('.hdr').getBoundingClientRect().bottom - r.top);
  // Las prendas pueden quedar un poco detrás del panel: así el perchero se ve más cerca.
  const ui = $('#rackUi').offsetTop, visBottom = H - Math.max(0, r.bottom - innerHeight);
  const bottom = Math.max(H * 0.45, ui + (visBottom - ui) * 0.35);
  const top = covered + Math.min(24, H * 0.03);
  return { x: W * 0.03, y: top, w: W * 0.94, h: Math.max(120, bottom - top) };
}
// Al cargar, la escena arranca debajo del aviso y el header y se sale por abajo: el panel del perchero sube lo mismo.
function setLift() {
  const lift = Math.max(0, stage.getBoundingClientRect().bottom - innerHeight);
  walk.style.setProperty('--lift', lift + 'px');
}
function applyScroll() {
  walkP = walkProgress();
  setLift();
  walk.style.setProperty('--p', walkP.toFixed(4));
  walk.classList.toggle('past-copy', walkP > 0.26);
  zones?.setWalk(0, walkP);
  if (focusId || zones?.isOpen()) return;    // un perchero o mueble abierto se queda con la cámara
  if (shop) shop.setZoom(RACK_GEO.buzos.frame, uiArea(), reduceMotion ? (walkP > 0.02 ? 1 : 0) : smooth(walkP / LIVE));
  setRack(walkP >= LIVE * 0.97 ? 'buzos' : null);
}
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { applyScroll(); ticking = false; });
}
addEventListener('scroll', onScroll, { passive: true });
// Al trabar el scroll desaparece la barra y la escena cambia de ancho: se reacomoda sin cortar el acercamiento.
new ResizeObserver(() => { if (focusId && shop) shop.setArea(uiArea()); else applyScroll(); rack?.refit(); }).observe(stage);
const COARSE = matchMedia('(pointer: coarse)').matches;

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
  else if (focusId) unfocus();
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

/* ---------- percheros: qué hay colgado en cada uno ---------- */
// span: del caño al ruedo de la prenda más larga; narrow: ancho que entra en el celu (encuadran la cámara de cada escena).
// gap: de la de adelante a la vecina, según lo ancha que es la prenda, para que nunca se toquen.
const RACKS = {
  buzos: { title: 'Buzos y camperas', zone: 'buzos', tabs: CATEGORIES, span: 1.3, narrow: 1.45, gap: 0.98 },
  camisas: { title: 'Camisas', zone: 'camisas', span: 1.25, narrow: 1.5, gap: 0.9 },
  verano: { title: 'Trajes de baño y bermudas', zone: 'verano', span: 0.9, narrow: 1.25, gap: 0.7, tabs: [
    { key: 'all', label: 'Todo', test: () => true },
    { key: 'mallas', label: 'Trajes de baño', test: (p) => p.cat === 'mallas' },
    { key: 'bermudas', label: 'Bermudas', test: (p) => p.cat === 'bermudas-y-shorts' },
  ] },
  pantalones: { title: 'Pantalones', zone: 'pantalones', span: 1.52, narrow: 1.3, gap: 0.75 },
};
// Prendas de cada perchero. Buzos: los recortes de frente y espalda. El resto: recortes de las fotos de la tienda.
const RACK_ITEMS = {
  buzos: PRODUCTS.map((p) => ({ ...p, kind: 'buzo', rack: 'buzos' })),
  camisas: [], verano: [], pantalones: [],
};
const GRP = { camisas: ['camisas', 'camisas', 'Manga corta'], pantalones: ['pantalones', 'pantalones', 'Rectos'], mallas: ['verano', 'mallas', 'Trajes de baño'], bermudas: ['verano', 'bermudas-y-shorts', 'Bermudas'] };
for (const [grp, name, color, price, sizes, photo, x, y, w, h] of ATLAS) {
  const [rack, cat, sub] = GRP[grp];
  const sz = sortSizes(sizes.split(' ').filter(Boolean));
  const { id, vi } = ensureItem({ cat, sub, name, price, color, photo, sizes: sz });
  // Alto real aproximado (el buzo mide 1.12): bermudas y mallas cuelgan de broches, igual que los pantalones.
  RACK_ITEMS[rack].push({ id: `${grp}-${x}-${y}`, itemId: id, vi, cat, name, color, price, sizes: sz, rack,
    atlas: { url: ASSETS.atlas, r: [x, y, w, h] }, neck: 0.1,
    h: { camisas: 1.05, pantalones: 1.32, mallas: 0.62, bermudas: 0.7 }[grp], clip: grp !== 'camisas' });
}
const RACK_ALL = Object.values(RACK_ITEMS).flat();
let current = null;
let pickSize = null;
function sizeHtml(p) {
  const std = p.kind === 'buzo';
  const list = std ? SIZES : p.sizes;
  if (!list.length) return '<span class="one">Talle único</span>';
  return list.map((s) => {
    const ok = !std || p.sizes.includes(s);
    return `<button class="sz" role="radio" aria-checked="false" ${ok ? '' : 'disabled aria-disabled="true"'} data-s="${esc(s)}">${esc(s)}</button>`;
  }).join('');
}
function showPick(p) {
  current = p; pickSize = p.sizes.length ? null : 'Único';
  $('#pkName').textContent = p.name;
  $('#pkColor').textContent = p.color;
  $('#pkPrice').textContent = money(p.price);
  $('#pkTr').textContent = `${money(transfer(p.price))} con transferencia`;
  $('#pkSizes').innerHTML = sizeHtml(p);
  $('#pkFlip').hidden = !p.back;
  $('#pkFlip').textContent = 'Ver espalda';
}
bindSizes($('#pkSizes'), (s) => { pickSize = s; });
function addCurrent(size) {
  if (current.kind === 'buzo') addGarment(current, size);
  else addItem(itemById(current.itemId), current.vi, size);
}
$('#pkAdd').addEventListener('click', () => (pickSize ? addCurrent(pickSize) : askForSize($('#pkSizes'))));
$('#pkFlip').addEventListener('click', () => { if (rack) { const back = rack.flip(); $('#pkFlip').textContent = back ? 'Ver frente' : 'Ver espalda'; hideHint(); } });
function openCurrent() { if (!current) return; if (current.kind === 'buzo') openDetail(current.id); else openItem(current.itemId, current.vi); }
$('#pkMore').addEventListener('click', openCurrent);

let filter = null;
/* ---------- escena aparte de cada perchero (js/rack3d.js) ----------
   Un solo caño 3D para todas las secciones: al abrir una, cuelgan solo sus prendas, separadas,
   la de adelante de frente y las otras de costado, y llegan corriéndose por el caño. */
const rackTest = (id) => (p) => p.rack === id && (!filter || filter.test(p));
// El caño arriba, debajo del header; el ruedo puede quedar un poco detrás del panel.
function rackFrame() {
  const a = uiArea(), H = stage.clientHeight || 1;
  return { rail: Math.max(0.06, (a.y + Math.min(40, H * 0.05)) / H), bottom: (a.y + a.h) / H };
}
function ensureRack() {
  if (rack) return Promise.resolve(rack);
  if (!rackLoading) rackLoading = import('./rack3d.js').then((m) => {
    if (!m.webglAvailable()) throw new Error('webgl');
    rack = m.createRack($('#rsRack'), RACK_ALL, {
      frame: rackFrame, span: RACKS.buzos.span,
      onSelect: (p) => { if (p.rack === rackId) showPick(p); },
      onFlip: (back) => { $('#pkFlip').textContent = back ? 'Ver frente' : 'Ver espalda'; hideHint(); },
      onOpen: () => openCurrent(),
      onInteract: hideHint,
    });
    rack.hold(true);
    return rack;
  }).catch((err) => { console.warn('Perchero 3D no disponible:', err); rackFailed = true; throw err; });
  return rackLoading;
}
// Abre la escena del perchero (o la cierra con id null) y muestra sus controles.
function setRack(id) {
  if (id === rackId) return;
  if (id && rackFailed) return;
  rackId = id;
  walk.classList.toggle('racking', !!id);
  $('#rackUi').inert = !id;
  $('#rackScene').setAttribute('aria-hidden', String(!id));
  clearTimeout(holdT);
  if (!id) { holdT = setTimeout(() => rack?.hold(true), 700); return; }
  $('#rsBg').style.backgroundImage = `url("${ASSETS.rackBg[id]}")`;
  const r = RACKS[id];
  $('#rackTitle').textContent = r.title;
  filter = r.tabs ? r.tabs[0] : null;
  $('#tabs').hidden = !r.tabs;
  $('#tabs').innerHTML = r.tabs ? r.tabs.map((c, i) => `<button class="tab" role="tab" aria-selected="${i === 0}" data-k="${c.key}">${c.label} <small>${RACK_ITEMS[id].filter(c.test).length}</small></button>`).join('') : '';
  const n = ZONES.find((z) => z.id === r.zone).cats.reduce((a, c) => a + itemsOf(c).length, 0);
  $('#rackAll').textContent = `Ver todo (${n})`;
  $('#rackAll').dataset.zoneOpen = r.zone;
  // Tocar la de adelante la da vuelta si tiene espalda (buzos); si no, abre el detalle.
  const back = RACK_ITEMS[id].some((p) => p.back);
  $('#rackHint').textContent = COARSE ? `Deslizá para pasar, tocá la de adelante para ${back ? 'verla de espalda' : 'ver el detalle'}`
    : 'Arrastrá para pasar las prendas';
  hintGone = false; $('#rackHint').classList.remove('gone');
  ensureRack().then((rk) => {
    if (rackId !== id) return;
    rk.hold(false);
    rk.show(rackTest(id), r.span, r.narrow, r.gap);
  }).catch(() => {
    if (rackId !== id) return;
    const wasFocus = focusId;
    setRack(null);
    if (wasFocus) unfocus().then(() => zones.open(id));
  });
}
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('.tab');
  if (!b || !rackId) return;
  $$('.tab', $('#tabs')).forEach((x) => x.setAttribute('aria-selected', x === b));
  filter = RACKS[rackId].tabs.find((c) => c.key === b.dataset.k);
  rack?.setFilter(rackTest(rackId));
});
let hintGone = false;
function hideHint() { if (hintGone) return; hintGone = true; $('#rackHint').classList.add('gone'); }

// Tocar un perchero (o su botón): la cámara se acerca a ese mueble de la foto y, llegando, se abre su escena.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function focusRack(id) {
  if (!shop || rackFailed) { zones.open(id); return; }
  if (id === 'buzos') { $('#perchero').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
  if (focusId === id) return;
  if (zones.isOpen()) zones.close(true);
  if (walkP > 0.02) { scrollTo({ top: 0, behavior: 'instant' }); applyScroll(); }
  focusId = id; zoneLocked = true; syncLock();
  walk.classList.add('focusing');
  setRack(null);
  ensureRack().catch(() => {});   // el caño se prepara mientras la cámara avanza
  const zoom = shop.animateZoom(shop.rackRect(id), uiArea(), 1, reduceMotion ? 0 : 1100);
  await wait(reduceMotion ? 0 : 620);
  if (focusId === id) { setRack(id); history.replaceState(null, '', `#zona-${id}`); }
  await zoom;
}
async function unfocus() {
  if (!focusId) return;
  setRack(null);
  await shop.animateZoom(null, null, 0, reduceMotion ? 0 : 950);
  focusId = null; zoneLocked = false; syncLock();
  walk.classList.remove('focusing');
  if (location.hash.startsWith('#zona-')) history.replaceState(null, '', location.pathname + location.search);
  applyScroll();
}
$('#rackBack').addEventListener('click', () => {
  if (focusId) unfocus();
  else scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
});
$('#prev').addEventListener('click', () => { rack?.prev(); hideHint(); });
$('#next').addEventListener('click', () => { rack?.next(); hideHint(); });
addEventListener('keydown', (e) => {
  if (!rackId || openPanel || zones?.isOpen()) return;
  if (e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowRight') { rack?.next(); e.preventDefault(); }
  if (e.key === 'ArrowLeft') { rack?.prev(); e.preventDefault(); }
});

// Arranque de la escena 3D: three.js se carga apenas abre la página; mientras tanto se ve la foto.
async function startShop() {
  try {
    store3d = await import('./store3d.js');
    if (!store3d.webglAvailable()) throw new Error('webgl');
    const racks = {};
    for (const [id, geo] of Object.entries(RACK_GEO)) racks[id] = { ...geo, items: RACK_ITEMS[id], start: id === 'buzos' || id === 'camisas' ? 0 : Math.floor(RACK_ITEMS[id].length / 2) };
    shop = store3d.createStore($('#store'), {
      background: ASSETS.localClean,
      racks,
      onReady: () => {
        walk.classList.add('store-on'); applyScroll();
        setTimeout(() => ensureRack().then((rk) => rk.preload((p) => p.rack === 'buzos')).catch(() => {}), 1200);
      },
      onSelect: (id, p) => { if (id === rackId) showPick(p); },
      onFlip: (back, p) => { if (back === null) openItem(p.itemId, p.vi); else { $('#pkFlip').textContent = back ? 'Ver frente' : 'Ver espalda'; hideHint(); } },
      onInteract: hideHint,
    });
    zones.setPanHook((x) => shop.setPan(x));
    applyScroll();
  } catch (err) {
    console.warn('Local 3D no disponible, queda la foto:', err);
    shop = null;
  }
}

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
  if (!viewer && shop) {
    import('./rack3d.js').then((m) => { if (viewer || detail !== p) return; try { $('#pd3d').innerHTML = ''; viewer = m.createViewer($('#pd3d')); viewer.show(p); setView('front'); } catch { viewer = null; } });
  }
  if (viewer) viewer.show(p);
  else $('#pd3d').innerHTML = `<img src="${p.front}" alt="${esc(p.name)}" style="position:absolute;inset:8%;width:84%;height:84%;object-fit:contain">`;
  setView(view === 'back' && p.back ? 'back' : 'front');
}
function clearHash() { if (location.hash.startsWith('#prenda-')) history.replaceState(null, '', location.pathname + location.search); }
function openFromHash() {
  const z = location.hash.match(/^#zona-([\w-]+)$/);
  if (z) { if (RACKS[z[1]]) focusRack(z[1]); else zones.open(z[1]); return; }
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
$$('[data-guide]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openDetail(current?.kind === 'buzo' ? current.id : PRODUCTS[0].id); $('#guide').hidden = false; }));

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
  onRack: (id) => focusRack(id),
  onProduct: (id, vi) => openItem(id, vi),
  onLock: (on) => { zoneLocked = on || !!focusId; syncLock(); },
  // La zona se abre sobre la misma foto: la cámara se acerca al mueble y el panel entra al costado.
  onZoom: (rect, area) => shop ? shop.animateZoom(rect, area, 1, reduceMotion ? 0 : 1000) : Promise.resolve(),
  onUnzoom: () => {
    if (!shop) return Promise.resolve();
    if (focusId) return shop.animateZoom(shop.rackRect(focusId), uiArea(), 1, reduceMotion ? 0 : 800);
    if (walkP > 0.02) { applyScroll(); return Promise.resolve(); }
    return shop.animateZoom(null, null, 0, reduceMotion ? 0 : 900);
  },
  beforeOpen: () => { if (walkP > 0.02 && !focusId) { scrollTo({ top: 0, behavior: 'instant' }); applyScroll(); } },
  hasStage: () => !!shop,
});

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
  if (z) {
    e.preventDefault(); closeDrawer();
    const id = z.dataset.zoneOpen;
    // Desde el menú, un perchero se abre acercándose a él; desde "Ver todo" se abre la lista.
    if (RACKS[id] && !z.closest('#rackUi')) focusRack(id);
    else zones.open(id);
    return;
  }
  const w = e.target.closest('[data-walk]');
  if (w) { e.preventDefault(); closeDrawer(); if (zones.isOpen()) zones.close(); if (focusId) unfocus(); $('#perchero').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
  const lk = e.target.closest('[data-look]');
  if (lk) zones.open('outfits', { look: lk.dataset.look });
});

/* ---------- outfits de la crew ---------- */
const crew = $('#crewRow');
crew.innerHTML = OUTFITS.map((o) => `<button class="look" data-look="${o.id}"><img src="${o.photo}" alt="Outfit ${esc(o.name)}" loading="lazy"><b>${esc(o.name)}</b><span>${esc(o.desc)}</span></button>`).join('');
$('#crewNext').addEventListener('click', () => crew.scrollBy({ left: crew.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' }));
$('#crewPrev').addEventListener('click', () => crew.scrollBy({ left: -crew.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' }));

/* ---------- inicio ---------- */
applyScroll();
showPick(RACK_ITEMS.buzos[0]);
startShop();
renderGrid();
drawCart();
openFromHash();
