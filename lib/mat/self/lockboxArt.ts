/**
 * The drawn surfaces of the Self lockbox (./lockboxLayer.ts).
 *
 * Every surface is drawn in the house order: the base material first (Self-mint powder coat, felt, graphite, satin steel),
 * then the print (Self's mark from public/images/self-mark.svg, big, pressed up out of the lid and coated in Self's
 * near-black; the word "Self" from public/images/self-logo.svg printed under it in the same ink), then light, shade and
 * light wear over both, so the print sits in the paint. The lighting itself (window light, sheen, the lock's own light) is
 * the layer's shader.
 *
 * Sizes are in centimetres here; `px` is canvas pixels per centimetre.
 */

const make = (w: number, h: number, readback = false) => {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return { c, g: readback ? c.getContext('2d', { willReadFrequently: true })! : c.getContext('2d')! };
};
/** a fixed sequence, so the wear lands in the same places on every load */
const seeded = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

export const loadPicture = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image(); image.decoding = 'async';
  image.onload = () => resolve(image); image.onerror = () => reject(new Error(`picture not loaded: ${src}`));
  image.src = src;
});

/** Self's mint as a satin powder coat (Self's screen green is #00FFB6; on painted metal in window light it is this). */
export const PAINT = '#16c08f';
/** Self's near-black (the mark is #000 in Self's file), as a satin paint and ink: the pressed mark and the word */
export const INK = '#191f1e';
/** the black hardware: the hinge */
export const BLACK = '#1b2120';
export const GRAPHITE = '#1d2926';
export const STEEL = '#8d928f';
export const FELT = '#20332c';
/** the padlock on the lock: Self's green as a satin enamel by day (it lights #00FFB6 in the dark) */
export const LOCK_MINT = '#1be0a6';

/** Self's mark as a mask (white where its two brackets are), `size` px square. The green dot is left out: the lock sits there. */
function markMask(mark: HTMLImageElement, size: number): HTMLCanvasElement {
  const { c, g } = make(size, size, true);
  g.drawImage(mark, 0, 0, size, size);
  const im = g.getImageData(0, 0, size, size); const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    // the brackets are black ink, the dot is green: keep the dark, opaque pixels
    const dark = d[i + 3] > 10 && d[i + 1] < 120 ? d[i + 3] : 0;
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = dark;
  }
  g.putImageData(im, 0, 0);
  return c;
}

/**
 * Self's wordmark ("Self", the lettering of public/images/self-logo.svg; its mark is left out), tightly cropped and inked
 * in `ink`, `heightPx` tall from the top of its tallest letter to the foot of its lowest.
 */
export function selfWord(logo: HTMLImageElement, heightPx: number, ink: string): HTMLCanvasElement {
  const lw = logo.naturalWidth || 192; const lh = logo.naturalHeight || 72; const k = 4;
  const { c: big, g: bg } = make(lw * k, lh * k, true);
  bg.drawImage(logo, 0, 0, lw * k, lh * k);
  const d = bg.getImageData(0, 0, lw * k, lh * k).data;
  // the lettering starts right of the mark (which ends at 72 of the file's 192 units)
  let x0 = Infinity, x1 = -1, y0 = Infinity, y1 = -1;
  for (let y = 0; y < lh * k; y++) for (let x = Math.round(lw * k * 0.42); x < lw * k; x++) {
    if (d[(y * lw * k + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const sw = x1 - x0 + 1; const sh = y1 - y0 + 1; const w = Math.ceil((heightPx * sw) / sh);
  const { c, g } = make(w, heightPx);
  g.drawImage(big, x0, y0, sw, sh, 0, 0, w, heightPx);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = ink; g.fillRect(0, 0, w, heightPx);
  return c;
}

/**
 * The lid's top: `side` cm square (the lid's outer size). Self's mark `markCm` across, its middle `markCy` cm behind the
 * lid's middle, round the lock (whose steel ring is `lockCm` in radius, at the mark's middle); the word "Self" under it,
 * `wordCm` tall, its middle at `wordCy` (negative: toward the front).
 * Returns the colour (paint, the near-black ink of the mark and the word, light wear, the shade round the lock's ring) and
 * the height map of the pressed mark.
 *
 * The lid's two pictures, each drawn when asked for (the layer draws one a frame: together they held a frame of the
 * room's light coming up for too long).
 */
export function lidTopSteps(o: { px: number; side: number; markCm: number; markCy: number; lockCm: number; wordCm: number; wordCy: number; mark: HTMLImageElement; logo: HTMLImageElement }): { height(): HTMLCanvasElement; color(): HTMLCanvasElement } {
  const S = Math.round(o.side * o.px); const P = o.px;
  const rand = seeded(11);
  const ms = Math.round(o.markCm * P); const mx = (S - ms) / 2; const my = S / 2 - o.markCy * P - ms / 2;
  const lx = S / 2; const ly = S / 2 - o.markCy * P; // the lock's middle, on the canvas
  const mask = markMask(o.mark, ms);

  const drawHeight = () => {
  // ---- the height map: the brackets pressed up out of the sheet, with soft shoulders (about 2 mm)
  const { c: height, g: hg } = make(S, S);
  hg.fillStyle = '#000'; hg.fillRect(0, 0, S, S);
  hg.filter = `blur(${(0.11 * P).toFixed(1)}px)`;
  hg.drawImage(mask, mx, my, ms, ms);
  hg.filter = 'none';

    return height;
  };
  const drawColour = () => {
  // ---- the colour
  const { c, g } = make(S, S);
  // 1. the base material: the paint, very faintly mottled where the coat ran thicker or thinner
  g.fillStyle = PAINT; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) {
    const x = rand() * S; const y = rand() * S; const r = (0.6 + rand() * 2.4) * P;
    const k = rand() < 0.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, k ? 'rgba(255,255,255,0.012)' : 'rgba(0,40,30,0.015)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 2. the print. The mark is pressed up out of the sheet and its raised faces are coated in Self's near-black, as the
  // mark is in Self's own file (a satin black: the window light still runs over it). Where the steel was stretched over
  // the shoulders the coat is a hair thinner (a faint lighter line along every edge of the brackets).
  {
    const { c: tone, g: tg } = make(ms, ms);
    tg.filter = `blur(${(0.03 * P).toFixed(1)}px)`; tg.drawImage(mask, 0, 0); tg.filter = 'none';
    tg.globalCompositeOperation = 'source-in'; tg.fillStyle = INK; tg.fillRect(0, 0, ms, ms);
    g.drawImage(tone, mx, my);
  }
  {
    const { c: edge, g: eg } = make(ms, ms);
    eg.filter = `blur(${(0.05 * P).toFixed(1)}px)`; eg.drawImage(mask, 0, 0); eg.filter = 'none';
    eg.globalCompositeOperation = 'destination-out'; eg.filter = `blur(${(0.02 * P).toFixed(1)}px)`;
    eg.drawImage(mask, 0, 0); eg.filter = 'none';
    g.globalAlpha = 0.1; g.drawImage(edge, mx, my); g.globalAlpha = 1;
  }
  // the word "Self", screen-printed in the same ink under the mark (flat on the sheet, not pressed)
  {
    const wh = Math.round(o.wordCm * P); const word = selfWord(o.logo, wh, INK);
    const wg = word.getContext('2d')!; wg.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 220; i++) { wg.fillStyle = `rgba(0,0,0,${0.25 + rand() * 0.5})`; wg.fillRect(rand() * word.width, rand() * wh, 0.6 + rand() * 1.6, 0.6 + rand()); }
    g.globalAlpha = 0.96; g.drawImage(word, S / 2 - word.width / 2, S / 2 - o.wordCy * P - wh / 2); g.globalAlpha = 1;
  }
  // 3. light and shade over both: the lid's own dirt in the corners of the press, then the lock's ring sitting in the
  // paint (a soft dark ring where it meets the lid), then light wear
  {
    const { c: ao, g: ag } = make(ms, ms);
    ag.filter = `blur(${(0.16 * P).toFixed(1)}px)`; ag.drawImage(mask, 0, 0); ag.filter = 'none';
    ag.globalCompositeOperation = 'source-in'; ag.fillStyle = 'rgba(6,40,28,1)'; ag.fillRect(0, 0, ms, ms);
    ag.globalCompositeOperation = 'destination-out'; ag.drawImage(mask, 0, 0);
    g.globalAlpha = 0.16; g.drawImage(ao, mx, my); g.globalAlpha = 1;
  }
  {
    const r0 = o.lockCm * P;
    const gr = g.createRadialGradient(lx, ly, r0 * 0.96, lx, ly, r0 + 0.55 * P);
    gr.addColorStop(0, 'rgba(4,30,22,0.42)'); gr.addColorStop(0.25, 'rgba(4,30,22,0.16)'); gr.addColorStop(1, 'rgba(4,30,22,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, r0 + 0.6 * P, 0, Math.PI * 2); g.fill();
  }
  // wear: a hand opens it from the front, so the front edge is a little polished; a few fine scuffs
  {
    // (an ellipse round the middle of the front edge, fading out every way: no edge of its own)
    const r = S * 0.32;
    g.save(); g.translate(S / 2, S); g.scale(1, (4.5 * P) / r);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = rand() * S; const y = rand() * S; const len = (0.15 + rand() * 1.1) * P; const a = rand() * Math.PI;
    g.strokeStyle = rand() < 0.65 ? `rgba(255,255,255,${0.03 + rand() * 0.05})` : `rgba(0,30,20,${0.03 + rand() * 0.04})`;
    g.lineWidth = 0.4 + rand() * 0.9;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rand() - 0.5) * 6, y + Math.sin(a) * len * 0.5 + (rand() - 0.5) * 6, x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }
    return c;
  };
  return { height: drawHeight, color: drawColour };
}


/** Dark felt, tileable (`size` px square): a deep green-black with fine fibres lying every way. */
export function drawFelt(size: number): HTMLCanvasElement {
  const rand = seeded(5);
  const { c, g } = make(size, size);
  g.fillStyle = FELT; g.fillRect(0, 0, size, size);
  g.lineCap = 'round';
  const count = Math.min(size * 3, 900);
  for (let i = 0; i < count; i++) {
    const x = rand() * size; const y = rand() * size; const len = 3 + rand() * 8; const a = rand() * Math.PI * 2;
    const light = rand() < 0.55;
    g.strokeStyle = light ? `rgba(130,170,155,${0.08 + rand() * 0.12})` : `rgba(0,0,0,${0.11 + rand() * 0.12})`;
    g.lineWidth = 0.6 + rand() * 0.7;
    const mx = Math.cos(a + 0.6) * len * 0.5; const my = Math.sin(a + 0.6) * len * 0.5;
    const ex = Math.cos(a) * len; const ey = Math.sin(a) * len;
    const strokeAt = (ox: number, oy: number) => {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + mx, y + oy + my, x + ox + ex, y + oy + ey); g.stroke();
    };
    strokeAt(0, 0);
    if (x < len) strokeAt(size, 0); else if (x > size - len) strokeAt(-size, 0);
    if (y < len) strokeAt(0, size); else if (y > size - len) strokeAt(0, -size);
  }
  return c;
}

/** The lock's round boss, its face `size` px square for a face `r` cm in radius: satin graphite, turned (fine circles). */
export function drawBossFace(size: number, r: number): HTMLCanvasElement {
  const rand = seeded(31);
  const { c, g } = make(size, size);
  const P = size / (2 * r); const cx = size / 2;
  g.fillStyle = GRAPHITE; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 160; i++) {
    const rr = rand() * r * P; g.strokeStyle = rand() < 0.5 ? `rgba(255,255,255,${0.014 + rand() * 0.022})` : `rgba(0,0,0,${0.035 + rand() * 0.035})`;
    g.lineWidth = 0.7 + rand() * 0.9; g.beginPath(); g.arc(cx, cx, rr, 0, Math.PI * 2); g.stroke();
  }
  for (let i = 0; i < 20; i++) {
    const a = rand() * Math.PI * 2; const rr = (0.3 + rand() * 0.65) * r * P; const len = (0.1 + rand() * 0.4) * P;
    g.strokeStyle = `rgba(255,255,255,${0.03 + rand() * 0.04})`; g.lineWidth = 0.7;
    g.beginPath(); g.arc(cx, cx, rr, a, a + len / rr); g.stroke();
  }
  return c;
}

/** The steel ring round the lock's boss (satin stainless, turned), `size` px for `r` cm. */
export function drawBezel(size: number, r: number): HTMLCanvasElement {
  const rand = seeded(43);
  const { c, g } = make(size, size);
  const P = size / (2 * r); const cx = size / 2;
  g.fillStyle = STEEL; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 180; i++) {
    const rr = rand() * r * P; g.strokeStyle = rand() < 0.5 ? `rgba(255,255,255,${0.035 + rand() * 0.055})` : `rgba(40,44,42,${0.035 + rand() * 0.055})`;
    g.lineWidth = 0.7 + rand() * 0.9; g.beginPath(); g.arc(cx, cx, rr, 0, Math.PI * 2); g.stroke();
  }
  return c;
}
