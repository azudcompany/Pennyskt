// Escena de entrada de Penny SKT, manejada por el scroll:
// frente del local cerrado -> se prenden las luces -> se abre la puerta -> la cámara entra hasta el caño.
// Son dos fotos en capas (frente y pared de adentro). El frente tiene un agujero donde está la puerta,
// así que lo que se ve a través de la puerta es la pared real con las prendas colgadas.
import { SCENE } from './data.js';

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeInOut = (x) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const span = (p, [a, b]) => clamp01((p - a) / (b - a));

// Tramos del recorrido, como fracción del scroll de la sección.
export const PHASES = {
  open: [0, 0.07],      // se prenden las luces, el reloj pasa a "abierto"
  door: [0.07, 0.19],   // se abre la puerta
  zoom: [0.13, 0.46],   // la cámara entra por la puerta
  ui: [0.47, 0.55],     // aparecen los controles del perchero
  live: [0.5, 0.88],    // se pueden pasar las prendas
  fall: [0.88, 0.99],   // las prendas caen hacia la colección
  rest: 0.64,           // punto de descanso: adonde llevan los links "Ir al perchero"
};

function cover(W, H, aspect, fx, fy) {
  let w, h;
  if (W / H > aspect) { w = W; h = W / aspect; } else { h = H; w = H * aspect; }
  return { x: (W - w) * fx, y: (H - h) * fy, w, h };
}

export function createScene(el, { onLayout, onProgress } = {}) {
  const { walk, stage, facade, facImg, door, glow, night, interior, intImg, heroCopy, shade, clockTxt } = el;
  let mode = null, cfg = null, L = null, p = 0;

  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    const m = W / H < 0.9 ? 'portrait' : 'landscape';
    if (m !== mode) {
      mode = m; cfg = SCENE[m];
      facImg.src = cfg.facade;
      intImg.src = cfg.interior;
      door.style.backgroundImage = `url("${cfg.facade}")`;
      glow.innerHTML = cfg.glow.map(() => '<i></i>').join('');
    }
    const fb = cover(W, H, cfg.facadeAspect, cfg.focusX, 0.62);
    const ib = cover(W, H, cfg.interiorAspect, cfg.interiorFocusX, 0.5);
    const px = (n) => `${n}px`;
    Object.assign(facImg.style, { left: px(fb.x), top: px(fb.y), width: px(fb.w), height: px(fb.h) });
    Object.assign(intImg.style, { left: px(ib.x), top: px(ib.y), width: px(ib.w), height: px(ib.h) });

    // Puerta: la hoja es un recorte de la misma foto; en la foto queda un agujero un poco más chico que la hoja.
    const d = cfg.door;
    const dx = fb.x + d.x0 * fb.w, dy = fb.y + d.y0 * fb.h, dw = (d.x1 - d.x0) * fb.w, dh = (d.y1 - d.y0) * fb.h;
    const s = facImg.style;
    s.webkitMaskImage = s.maskImage = 'linear-gradient(#000,#000),linear-gradient(#000,#000)';
    s.webkitMaskSize = s.maskSize = `100% 100%, ${px(dw - 2)} ${px(dh - 2)}`;
    s.webkitMaskPosition = s.maskPosition = `0 0, ${px(d.x0 * fb.w + 1)} ${px(d.y0 * fb.h + 1)}`;
    Object.assign(door.style, {
      left: px(dx), top: px(dy), width: px(dw), height: px(dh),
      backgroundSize: `${px(fb.w)} ${px(fb.h)}`, backgroundPosition: `${px(-d.x0 * fb.w)} ${px(-d.y0 * fb.h)}`,
    });
    [...glow.children].forEach((g, i) => {
      const c = cfg.glow[i];
      Object.assign(g.style, { left: px(fb.x + (c.x - c.rx) * fb.w), top: px(fb.y + (c.y - c.ry) * fb.h), width: px(2 * c.rx * fb.w), height: px(2 * c.ry * fb.h) });
    });
    const cx = dx + dw / 2, cy = dy + dh / 2;
    facade.style.perspectiveOrigin = `${px(cx)} ${px(cy)}`;
    // Al final del acercamiento la puerta ocupa todo el alto de la pantalla.
    L = { W, H, cx, cy, sEnd: (H / dh) * 1.15 };
    onLayout?.({ W, H, mode, railY: ib.y + cfg.rail * ib.h, railHalf: (cfg.railThick * ib.h) / 2 });
    update(p);
  }

  function update(np) {
    p = np;
    if (!L) return;
    const open = smooth(span(p, PHASES.open));
    const dr = smooth(span(p, PHASES.door));
    const z = span(p, PHASES.zoom);
    const e = easeInOut(z);

    // Frente: se acerca a la puerta y la lleva al centro de la pantalla.
    const sF = Math.pow(L.sEnd, e);
    const tx = (L.W / 2 - L.cx) * e, ty = (L.H / 2 - L.cy) * e;
    facade.style.transform = `translate(${tx}px,${ty}px) translate(${L.cx}px,${L.cy}px) scale(${sF}) translate(${-L.cx}px,${-L.cy}px)`;
    const fo = 1 - smooth((z - 0.68) / 0.32);
    facade.style.opacity = fo;
    facade.style.visibility = fo <= 0 ? 'hidden' : '';
    night.style.opacity = ((1 - open) * 0.55).toFixed(3);
    glow.style.opacity = open.toFixed(3);
    door.style.transform = `rotateY(${(dr * 86).toFixed(2)}deg)`;
    door.style.setProperty('--shade', (dr * 0.6).toFixed(3));

    // Adentro: está más lejos que el frente, así que crece más despacio (parallax) hasta quedar a tamaño real.
    const sI = Math.pow(0.42, 1 - e), k = 1 - e;
    interior.style.transform = e >= 1 ? 'none'
      : `translate(${tx * k}px,${ty * k}px) translate(${L.cx}px,${L.cy}px) scale(${sI}) translate(${-L.cx}px,${-L.cy}px)`;

    walk.classList.toggle('open', open > 0.5);
    walk.classList.toggle('past-copy', p > PHASES.door[1]);
    walk.classList.toggle('inside', z >= 0.85);
    const ho = (1 - smooth(span(p, [PHASES.door[0], PHASES.door[0] + 0.07]))).toFixed(3);
    heroCopy.style.opacity = ho;
    shade.style.opacity = ho;   // el sombreado de abajo solo hace falta para leer el título
    clockTxt.textContent = open > 0.5 ? '10:00, abierto' : '9:58, cerrado';

    const ui = smooth(span(p, PHASES.ui)) * (1 - smooth(span(p, [PHASES.fall[0], PHASES.fall[0] + 0.04])));
    walk.style.setProperty('--u', ui.toFixed(3));
    onProgress?.({ p, live: p > PHASES.live[0] && p < PHASES.live[1], arrived: z >= 1, fall: span(p, PHASES.fall) });
  }

  return { layout, update, get mode() { return mode; } };
}
