// Tienda Penny SKT: escena de entrada, perchero, colección, detalle y bolsa.
// La escena (js/scene.js) es el frente del local y la pared con el caño; las prendas del caño las arma js/rail.js.
// El visor 3D del detalle (js/rack3d.js, three.js) se carga recién cuando se abre una prenda.
import { PRODUCTS, PANTS, SIZES, CATEGORIES, FREE_SHIPPING, TRANSFER_DISCOUNT } from './data.js';
import { createScene, PHASES, clamp01 } from './scene.js';
import { createRail, hanger } from './rail.js';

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

/* ---------- entrada al local y perchero: una sola escena ---------- */
let rail = null;    // prendas colgadas del caño
let viewer = null;  // visor 3D del detalle
const coarse = matchMedia('(pointer: coarse)').matches;
const walk = $('#walk');
const stage = $('#stage');
const rackUi = $('#rackUi');
document.documentElement.classList.toggle('coarse', coarse);
let live = false, arrived = false, sceneP = 0, ticking = false;
rackUi.inert = true;
$('#rail').inert = true;

function walkProgress() {
  if (reduceMotion) return PHASES.rest;
  const r = walk.getBoundingClientRect();
  return clamp01(-r.top / (walk.offsetHeight - innerHeight));
}
function setLive(on) {
  if (on === live) return;
  live = on;
  walk.classList.toggle('live', on);
  rackUi.inert = !on;
  $('#rail').inert = !on;
}
// Tamaño de las prendas: del caño hasta arriba de los controles, sin taparlos.
function sizeRail({ W, H, mode, railY, railHalf }) {
  const room = rackUi.offsetTop - railY - 10;
  const gh = Math.max(120, Math.min(room / 1.16, H * 0.52));
  const slot = gh * 0.92 * (mode === 'portrait' ? 0.64 : 0.56);
  const st = walk.style;
  st.setProperty('--rail-y', `${(railY - railHalf - 1).toFixed(1)}px`);
  st.setProperty('--gh', `${gh.toFixed(1)}px`);
  st.setProperty('--slot', `${slot.toFixed(1)}px`);
  rail?.relayout();
}
const scene = createScene({
  walk, stage,
  facade: $('#facade'), facImg: $('#facImg'), door: $('#door'), glow: $('#facGlow'), night: $('.fac-night'),
  interior: $('#interior'), intImg: $('#intImg'), heroCopy: $('#heroCopy'), shade: $('.stage-shade'), clockTxt: $('#clockTxt'),
}, {
  onLayout: sizeRail,
  onProgress: ({ live: l, arrived: a, fall }) => {
    setLive(l);
    if (a && !arrived) rail?.sway();
    arrived = a;
    rail?.setFall(fall);
  },
});
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { sceneP = walkProgress(); scene.update(sceneP); ticking = false; });
}
addEventListener('scroll', onScroll, { passive: true });
new ResizeObserver(() => scene.layout()).observe(stage);
new ResizeObserver(() => scene.layout()).observe(rackUi);
// "Ir al perchero" lleva al punto donde las prendas ya se pueden pasar.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href="#perchero"]');
  if (!a) return;
  e.preventDefault();
  closeDrawer();
  scrollTo({ top: walk.offsetTop + (walk.offsetHeight - innerHeight) * PHASES.rest, behavior: reduceMotion ? 'auto' : 'smooth' });
});
$('#rackHint').textContent = coarse ? 'Deslizá para pasar, tocá para dar vuelta' : 'Arrastrá o usá las flechas';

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
  document.body.style.overflow = 'hidden';
  openPanel = el;
  setTimeout(() => $('[data-close]', el)?.focus(), 60);
}
function closeDrawer({ keepScrim = false } = {}) {
  const el = openPanel;
  if (!el) return;
  el.classList.remove('on');
  el.setAttribute('aria-hidden', 'true');
  if (el.id === 'pd') { viewer?.stop(); clearHash(); }
  openPanel = null;
  if (!keepScrim) {
    scrim.classList.remove('on');
    document.body.style.overflow = '';
    lastFocus?.focus?.({ preventScroll: true });
  }
}
scrim.addEventListener('click', () => closeDrawer());
$$('[data-close]').forEach((b) => b.addEventListener('click', () => closeDrawer()));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && openPanel) closeDrawer(); });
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
    : '<p class="c-empty">Tu bolsa está vacía. Elegí algo del perchero.</p>';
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
$('#pkFlip').addEventListener('click', () => rail.flip());
$('#pkMore').addEventListener('click', () => openDetail(current.id));

/* ---------- filtros del perchero ---------- */
let filter = CATEGORIES[0];
$('#tabs').innerHTML = CATEGORIES.map((c, i) => `<button class="tab" role="tab" aria-selected="${i === 0}" data-k="${c.key}">${c.label} <small>${PRODUCTS.filter(c.test).length}</small></button>`).join('');
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('.tab');
  if (!b) return;
  $$('.tab', $('#tabs')).forEach((x) => x.setAttribute('aria-selected', x === b));
  filter = CATEGORIES.find((c) => c.key === b.dataset.k);
  rail.setFilter(filter.test);
});

/* ---------- perchero: las prendas colgadas del caño ---------- */
let hintGone = false;
function hideHint() { if (hintGone) return; hintGone = true; $('#rackHint').classList.add('gone'); }
rail = createRail($('#rail'), $('#railTrack'), PRODUCTS, {
  tag: (p) => `${p.name}, ${money(p.price)}`,
  onSelect: (p) => showPick(p),
  onFlip: (back) => { $('#pkFlip').textContent = back ? 'Ver frente' : 'Ver espalda'; },
  onOpen: (p) => openDetail(p.id),
  onInteract: hideHint,
});
$('#prev').addEventListener('click', () => rail.prev());
$('#next').addEventListener('click', () => rail.next());

/* ---------- detalle de prenda (con link propio: #prenda-id) ---------- */
let detail = null;
let detailSize = null;
let detailView = 'front';
// three.js se baja solo la primera vez que se abre una prenda
let viewerModule = null;
function loadViewer() {
  if (!viewerModule) viewerModule = import('./rack3d.js').then((m) => (m.webglAvailable() ? m : null)).catch(() => null);
  return viewerModule;
}
function setView(v) {
  detailView = v;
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
  detail = p; detailSize = null;
  $('#pdName').textContent = p.name;
  $('#pdColor').textContent = `${p.color}, ${p.cat === 'buzo' ? 'buzo' : 'campera'} de diseño propio`;
  $('#pdPrice').textContent = money(p.price);
  $('#pdTr').textContent = `${money(transfer(p.price))} con transferencia`;
  $('#pdSizes').innerHTML = sizeButtons(p, null);
  $('#pdDesc').textContent = p.desc;
  $('#pdLook').src = p.look; $('#pdLook').alt = `${p.name} puesto`;
  $('#pdViews [data-v=back]').hidden = !p.back;
  $('#guide').hidden = true;
  $('#combo').innerHTML = PANTS.map((c) => `<div class="cc"><img src="${c.img}" alt="" loading="lazy"><b>${c.name}</b><span class="price">${money(c.price)}</span><button data-p="${c.id}">Sumar</button></div>`).join('');
  openDrawer($('#pd'));
  history.replaceState(null, '', `#prenda-${p.id}`);
  if (viewer) viewer.show(p);
  else {
    // mientras carga el 3D (o si el navegador no lo soporta) se ve la foto
    $('#pd3d').innerHTML = `<img src="${p.front}" alt="${esc(p.name)}" style="position:absolute;inset:8%;width:84%;height:84%;object-fit:contain">`;
    loadViewer().then((m) => {
      if (!m || viewer || detail !== p || !$('#pd').classList.contains('on')) return;
      try { $('#pd3d').innerHTML = ''; viewer = m.createViewer($('#pd3d')); viewer.show(p); setView(detailView); } catch { viewer = null; }
    });
  }
  setView(view === 'back' && p.back ? 'back' : 'front');
}
function clearHash() { if (location.hash.startsWith('#prenda-')) history.replaceState(null, '', location.pathname + location.search); }
function openFromHash() { const m = location.hash.match(/^#prenda-([\w-]+)$/); if (m && byId(m[1])) openDetail(m[1]); }
addEventListener('hashchange', openFromHash);
$('#pdViews').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); });
bindSizes($('#pdSizes'), (s) => { detailSize = s; });
$('#pdAdd').addEventListener('click', () => {
  if (!detailSize) return askForSize($('#pdSizes'));
  addGarment(detail, detailSize);
  closeDrawer({ keepScrim: true });
  setTimeout(() => openDrawer($('#cart')), 300);
});
$('#combo').addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (!b) return; addPants(b.dataset.p); b.textContent = 'Sumado'; });
$('#guideBtn').addEventListener('click', () => { $('#guide').hidden = !$('#guide').hidden; });
$('#pdShare').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}#prenda-${detail.id}`;
  try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch { toast(url); }
});
$$('[data-guide]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openDetail(current.id); $('#guide').hidden = false; }));

/* ---------- grilla con búsqueda y orden ---------- */
const SORTS = {
  featured: () => 0,
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
};
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function renderGrid() {
  const q = $('#q').value.trim();
  const k = norm(q);
  const list = PRODUCTS.filter((p) => !k || norm(`${p.name} ${p.color} ${p.cat}`).includes(k)).sort(SORTS[$('#sort').value]);
  $('#grid').innerHTML = list.map((p, i) => `<article class="card" style="--i:${i % 4}">
    <button class="niche" data-open="${p.id}" style="--neck:${p.neck ?? 0.16}" aria-label="Ver ${esc(p.name)} ${esc(p.color)}">
      <span class="niche-hang">${hanger()}${p.back ? `<img class="alt" src="${p.back}" alt="" loading="lazy">` : ''}<img src="${p.front}" alt="${esc(p.name)} ${esc(p.color)}" loading="lazy"></span>
      ${p.sizes.length < 4 ? '<span class="badge">Últimos talles</span>' : ''}
    </button>
    <h3>${esc(p.name)}</h3><p class="col">${esc(p.color)}</p>
    <p class="cp"><b class="price">${money(p.price)}</b><span class="price">${money(transfer(p.price))} con transferencia</span></p>
    <div class="qs" data-id="${p.id}"><span class="qs-l">Agregar talle</span>${SIZES.map((s) => `<button ${p.sizes.includes(s) ? '' : 'disabled'} data-s="${s}" aria-label="Agregar talle ${s}">${s}</button>`).join('')}</div>
  </article>`).join('');
  watchDrops();
  $('#result').textContent = q ? `${list.length} ${list.length === 1 ? 'prenda' : 'prendas'} para “${q}”` : '';
  const empty = $('#empty');
  empty.hidden = list.length > 0;
  if (!list.length) empty.textContent = `No hay prendas que coincidan con “${q}”. Probá con un color, como negro o marrón.`;
}
// Cada prenda cae a su nicho cuando el nicho entra en pantalla.
const dropObserver = reduceMotion ? null : new IntersectionObserver((entries) => {
  entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); dropObserver.unobserve(en.target); } });
}, { rootMargin: '0px 0px -12% 0px' });
if (dropObserver) $('#tienda').classList.add('js-drop');
function watchDrops() { if (dropObserver) $$('#grid .card').forEach((c) => dropObserver.observe(c)); }
$('#q').addEventListener('input', renderGrid);
$('#sort').addEventListener('change', renderGrid);
$('#grid').addEventListener('click', (e) => { const b = e.target.closest('.qs button'); if (b) addGarment(byId(b.parentElement.dataset.id), b.dataset.s); });
document.addEventListener('click', (e) => { const o = e.target.closest('[data-open]'); if (o) openDetail(o.dataset.open); });

/* ---------- la crew ---------- */
const crew = $('#crewRow');
crew.innerHTML = PRODUCTS.map((p) => `<button class="look" data-open="${p.id}"><img src="${p.look}" alt="${esc(p.name)} puesto" loading="lazy"><b>${esc(p.name)}</b><span>${esc(p.color)}</span></button>`).join('');
$('#crewNext').addEventListener('click', () => crew.scrollBy({ left: crew.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' }));
$('#crewPrev').addEventListener('click', () => crew.scrollBy({ left: -crew.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' }));

/* ---------- inicio ---------- */
scene.layout();
sceneP = walkProgress();
scene.update(sceneP);
renderGrid();
drawCart();
openFromHash();
