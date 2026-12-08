/**
 * The drawn surfaces of the floppy disks (./floppyLayer.ts): one molded face shared by every disk, each disk's own
 * printed label, and the GitHub band round the stack. Drawn the house way (portfolio-house.md, "Objects"): the material first, then the print, then light and
 * shade over both.
 *
 * Sizes are a real 3.5" disk's, in centimetres: a 9.0 by 9.4 cm shell, 3.3 mm thick, the shutter's track across its top,
 * the label's well below it, the write-protect window and the high-density hole in its two bottom corners. The shutter
 * slides: closed, its window lies over plastic; slid to the left, over the head window cut through the shell.
 */
import type { FloppyRepo } from './repos';

export const DISK = {
  /** the shell: width, height, thickness, corner radius, the cut corner (top right) */
  W: 9.0, H: 9.4, T: 0.33, r: 0.22, cut: 0.62,
  /**
   * the shutter, closed: its left edge, width, how far down the face it reaches; its window (from the shutter's left, from
   * the top); how far it slides to the left to open (its window then lies over the shell's own head window, `head`)
   */
  shutter: { x0: -2.5, w: 4.8, drop: 3.6, slot: { x: 3.0, w: 1.05, y: 0.75, h: 2.4 }, travel: 1.05 },
  /** the head window cut through the shell on its centre line, under the closed shutter's plate: left, right, from the top, height */
  head: { x0: -0.5, x1: 0.44, y: 0.8, h: 2.3 },
  /** the shutter's track, pressed into the face (it is wider than the shutter: the shutter slides in it) */
  track: { x0: -3.66, x1: 2.42, drop: 3.82 },
  /** the label's well: left, right, bottom, top (from the shell's middle) */
  well: { x0: -3.6, x1: 3.6, y0: -4.32, y1: 0.62 },
  /** the label itself, a little smaller than its well */
  label: { w: 7.0, h: 4.76, r: 0.2 },
  /** the two square holes at the bottom corners */
  holes: { inX: 0.32, inY: 0.32, w: 0.42, h: 0.46 },
} as const;

/** the label's picture size, in pixels (7.0 by 4.76 cm at about 126 px a centimetre) */
export const LABEL_PX = { w: 880, h: 598 } as const;
export const PAPER = '#fbf6ea';
const INK = '#18204f';
const GEIST = '"FB Geist", "Geist", system-ui, sans-serif';
const BRICOLAGE = '"FB Bricolage", "Bricolage Grotesque", system-ui, sans-serif';

const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

export const loadPicture = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image(); image.decoding = 'async';
  image.onload = () => { if (image.decode) image.decode().then(() => resolve(image), () => resolve(image)); else resolve(image); };
  image.onerror = () => reject(new Error(`could not load ${src}`)); image.src = src;
});

/* ---------- the molded face, shared by every disk ---------- */

/** pixels a centimetre of the face map */
const FACE_PX = 80;

/** The shell's outline (cm, its middle at 0): a rounded rectangle with its top right corner cut off at 45°. */
export function outline(): Array<[number, number]> {
  const { W, H, r, cut } = DISK; const hx = W / 2; const hy = H / 2;
  const pts: Array<[number, number]> = [];
  const corner = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  // counter-clockwise from the bottom right
  corner(hx - r, -hy + r, -Math.PI / 2);
  pts.push([hx, hy - cut]); pts.push([hx - cut, hy]);
  corner(-hx + r, hy - r, Math.PI / 2);
  corner(-hx + r, -hy + r, Math.PI);
  return pts;
}

/**
 * The face map, one picture for all ten disks (they differ only in colour, which the shader puts on):
 * red is height (the track and the well pressed in, the arrow and the grip ribs standing up), green is how much light
 * reaches it (dark in the corners of every recess, on the side the window's light comes from, and round the shutter where
 * it meets the plastic), blue marks what is a hole (the two corner windows, and the head window onto the disk itself).
 */
export function drawFaceMap(): HTMLCanvasElement {
  const { W, H } = DISK; const wpx = Math.round(W * FACE_PX); const hpx = Math.round(H * FACE_PX);
  const X = (x: number) => (x + W / 2) * FACE_PX; const Y = (y: number) => (H / 2 - y) * FACE_PX;
  const layer = () => { const c = document.createElement('canvas'); c.width = wpx; c.height = hpx; return c; };
  const rect = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, r = 0.08) => {
    g.beginPath(); g.roundRect(X(x0), Y(y1), (x1 - x0) * FACE_PX, (y1 - y0) * FACE_PX, r * FACE_PX);
  };
  const { track, well, head, holes } = DISK;
  const top = H / 2;
  const hole = (side: -1 | 1): [number, number, number, number] => {
    const x = side * (W / 2 - holes.inX - holes.w / 2); const y = -H / 2 + holes.inY + holes.h / 2;
    return [x - holes.w / 2, y - holes.h / 2, x + holes.w / 2, y + holes.h / 2];
  };
  // (the head window: where the disk itself shows once the shutter has slid over it)
  const slot = { x0: head.x0, x1: head.x1, y1: top - head.y, y0: top - head.y - head.h };
  // the arrow, molded at the top left: it points the way the disk goes into a drive
  const arrow = (g: CanvasRenderingContext2D) => {
    const cx = -4.08, cy = 3.45, s = 0.21;
    g.beginPath(); g.moveTo(X(cx), Y(cy + s)); g.lineTo(X(cx + s * 0.95), Y(cy - s * 0.75)); g.lineTo(X(cx - s * 0.95), Y(cy - s * 0.75)); g.closePath();
  };
  const ribs = (g: CanvasRenderingContext2D, fill: string) => {
    g.fillStyle = fill;
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const y = -2.55 + i * 0.34; const x = side * 4.05;
      g.beginPath(); g.roundRect(X(x - 0.16), Y(y + 0.06), 0.32 * FACE_PX, 0.12 * FACE_PX, 0.05 * FACE_PX); g.fill();
    }
  };

  // height (0.55 is the face)
  const hc = layer(); const h = hc.getContext('2d')!;
  h.fillStyle = 'rgb(140,140,140)'; h.fillRect(0, 0, wpx, hpx);
  h.filter = 'blur(1.4px)';
  h.fillStyle = 'rgb(104,104,104)'; rect(h, track.x0, top - track.drop, track.x1, top + 1, 0.12); h.fill();
  h.fillStyle = 'rgb(112,112,112)'; rect(h, well.x0, well.y0, well.x1, well.y1, 0.24); h.fill();
  h.fillStyle = 'rgb(60,60,60)'; for (const s of [-1, 1] as const) { const [a, b, c, d] = hole(s); rect(h, a, b, c, d, 0.04); h.fill(); }
  h.fillStyle = 'rgb(176,176,176)'; arrow(h); h.fill();
  ribs(h, 'rgb(170,170,170)');
  // the edge of the face rolls off a little
  h.filter = 'none';

  // light (white: open to the sky)
  const ac = layer(); const a = ac.getContext('2d')!;
  a.fillStyle = '#fff'; a.fillRect(0, 0, wpx, hpx);
  const inner = (x0: number, y0: number, x1: number, y1: number, r: number, dark: number, w: number) => {
    // a recess is dark along its walls, darker under the top and right walls (the light comes from the upper right)
    a.save(); rect(a, x0, y0, x1, y1, r); a.clip();
    a.filter = `blur(${w * 0.9}px)`;
    a.strokeStyle = `rgba(0,0,0,${dark})`; a.lineWidth = w; rect(a, x0, y0, x1, y1, r); a.stroke();
    a.strokeStyle = `rgba(0,0,0,${dark * 0.9})`; a.lineWidth = w * 1.6;
    a.beginPath(); a.moveTo(X(x0), Y(y1)); a.lineTo(X(x1), Y(y1)); a.lineTo(X(x1), Y(y0)); a.stroke();
    a.restore(); a.filter = 'none';
  };
  inner(track.x0, top - track.drop, track.x1, top + 1, 0.12, 0.42, 7);
  inner(well.x0, well.y0, well.x1, well.y1, 0.24, 0.36, 6);
  inner(slot.x0, slot.y0, slot.x1, slot.y1, 0.05, 0.6, 5);
  // (the shutter's own contact shade is the shader's: it slides)
  // the holes are dark inside; the arrow and the ribs shade their lower left
  a.fillStyle = '#000'; for (const s of [-1, 1] as const) { const [p, q, r2, t] = hole(s); rect(a, p, q, r2, t, 0.04); a.fill(); }
  a.save(); a.filter = 'blur(1.5px)'; a.translate(-1.5, 1.8); a.fillStyle = 'rgba(0,0,0,0.25)'; arrow(a); a.fill(); ribs(a, 'rgba(0,0,0,0.18)'); a.restore();

  // holes: the corner windows, and the disk seen through the shutter's window
  const bc = layer(); const b = bc.getContext('2d')!;
  b.fillStyle = '#000'; b.fillRect(0, 0, wpx, hpx);
  b.fillStyle = '#fff'; for (const s of [-1, 1] as const) { const [p, q, r2, t] = hole(s); rect(b, p, q, r2, t, 0.04); b.fill(); }
  b.fillStyle = 'rgb(128,128,128)'; rect(b, slot.x0, slot.y0, slot.x1, slot.y1, 0.05); b.fill();

  // into one picture
  const out = layer(); const o = out.getContext('2d')!;
  const hd = h.getImageData(0, 0, wpx, hpx).data; const ad = a.getImageData(0, 0, wpx, hpx).data; const bd = b.getImageData(0, 0, wpx, hpx).data;
  const img = o.createImageData(wpx, hpx); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = hd[i]; d[i + 1] = ad[i]; d[i + 2] = bd[i]; d[i + 3] = 255; }
  o.putImageData(img, 0, 0);
  return out;
}

/* ---------- what is inside, seen through the frost ---------- */

/** pixels a centimetre of the inside map */
const INSIDE_PX = 72;
/** the platter's middle (cm, from the shell's middle) and its radius; the hub's radius */
export const PLATTER = { x: 0, y: -0.25, r: 4.3, hub: 1.22 } as const;

/**
 * What lies inside the shell, as the frost lets it through (one picture for every disk, sampled by the shell's shader a
 * little behind the face, so it shifts against it as the eye moves): red is the magnetic disk (the cookie), green the
 * steel hub (its square spindle hole and its drive-pin slot cut out of it), blue the molded plastic inside the shell: the
 * liner's thin ring round the disk, the inner wall following the outline, the corner bosses and the short diagonal ribs
 * that stiffen the corners. Each is softened a little, the way fine frost softens what is a millimetre or two behind it.
 */
export function drawInsideMap(): HTMLCanvasElement {
  const { W, H } = DISK; const wpx = Math.round(W * INSIDE_PX); const hpx = Math.round(H * INSIDE_PX);
  const X = (x: number) => (x + W / 2) * INSIDE_PX; const Y = (y: number) => (H / 2 - y) * INSIDE_PX; const S = (v: number) => v * INSIDE_PX;
  const layer = () => { const c = document.createElement('canvas'); c.width = wpx; c.height = hpx; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, wpx, hpx); return { c, g }; };
  const { x: px, y: py, r: pr, hub } = PLATTER;
  // the cookie
  const cookie = layer();
  cookie.g.filter = 'blur(3px)'; cookie.g.fillStyle = '#fff';
  cookie.g.beginPath(); cookie.g.arc(X(px), Y(py), S(pr), 0, Math.PI * 2); cookie.g.fill();
  // the hub, its two holes dark (the cookie shows through them)
  const steel = layer();
  steel.g.filter = 'blur(1.6px)'; steel.g.fillStyle = '#fff';
  steel.g.beginPath(); steel.g.arc(X(px), Y(py), S(hub), 0, Math.PI * 2); steel.g.fill();
  steel.g.fillStyle = '#000';
  steel.g.fillRect(X(px - 0.2), Y(py + 0.2), S(0.4), S(0.4));
  steel.g.beginPath(); steel.g.roundRect(X(px + 0.42), Y(py + 0.62), S(0.3), S(0.5), S(0.05)); steel.g.fill();
  // a fine pressed ring on the hub, its lip
  steel.g.strokeStyle = 'rgba(0,0,0,0.35)'; steel.g.lineWidth = S(0.04);
  steel.g.beginPath(); steel.g.arc(X(px), Y(py), S(hub - 0.16), 0, Math.PI * 2); steel.g.stroke();
  // the molded plastic inside
  const mold = layer();
  const g = mold.g; g.filter = 'blur(1.4px)'; g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
  g.lineWidth = S(0.07); g.beginPath(); g.arc(X(px), Y(py), S(pr + 0.16), 0, Math.PI * 2); g.stroke();
  // the inner wall, 0.28 cm in from the outline
  const inset = 0.28; const hx = W / 2 - inset; const hy = H / 2 - inset; const cut = DISK.cut + 0.08;
  g.globalAlpha = 0.7; g.lineWidth = S(0.05);
  g.beginPath(); g.moveTo(X(-hx), Y(-hy)); g.lineTo(X(hx), Y(-hy)); g.lineTo(X(hx), Y(hy - cut)); g.lineTo(X(hx - cut), Y(hy)); g.lineTo(X(-hx), Y(hy)); g.closePath(); g.stroke();
  // bosses (a ring with a pin) and the ribs running in from the corners toward the disk
  g.globalAlpha = 0.85;
  for (const [bx, by] of [[-3.92, 4.08], [-3.92, -3.42], [3.92, -3.42]] as const) {
    g.lineWidth = S(0.06); g.beginPath(); g.arc(X(bx), Y(by), S(0.2), 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(X(bx), Y(by), S(0.07), 0, Math.PI * 2); g.fill();
  }
  g.lineWidth = S(0.05); g.globalAlpha = 0.6;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1]] as const) {
    for (const k of [0, 0.32]) {
      const x0 = sx * (hx - 0.05 - k), y0 = sy * (hy - 0.05) ;
      g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(x0 - sx * 0.9), Y(y0 - sy * 0.9)); g.stroke();
    }
  }
  // into one picture
  const out = document.createElement('canvas'); out.width = wpx; out.height = hpx;
  const o = out.getContext('2d')!;
  const r = cookie.g.getImageData(0, 0, wpx, hpx).data; const gg = steel.g.getImageData(0, 0, wpx, hpx).data; const b = mold.g.getImageData(0, 0, wpx, hpx).data;
  const img = o.createImageData(wpx, hpx); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = r[i]; d[i + 1] = gg[i]; d[i + 2] = b[i]; d[i + 3] = 255; }
  o.putImageData(img, 0, 0);
  return out;
}

/**
 * More of what lies inside, on a second picture (three more things, one a channel): red is steel wire, the shutter's
 * return spring coiled in the top left corner with its long arm lying along the top edge to the shutter; green is the
 * write-protect tab, a black slider closing the left-hand corner window; blue is the cloth liner that the disk turns
 * against, a fine white fleece a little wider than the disk, cut away round the head window.
 */
export function drawInsideMore(): HTMLCanvasElement {
  const { W, H, holes, head } = DISK; const wpx = Math.round(W * INSIDE_PX); const hpx = Math.round(H * INSIDE_PX);
  const X = (x: number) => (x + W / 2) * INSIDE_PX; const Y = (y: number) => (H / 2 - y) * INSIDE_PX; const S = (v: number) => v * INSIDE_PX;
  const layer = () => { const c = document.createElement('canvas'); c.width = wpx; c.height = hpx; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, wpx, hpx); return { c, g }; };
  const rnd = seeded(9091);
  // the spring
  const wire = layer();
  { const g = wire.g; g.filter = 'blur(0.7px)'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = S(0.05);
    const cx = -3.92, cy = 4.12;
    for (const r of [0.2, 0.15]) { g.beginPath(); g.arc(X(cx), Y(cy), S(r), 0, Math.PI * 2); g.stroke(); }
    // its long arm to the shutter, its short arm braced against the wall below
    g.beginPath(); g.moveTo(X(cx + 0.16), Y(cy + 0.13)); g.lineTo(X(-2.62), Y(4.34)); g.lineTo(X(-2.62), Y(4.16)); g.stroke();
    g.beginPath(); g.moveTo(X(cx - 0.17), Y(cy - 0.1)); g.lineTo(X(cx - 0.26), Y(cy - 0.92)); g.stroke(); }
  // the tab
  const tab = layer();
  { const g = tab.g; g.filter = 'blur(0.8px)'; g.fillStyle = '#fff';
    const x = -(W / 2 - holes.inX - holes.w / 2); const y = -H / 2 + holes.inY + holes.h / 2;
    g.beginPath(); g.roundRect(X(x - 0.3), Y(y + 0.44), S(0.6), S(0.74), S(0.06)); g.fill(); }
  // the liner
  const fleece = layer();
  { const g = fleece.g; const { x: px, y: py, r: pr } = PLATTER;
    g.save(); g.beginPath(); g.arc(X(px), Y(py), S(pr + 0.06), 0, Math.PI * 2); g.clip();
    g.fillStyle = 'rgb(96,96,96)'; g.fillRect(0, 0, wpx, hpx);
    g.lineCap = 'round';
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * wpx, y = rnd() * hpx, l = 5 + rnd() * 16, a = rnd() * Math.PI;
      g.strokeStyle = `rgba(${rnd() < 0.6 ? '255,255,255' : '0,0,0'},${0.1 + rnd() * 0.2})`; g.lineWidth = 0.7 + rnd() * 0.9;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 7, y + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * 7, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.restore();
    // cut away round the head window, and soft at its rim
    g.fillStyle = '#000'; g.beginPath(); g.roundRect(X(head.x0 - 0.16), Y(H / 2 - head.y + 0.4), S(head.x1 - head.x0 + 0.32), S(head.h + 0.56), S(0.12)); g.fill(); }
  const out = document.createElement('canvas'); out.width = wpx; out.height = hpx;
  const o = out.getContext('2d')!;
  const r = wire.g.getImageData(0, 0, wpx, hpx).data; const gg = tab.g.getImageData(0, 0, wpx, hpx).data; const b = fleece.g.getImageData(0, 0, wpx, hpx).data;
  const img = o.createImageData(wpx, hpx); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = r[i]; d[i + 1] = gg[i]; d[i + 2] = b[i]; d[i + 3] = 255; }
  o.putImageData(img, 0, 0);
  return out;
}

/* ---------- the labels ---------- */

/** Lines of words that fit a width (a long name breaks at its hyphens). */
function wrap(g: CanvasRenderingContext2D, text: string, width: number, max: number, hyphens = false): string[] {
  const words = hyphens ? text.split(/(?<=-)/) : text.split(' ');
  const lines: string[] = []; let line = '';
  for (const word of words) {
    const next = line ? (hyphens ? line + word : `${line} ${word}`) : word;
    if (g.measureText(next).width <= width || !line) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length > max) {
    const kept = lines.slice(0, max);
    let last = kept[max - 1];
    while (g.measureText(`${last}…`).width > width && last.length > 1) last = last.slice(0, -1);
    kept[max - 1] = `${last.trimEnd()}…`;
    return kept;
  }
  return lines;
}

/* ---------- the band round the stack ---------- */

/**
 * The paper band that holds the stack together (a real archival belly band: heavy cream card, its two long edges ruled,
 * folded round the stack's left and right sides and under it). Sizes in centimetres: how far each wall stands from the
 * stack's middle inside, its width across the disks, the card's thickness, the bend of its four corners, and where it
 * crosses the disks (below the shutter, over the label, so the steel still says "floppy").
 */
export const BAND = { inX: 4.94, w: 3.8, t: 0.07, r: 0.34, y: -1.95 } as const;
/** the print on the band's top, in pixels (its full width by its width, at about 102 px a centimetre) */
export const BAND_PX = { w: 1024, h: Math.round((1024 * BAND.w) / ((BAND.inX + BAND.t) * 2)) } as const;

/** the band's card: matte obsidian charcoal, its print a satin white */
export const BAND_CARD = '#141821';
const SATIN = '#eceef2';

/**
 * The band's top, as printed: matte charcoal card with the faintest fibre, a satin-white hairline along both long edges,
 * the GitHub mark and "GitHub" in the middle, and how many repositories it holds under the word. The light, the card's
 * satin sheen and the shade are the shader's (it reads the white ink as a little shinier than the card).
 */
export function drawBand(count: number, mark: string): HTMLCanvasElement {
  const { w: Wp, h: Hp } = BAND_PX;
  const c = document.createElement('canvas'); c.width = Wp; c.height = Hp;
  const g = c.getContext('2d')!;
  const rnd = seeded(4242);
  g.fillStyle = BAND_CARD; g.fillRect(0, 0, Wp, Hp);
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.012 + rnd() * 0.025})`;
    g.fillRect(rnd() * Wp, rnd() * Hp, 1 + rnd() * 4, 0.8 + rnd() * 0.7);
  }
  // the two hairlines
  g.fillStyle = 'rgba(236,238,242,0.42)';
  g.fillRect(0, 22, Wp, 2.5); g.fillRect(0, Hp - 24.5, Wp, 2.5);
  // the mark and the word, one group in the middle
  const markH = Hp * 0.42;
  g.font = `800 ${Math.round(Hp * 0.3)}px ${BRICOLAGE}`;
  const word = 'GitHub';
  const ww = g.measureText(word).width;
  const gap = Hp * 0.1;
  const x0 = (Wp - (markH + gap + ww)) / 2;
  const cy = Hp * 0.46;
  g.save(); g.translate(x0, cy - markH / 2); g.scale(markH / 24, markH / 24); g.fillStyle = SATIN; g.fill(new Path2D(mark)); g.restore();
  g.fillStyle = SATIN; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillText(word, x0 + markH + gap, cy + Hp * 0.065);
  g.font = `600 ${Math.round(Hp * 0.1)}px ${GEIST}`; g.fillStyle = 'rgba(236,238,242,0.62)';
  g.fillText(`${count} repositories`, x0 + markH + gap + 3, cy + Hp * 0.2);
  // a soft press along the folds, where the card bends down the sides
  for (const [x, y] of [[0, 30], [Wp, Wp - 30]] as const) {
    const gr = g.createLinearGradient(x, 0, y, 0); gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, Wp, Hp);
  }
  return c;
}

/**
 * One disk's label, printed like a record's cover: the project's picture across its whole top, edge to edge, sharp and
 * a little warm, darker toward its corners so the middle of it comes forward; the GitHub mark on a paper roundel in
 * its corner; a band of the disk's own colour under it; then on the cotton paper the name, big, and the one line that
 * says why it is worth opening. Without a picture: the name bigger still, the line under it. Light and shade over all
 * of it, so the print sits in the paper.
 */
export function drawLabel(repo: FloppyRepo, picture: HTMLImageElement | null, seed: number, mark?: string): HTMLCanvasElement {
  const { w: Wp, h: Hp } = LABEL_PX;
  const c = document.createElement('canvas'); c.width = Wp; c.height = Hp;
  const g = c.getContext('2d')!;
  const rnd = seeded(seed);
  const M = 42;

  // 1. paper: uncoated cotton stock, fine fibre and the odd longer strand
  g.fillStyle = PAPER; g.fillRect(0, 0, Wp, Hp);
  for (let i = 0; i < 4200; i++) {
    g.fillStyle = `rgba(${rnd() < 0.55 ? '120,104,80' : '255,255,250'},${0.018 + rnd() * 0.03})`;
    g.fillRect(rnd() * Wp, rnd() * Hp, 0.8 + rnd() * 2.6, 0.6 + rnd() * 0.5);
  }
  for (let i = 0; i < 70; i++) {
    const x = rnd() * Wp, y = rnd() * Hp, l = 8 + rnd() * 22, a = rnd() * Math.PI;
    g.strokeStyle = `rgba(120,104,80,${0.035 + rnd() * 0.035})`; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }

  // (the name is measured first: a long one keeps its size by breaking at a hyphen onto a second line, and the picture
  // gives up a strip of its height to make the room; it is never shrunk down to the size of the line under it)
  const width = Wp - M * 2;
  const fits = (parts: string[], lines: number) => parts.length <= lines && parts.every((part) => g.measureText(part).width <= width) && parts.join('') === repo.name;
  let lines = picture ? 1 : 2; let size = picture ? 78 : 104; let name: string[] = [];
  const setName = (floor: number) => {
    for (; size >= floor; size -= 2) { g.font = `800 ${size}px ${BRICOLAGE}`; name = wrap(g, repo.name, width, lines, true); if (fits(name, lines)) return true; }
    return false;
  };
  if (!setName(58) && picture) { lines = 2; size = 66; if (!setName(40)) size = 40; }
  else if (!fits(name, lines)) { size = 40; g.font = `800 ${size}px ${BRICOLAGE}`; name = wrap(g, repo.name, width, lines, true); }
  const tall = Boolean(picture) && name.length > 1;

  // 2. the picture, edge to edge across the top
  const ph = picture ? (tall ? 292 : 340) : 0; const band = 12;
  if (picture) {
    const s = Math.max(Wp / picture.width, ph / picture.height);
    const sw = Wp / s; const sh = ph / s;
    const sy = Math.max(0, Math.min(picture.height - sh, (picture.height - sh) * (repo.focusY ?? 0.5)));
    g.save(); g.beginPath(); g.rect(0, 0, Wp, ph); g.clip();
    g.filter = 'saturate(1.14) contrast(1.07)';
    g.drawImage(picture, (picture.width - sw) / 2, sy, sw, sh, 0, 0, Wp, ph);
    g.filter = 'none';
    // printed on paper: the ink takes a breath of the stock's warmth, and the corners fall away
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = 'rgba(251,246,234,0.5)'; g.fillRect(0, 0, Wp, ph);
    const vg = g.createRadialGradient(Wp * 0.5, ph * 0.46, ph * 0.5, Wp * 0.5, ph * 0.5, Wp * 0.66);
    vg.addColorStop(0, 'rgba(255,255,255,1)'); vg.addColorStop(1, 'rgba(198,172,148,1)');
    g.fillStyle = vg; g.fillRect(0, 0, Wp, ph);
    g.globalCompositeOperation = 'source-over';
    // the paper's lip over the picture's foot
    const lip = g.createLinearGradient(0, ph - 16, 0, ph); lip.addColorStop(0, 'rgba(10,12,30,0)'); lip.addColorStop(1, 'rgba(10,12,30,0.3)');
    g.fillStyle = lip; g.fillRect(0, ph - 16, Wp, 16);
    g.restore();
    // the GitHub mark on a paper roundel, in the picture's corner
    if (mark) {
      const r = 37; const cx = M + r - 6; const cy = 28 + r;
      g.fillStyle = 'rgba(10,12,30,0.3)'; g.beginPath(); g.arc(cx - 2, cy + 3, r + 1, 0, Math.PI * 2); g.fill();
      g.fillStyle = PAPER; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      const ms = (r * 2 - 16) / 24;
      g.save(); g.translate(cx - 12 * ms, cy - 12 * ms); g.scale(ms, ms); g.fillStyle = '#0a0b10'; g.fill(new Path2D(mark)); g.restore();
    }
  }
  // the band of the disk's own colour: under the picture, or across the top of a label without one
  g.fillStyle = repo.shell; g.fillRect(0, ph, Wp, band);
  g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, ph, Wp, 2);

  // 3. the name and its line, printed into the paper
  g.save(); g.globalCompositeOperation = 'multiply';
  g.fillStyle = INK; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const top = ph + band; const room = Hp - top;
  // the line: two lines of it, as big as they go
  let ds = picture ? (tall ? 40 : 44) : 48; let line: string[] = [];
  for (; ds >= 30; ds -= 1) { g.font = `600 ${ds}px ${GEIST}`; line = wrap(g, repo.description, width, 9); if (line.length <= 2) break; }
  line = line.slice(0, 2);
  const nameLead = size * 0.96; const lineLead = ds * 1.24;
  const block = size * 0.74 + (name.length - 1) * nameLead + ds * 0.62 + line.length * lineLead;
  // (set in the middle of the paper under the picture, a little high)
  let y = top + Math.max(18, (room - block) * 0.44) + size * 0.74;
  g.font = `800 ${size}px ${BRICOLAGE}`;
  name.forEach((part, i) => g.fillText(part, M - 3, y + i * nameLead));
  y += (name.length - 1) * nameLead + ds * 0.62;
  g.font = `600 ${ds}px ${GEIST}`; g.fillStyle = 'rgba(24,32,79,0.86)';
  line.forEach((part, i) => g.fillText(part, M, y + (i + 1) * lineLead - ds * 0.24));
  g.restore();

  // 4. light and shade over both: brighter toward the window (upper right), the paper never quite flat
  const sheen = g.createLinearGradient(Wp, 0, 0, Hp);
  sheen.addColorStop(0, 'rgba(255,250,238,0.1)'); sheen.addColorStop(0.55, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(60,45,25,0.06)');
  g.fillStyle = sheen; g.fillRect(0, 0, Wp, Hp);
  for (let i = 0; i < 3; i++) {
    const bx = rnd() * Wp, by = rnd() * Hp, br = 160 + rnd() * 260;
    const bump = g.createRadialGradient(bx, by, 0, bx, by, br);
    bump.addColorStop(0, rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(70,50,30,0.03)'); bump.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bump; g.fillRect(0, 0, Wp, Hp);
  }
  return c;
}
