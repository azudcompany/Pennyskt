// Prendas colgadas del caño de la pared. Es una fila con scroll horizontal:
// la prenda que queda en el centro es la elegida y se ve más grande; las demás se achican según la distancia.
// En el celu se desliza con el dedo (scroll nativo con imán), en la compu se arrastra con el mouse o se usan las flechas.
// Al moverse, las perchas se inclinan según la velocidad y vuelven con un rebote.

const HOOK = 'M50 13V7.4C50 3.6 47.4.9 44.3 1.1 41.4 1.3 39.9 3.9 41.2 6.2';
const WOOD = 'M50 12.5C53.5 12.5 55.5 13.6 57.6 14.8L96.8 27.4C99.6 28.4 99.2 31.6 96.2 31.6H3.8C.8 31.6.4 28.4 3.2 27.4L42.4 14.8C44.5 13.6 46.5 12.5 50 12.5Z';
export function hanger(cls = '') {
  return `<svg class="${cls}" viewBox="0 0 100 34" aria-hidden="true" focusable="false"><path d="${WOOD}" fill="url(#wood)"/><path d="${WOOD}" fill="none" stroke="rgba(70,40,15,.35)" stroke-width=".6"/><path d="${HOOK}" fill="none" stroke="#c4beb4" stroke-width="1.7" stroke-linecap="round"/></svg>`;
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function createRail(rail, track, products, { tag, onSelect, onFlip, onOpen, onInteract } = {}) {
  track.innerHTML = products.map((p) => `
    <div class="g" role="option" aria-selected="false" data-id="${p.id}" style="--neck:${p.neck ?? 0.16}" aria-label="${p.name}, ${p.color}">
      <div class="g-fall"><div class="g-swing"><div class="g-scale">
        ${hanger('g-hanger')}
        <div class="g-body">
          <img class="g-face g-front" src="${p.front}" alt="" draggable="false" decoding="async">
          <img class="g-face g-back${p.back ? '' : ' mirror'}" src="${p.back || p.front}" alt="" draggable="false" loading="lazy" decoding="async">
        </div>
        <span class="g-tag">${tag ? tag(p) : p.name}</span>
      </div></div></div>
    </div>`).join('');
  const items = [...track.children];
  const byEl = new Map(items.map((el, i) => [el, products[i]]));
  items.forEach((el) => {
    const img = el.querySelector('.g-front');
    const setAr = () => { if (img.naturalWidth) el.style.setProperty('--ar', (img.naturalWidth / img.naturalHeight).toFixed(3)); };
    img.complete ? setAr() : img.addEventListener('load', setAr, { once: true });
  });

  let shown = items.slice();
  let sel = -1, raf = 0, lastSL = 0, lastT = 0, stopT = 0, lastFall = -1;

  const centerOf = (el) => el.offsetLeft + el.offsetWidth / 2;
  function nearest() {
    const c = track.scrollLeft + track.clientWidth / 2;
    let best = 0, bd = Infinity;
    shown.forEach((el, i) => { const d = Math.abs(centerOf(el) - c); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function paint() {
    raf = 0;
    const c = track.scrollLeft + track.clientWidth / 2;
    const slot = shown[0]?.offsetWidth || 1;
    shown.forEach((el) => {
      const d = Math.abs(centerOf(el) - c) / slot;
      el.style.setProperty('--s', (1 - 0.2 * Math.min(d, 1)).toFixed(3));
      el.style.zIndex = String(100 - Math.round(Math.min(d, 9) * 10));
    });
    // inclinación por velocidad: las perchas se quedan atrás cuando el caño se mueve rápido
    const now = performance.now(), dt = Math.max(16, now - lastT);
    const v = (track.scrollLeft - lastSL) / dt;
    lastSL = track.scrollLeft; lastT = now;
    track.style.setProperty('--tilt', `${clamp(-v * 7, -11, 11).toFixed(2)}deg`);
    clearTimeout(stopT);
    stopT = setTimeout(() => track.style.setProperty('--tilt', '0deg'), 90);
    const i = nearest();
    if (i !== sel) select(i);
  }
  function select(i) {
    const prev = shown[sel];
    if (prev) { prev.classList.remove('flipped'); prev.setAttribute('aria-selected', 'false'); }
    sel = i;
    const el = shown[sel];
    if (!el) return;
    el.setAttribute('aria-selected', 'true');
    rail.setAttribute('aria-activedescendant', el.id = el.id || `g-${el.dataset.id}`);
    swing(el);
    onSelect?.(byEl.get(el));
  }
  function swing(el) { el.classList.remove('swing'); void el.offsetWidth; el.classList.add('swing'); }
  track.addEventListener('animationend', (e) => e.target.closest('.g')?.classList.remove('swing'));
  track.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });

  function go(i, smooth = true) {
    if (!shown.length) return;
    i = clamp(i, 0, shown.length - 1);
    const left = centerOf(shown[i]) - track.clientWidth / 2;
    track.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
    if (!smooth) { lastSL = track.scrollLeft; paint(); }
  }

  // arrastre con el mouse (en pantallas táctiles el scroll es nativo)
  let drag = null, justDragged = false;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, sl: track.scrollLeft, moved: false, id: e.pointerId };
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; track.classList.add('dragging'); onInteract?.(); }
    if (drag.moved) track.scrollLeft = drag.sl - dx;
  });
  addEventListener('pointerup', () => {
    if (!drag) return;
    if (drag.moved) { justDragged = true; setTimeout(() => (justDragged = false), 0); track.classList.remove('dragging'); go(nearest()); }
    drag = null;
  });
  track.addEventListener('click', (e) => {
    if (justDragged) return;
    const el = e.target.closest('.g');
    if (!el) return;
    const i = shown.indexOf(el);
    if (i === sel) flip(); else { go(i); onInteract?.(); }
  });
  track.addEventListener('touchstart', () => onInteract?.(), { passive: true, once: true });
  rail.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { go(sel + 1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { go(sel - 1); e.preventDefault(); }
    else if (e.key === 'Enter') { onOpen?.(current()); }
    else if (e.key === ' ') { flip(); e.preventDefault(); }
  });

  function flip() {
    const el = shown[sel];
    if (!el) return false;
    const back = el.classList.toggle('flipped');
    onFlip?.(back);
    onInteract?.();
    return back;
  }
  function current() { return byEl.get(shown[sel]); }

  return {
    go, flip, current,
    next() { go(sel + 1); onInteract?.(); },
    prev() { go(sel - 1); onInteract?.(); },
    // todas las prendas cercanas se balancean, como cuando uno llega y toca el caño
    sway() { shown.forEach((el, i) => { if (Math.abs(i - sel) <= 3) setTimeout(() => swing(el), Math.abs(i - sel) * 70); }); },
    setFilter(fn) {
      items.forEach((el) => { el.hidden = !fn(byEl.get(el)); el.classList.remove('flipped'); });
      shown = items.filter((el) => !el.hidden);
      sel = -1;
      go(Math.floor((shown.length - 1) / 2), false);
    },
    // 0 a 1: las prendas se sueltan del caño una tras otra
    setFall(f) {
      if (f === lastFall) return;
      lastFall = f;
      shown.forEach((el, i) => el.style.setProperty('--f', clamp(f * 1.7 - i * 0.09, 0, 1).toFixed(3)));
    },
    // la primera vez arranca en el medio, así hay prendas colgadas a los dos lados
    relayout() { const i = sel >= 0 ? sel : Math.floor((shown.length - 1) / 2); sel = -1; go(i, false); },
  };
}
