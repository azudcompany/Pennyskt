// Zonas del local: botones sobre la foto y lo que se abre al tocarlos.
// Los percheros (buzos, camisas, verano, pantalones) se abren acercando la cámara de la escena 3D (lo maneja app.js).
// Mesas, vitrina y outfits: la misma cámara se acerca al mueble y entra un panel al costado (abajo en el celu).
import { ASSETS, ZONES } from './data.js';
import { itemsOf, OUTFITS, img, itemById } from './catalog.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const money = (n) => '$' + Math.round(n).toLocaleString('es-AR');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function createZones({ walk, stage, reduceMotion, onRack, onProduct, onLock, onZoom, onUnzoom, beforeOpen, hasStage }) {
  const layer = $('#hotspots');
  const zoneEl = $('#zone');
  const panel = $('#zonePanel');
  const body = $('#zoneBody');
  const tabsEl = $('#zoneTabs');
  const mobileQ = matchMedia('(max-aspect-ratio: 9/10)');
  const sheetQ = matchMedia('(max-width: 760px)');
  const A = ASSETS.localAspect;

  /* ---------- botones sobre la foto ---------- */
  layer.innerHTML = ZONES.map((z, i) => `<button class="hs" style="--i:${i}" data-zone="${z.id}" aria-label="${esc(z.label)}${z.walk ? ': ir al perchero' : ': ver lo que hay'}"><span class="hs-in"><span class="hs-dot" aria-hidden="true"></span><span class="hs-label">${z.short ? `<span class="l-long">${esc(z.label)}</span><span class="l-short">${esc(z.short)}</span>` : esc(z.label)}</span></span></button>`).join('');
  $('#zoneChips').innerHTML = ZONES.filter((z) => !z.alias).map((z) => `<button class="chip" data-zone="${z.id}">${esc(z.short || z.label)}</button>`).join('');
  const spots = $$('.hs', layer);

  let hx = 0.12;            // paneo de la foto en el celu (posición horizontal del recorte)
  let ox = 0.5;             // recorte aplicado
  let heroP = 0;            // avance del recorrido (0 = foto del inicio)
  let walkV = 0;
  let panHook = null;
  function imageRect() {    // dónde cae la foto dentro de la escena (object-fit: cover)
    const W = stage.clientWidth, H = stage.clientHeight;
    const w = Math.max(W, H * A), h = w / A;
    return { W, H, w, h, x: (W - w) * ox, y: (H - h) * 0.25 };
  }
  function place() {
    const r = imageRect();
    for (const b of spots) {
      const z = ZONES.find((x) => x.id === b.dataset.zone);
      const left = r.x + z.x * r.w, top = r.y + z.y * r.h;
      b.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      b.classList.toggle('off', left < 10 || left > r.W - 10);
      b.classList.toggle('hs-l', left > r.W - 190 && left > 200);   // el nombre va del lado donde entra
    }
  }
  function applyCrop() {
    if (mobileQ.matches) {
      const k = smooth(walkV / 0.08);
      ox = hx * (1 - k) + (0.16 + walkV * 0.34) * k;
    } else ox = 0.5;
    walk.style.setProperty('--ox', (ox * 100).toFixed(2) + '%');
    panHook?.(ox);
    if (heroP < 0.03) place();
  }
  function setWalk(v, p) {
    walkV = v; heroP = p;
    walk.classList.toggle('past-hero', p > 0.015);
    applyCrop();
  }
  new ResizeObserver(() => { applyCrop(); place(); }).observe(stage);
  mobileQ.addEventListener?.('change', applyCrop);

  // En el celu se ve una parte del local: se recorre deslizando de costado.
  let drag = null, swallowClick = false, hinted = false;
  function hideHint() { if (hinted) return; hinted = true; walk.classList.add('panned'); }
  layer.addEventListener('pointerdown', (e) => {
    if (!mobileQ.matches || heroP > 0.02 || e.button > 0) return;
    drag = { x: e.clientX, y: e.clientY, hx, moved: false, id: e.pointerId };
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) drag.moved = true;
      else if (Math.abs(dy) > 10) { drag = null; return; }
      else return;
    }
    const r = imageRect();
    hx = clamp01(drag.hx - dx / Math.max(1, r.w - r.W));
    applyCrop(); hideHint();
  }, { passive: true });
  // El click que sigue a un arrastre no abre la zona (llega en el mismo turno que el pointerup).
  const endDrag = () => { if (drag?.moved) { swallowClick = true; setTimeout(() => { swallowClick = false; }, 0); } drag = null; };
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', () => { drag = null; });

  function onSpot(e) {
    const b = e.target.closest('[data-zone]');
    if (!b) return;
    if (swallowClick) { swallowClick = false; return; }
    const z = ZONES.find((x) => x.id === b.dataset.zone);
    if (z.rack) { onRack(z.id); return; }
    open(z.id, { from: b });
  }
  layer.addEventListener('click', onSpot);
  $('#zoneChips').addEventListener('click', onSpot);

  /* ---------- contenido de cada mueble ---------- */
  const first = (p, vi = 0) => p.variants[Math.min(vi, p.variants.length - 1)];
  const colorsTxt = (p) => (p.variants.length > 1 ? `${p.variants.length} colores` : cap(p.variants[0].color) || '');
  const priceHtml = (p) => `<b class="price">${money(p.price)}</b>${p.compare ? `<s class="price">${money(p.compare)}</s>` : ''}`;
  const hanger = '<svg class="hg-hanger" viewBox="0 0 120 44" aria-hidden="true"><path class="hook" d="M60 24V13.5c0-2 1.4-3 3-4.2 2.4-1.8 3.4-3.6 3.4-5.8A6.4 6.4 0 0 0 54 4"/><path class="bar" d="M60 21 9 36.5c-3 1-2.4 4.5.8 4.5h100.4c3.2 0 3.8-3.5.8-4.5Z"/></svg>';

  function cardVitrina(p) {
    const v = first(p);
    return `<button class="vi" data-id="${p.id}" data-vi="0"><span class="vi-img"><img src="${img(v.img, 320)}" alt="" loading="lazy" decoding="async"></span><span class="vi-tag"><span class="vi-n">${esc(p.name)}</span><span class="vi-p">${priceHtml(p)}</span></span></button>`;
  }
  function cardMesa(p) {
    const v = first(p);
    return `<button class="st" data-id="${p.id}" data-vi="0"><span class="st-img"><img src="${img(v.img, 480)}" alt="" loading="lazy" decoding="async"></span><span class="st-n">${esc(p.name)}</span><span class="st-m">${priceHtml(p)}</span><span class="st-c">${esc(colorsTxt(p))}</span></button>`;
  }
  function cardPercha(p) {
    const v = first(p);
    return `<button class="hg" data-id="${p.id}" data-vi="0">${hanger}<span class="hg-img"><img src="${img(v.img, 480)}" alt="" loading="lazy" decoding="async"></span><span class="hg-n">${esc(p.name)}</span><span class="hg-p">${priceHtml(p)}</span></button>`;
  }
  const listOf = (z) => z.cats.flatMap((c) => itemsOf(c));   // en el orden de las categorías de la zona
  function groups(list) {
    const g = new Map();
    for (const p of list) { const k = p.sub || 'Otros'; if (!g.has(k)) g.set(k, []); g.get(k).push(p); }
    return [...g.entries()];
  }

  let cur = null;      // zona abierta
  let curTab = 'Todo';
  function renderTabs(z, list) {
    if (z.kind === 'perchero' || z.kind === 'outfits') { tabsEl.innerHTML = ''; tabsEl.hidden = true; return; }
    const subs = groups(list).filter(([k]) => k !== 'Otros' || list.length < 20);
    tabsEl.hidden = subs.length < 2;
    tabsEl.innerHTML = [['Todo', list.length], ...subs.map(([k, v]) => [k, v.length])]
      .map(([k, n]) => `<button class="ztab" role="tab" aria-selected="${k === curTab}" data-tab="${esc(k)}">${esc(k)} <small>${n}</small></button>`).join('');
  }
  function renderBody(z) {
    if (z.kind === 'outfits') {
      body.innerHTML = `<div class="looks">${OUTFITS.map((o) => {
        const pieces = o.pieces.map(({ id, vi }) => ({ p: itemById(id), vi })).filter((x) => x.p);
        const total = pieces.reduce((a, x) => a + x.p.price, 0);
        return `<article class="lk" id="look-${o.id}"><img class="lk-ph" src="${o.photo}" alt="Outfit ${esc(o.name)}" loading="lazy" decoding="async">
          <div class="lk-info"><h3>${esc(o.name)}</h3><p>${esc(o.desc)}</p>
          <ul class="lk-list">${pieces.map(({ p, vi }) => `<li><button class="lk-pc" data-id="${p.id}" data-vi="${vi}"><img src="${img(first(p, vi).img, 240)}" alt="" loading="lazy"><span>${esc(p.name)}</span><b class="price">${money(p.price)}</b></button></li>`).join('')}</ul>
          <p class="lk-tot">El look completo: <b class="price">${money(total)}</b></p></div></article>`;
      }).join('')}</div>`;
      return;
    }
    const list = listOf(z);
    if (z.kind === 'perchero') {
      body.innerHTML = groups(list).map(([k, v]) => `<section class="row"><h3>${esc(k)} <small>${v.length}</small></h3>
        <div class="rail"><div class="rail-track">${v.map(cardPercha).join('')}</div></div></section>`).join('');
      return;
    }
    const shown = curTab === 'Todo' ? list : list.filter((p) => (p.sub || 'Otros') === curTab);
    body.innerHTML = z.kind === 'vitrina'
      ? `<div class="case"><div class="case-light" aria-hidden="true"></div><div class="shelves">${shown.map(cardVitrina).join('')}</div></div>`
      : `<div class="table"><div class="piles">${shown.map(cardMesa).join('')}</div></div>`;
  }
  tabsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.ztab');
    if (!b || !cur) return;
    curTab = b.dataset.tab;
    $$('.ztab', tabsEl).forEach((x) => x.setAttribute('aria-selected', x === b));
    renderBody(cur);
    body.scrollTop = 0;
  });
  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (b) onProduct(b.dataset.id, +b.dataset.vi || 0);
  });
  // Percheros: la rueda del mouse pasa las perchas de costado.
  body.addEventListener('wheel', (e) => {
    const t = e.target.closest('.rail');
    if (!t || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const max = t.scrollWidth - t.clientWidth;
    if (max <= 0) return;
    if ((e.deltaY > 0 && t.scrollLeft < max - 1) || (e.deltaY < 0 && t.scrollLeft > 0)) { t.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });

  /* ---------- acercarse al mueble (con la cámara de la escena) ---------- */
  let lastFocus = null, closeT = 0;
  function target(z) {
    const vw = innerWidth, vh = innerHeight;
    const top = Math.max(0, $('.hdr').getBoundingClientRect().bottom);
    const sheet = sheetQ.matches;
    const left = !sheet && z.x > 0.75;   // muebles de la derecha: el panel entra por la izquierda
    const pw = panel.offsetWidth;
    const area = sheet
      ? { x: 0, y: top, w: vw, h: Math.max(80, vh - top - panel.offsetHeight) }
      : { x: left ? pw : 0, y: top, w: vw - pw, h: vh - top };
    return { area, top, left };
  }
  // Lugar libre en coordenadas de la escena (la escena arranca debajo del aviso y el header).
  function stageArea(z) {
    const { area } = target(z);
    const s = stage.getBoundingClientRect();
    const pad = 24;
    return { x: area.x - s.left + pad, y: area.y - s.top + pad, w: area.w - pad * 2, h: area.h - pad * 2 };
  }
  const frameOf = (z) => z.frame || ZONES.find((x) => x.id === z.id)?.frame;

  function open(id, { tab, look, from } = {}) {
    const z = ZONES.find((x) => x.id === id);
    if (!z) return;
    clearTimeout(closeT);
    const wasOpen = !!cur;
    if (!wasOpen) beforeOpen?.();
    cur = z;
    curTab = tab || z.tab || 'Todo';
    zoneEl.dataset.kind = z.kind;
    zoneEl.classList.toggle('flat', !hasStage());
    zoneEl.classList.toggle('side-l', target(z).left);
    $('#zoneTitle').textContent = z.title;
    const list = z.cats ? listOf(z) : [];
    $('#zoneLead').textContent = z.lead;
    $('#zoneCount').textContent = z.kind === 'outfits' ? `${OUTFITS.length} looks` : `${list.length} productos`;
    renderTabs(z, list);
    renderBody(z);
    body.scrollTop = 0;
    if (!wasOpen) {
      zoneEl.classList.remove('closing');
      lastFocus = from || document.activeElement;
      zoneEl.style.setProperty('--zt', target(z).top + 'px');
      zoneEl.hidden = false;
      onLock(true);
      requestAnimationFrame(() => requestAnimationFrame(() => zoneEl.classList.add('on')));
      setTimeout(() => $('#zoneBack').focus({ preventScroll: true }), reduceMotion ? 0 : 420);
    }
    const rect = z.rack ? null : frameOf(z);   // en los percheros la cámara ya está donde tiene que estar
    if (rect) onZoom(rect, stageArea(z));
    if (!z.alias) history.replaceState(null, '', `#zona-${z.id}`);
    if (look) setTimeout(() => $(`#look-${look}`)?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' }), 500);
  }
  function close(quiet) {
    if (!cur) return;
    zoneEl.classList.remove('on');
    zoneEl.classList.add('closing');
    cur = null;
    if (!quiet && location.hash.startsWith('#zona-')) history.replaceState(null, '', location.pathname + location.search);
    if (!quiet) onUnzoom();
    closeT = setTimeout(() => {
      zoneEl.hidden = true;
      onLock(false);
      if (!quiet) lastFocus?.focus?.({ preventScroll: true });
    }, reduceMotion ? 0 : 560);
  }
  $('#zoneBack').addEventListener('click', close);
  $('#zoneShade').addEventListener('click', close);

  applyCrop();
  place();
  return { setWalk, open, close, isOpen: () => !!cur, place, setPanHook(fn) { panHook = fn; fn(ox); } };
}
