/**
 * The three vinyl cutting mats that say what kind of thing lies on them (Adi, 2026-12-22: "actually nice plasticky, matte cutting
 * mats ... with the headings"; "keep the margins a bit smaller and complete the margins"). One drawing for both homes: the
 * 3D mat (lib/mat/homeLayout.ts) and the phone's page (public/home-flat/cutting-mat.js, written from this file by
 * scripts/phone/make-mats.mjs). Sizes are in page pixels; `scale` is canvas pixels to one of them.
 */
const DISPLAY = "'FB Bricolage', 'FB Geist', system-ui, sans-serif";
const SANS = "'FB Geist', Geist, system-ui, sans-serif";

/** One line printed on a board: where (its middle), what in bold, and what it was. */
export interface MatLine { x: number; y: number; bold: string; rest?: string; more?: string }
/** The three mats' plastics and the ink each is printed in. */
export const VINYL = {
  black: { base: '#22252c', ink: '#f3efe2' },
  plum: { base: '#54306f', ink: '#f6ecd9' },
  green: { base: '#17694f', ink: '#f4e9a6' },
};
/** A cutting mat as they are sold: a printed ruler round all four sides, a grid inside it, the angle lines from its corner, old knife marks. */
export function drawCuttingMat(vinyl: keyof typeof VINYL, w: number, h: number, name = '', lines: MatLine[] = [], scale = 2): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d'); if (!g) return c;
  g.scale(scale, scale);
  const { base, ink } = VINYL[vinyl];
  const M = 16;                                            // the ruler's margin, the same on all four sides
  const nx = Math.round((w - M * 2) / 12); const ny = Math.round((h - M * 2) / 12);
  const ux = (w - M * 2) / nx; const uy = (h - M * 2) / ny; // one small square (whole squares fill the frame exactly)
  const x0 = M; const y0 = M; const x1 = w - M; const y1 = h - M;
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = 'butt';
  const line = (ax: number, ay: number, bx: number, by: number, width: number, alpha: number) => { g.globalAlpha = alpha; g.lineWidth = width; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
  for (let i = 1; i < nx; i += 1) line(x0 + i * ux, y0, x0 + i * ux, y1, i % 5 ? 0.5 : 0.9, i % 5 ? 0.09 : 0.24);
  for (let i = 1; i < ny; i += 1) line(x0, y1 - i * uy, x1, y1 - i * uy, i % 5 ? 0.5 : 0.9, i % 5 ? 0.09 : 0.24);
  // the angle lines, from the lower left corner
  g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
  [45, 60].forEach((deg) => { const r = (deg * Math.PI) / 180; line(x0, y1, x0 + Math.cos(r) * 2000, y1 - Math.sin(r) * 2000, 0.8, 0.26); });
  // knife marks: healed, so only a hair lighter
  let seed = vinyl.length * 97 + 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < Math.round((w * h) / 9000); i += 1) {
    const x = rnd() * w; const y = rnd() * h; const long = 20 + rnd() * 90; const a = rnd() < 0.6 ? (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.06 : rnd() * Math.PI;
    g.strokeStyle = rnd() < 0.5 ? '#fff' : '#000'; line(x, y, x + Math.cos(a) * long, y + Math.sin(a) * long, 0.45, 0.10 + rnd() * 0.08);
  }
  g.restore();
  // the ruler: a frame line, a tick a square, longer at five, a number at every five
  g.strokeStyle = ink; g.globalAlpha = 0.8; g.lineWidth = 1.2; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  g.font = `650 8.5px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i <= nx * 2; i += 1) { const x = x0 + (i * ux) / 2; const long = i % 10 === 0 ? 5 : i % 2 === 0 ? 3.5 : 2; line(x, y0, x, y0 - long, 0.8, 0.8); line(x, y1, x, y1 + long, 0.8, 0.8); }
  for (let i = 0; i <= ny * 2; i += 1) { const y = y1 - (i * uy) / 2; const long = i % 10 === 0 ? 5 : i % 2 === 0 ? 3.5 : 2; line(x0, y, x0 - long, y, 0.8, 0.8); line(x1, y, x1 + long, y, 0.8, 0.8); }
  g.globalAlpha = 0.85;
  for (let i = 5; i < nx; i += 5) { g.fillText(String(i), x0 + i * ux, y0 - 9.6); g.fillText(String(i), x0 + i * ux, y1 + 10); }
  for (let i = 5; i < ny; i += 5) { g.fillText(String(i), x0 - 9.8, y1 - i * uy); g.fillText(String(i), x1 + 9.8, y1 - i * uy); }
  // its name, screen-printed large where a maker prints theirs; the grid stops for it
  const track = (v: string) => { (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = v; };
  const size = 31; g.font = `800 ${size}px ${DISPLAY}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; track('-0.7px');
  if (name) {
    g.globalAlpha = 1; g.fillStyle = base; g.fillRect(x0 + 1, y0 + 1, g.measureText(name).width + 26, 46);
    g.fillStyle = ink; g.fillText(name, x0 + 13, y0 + 35);
  }
  track('0px');
  g.textAlign = 'center';
  lines.forEach((l) => {
    g.font = `700 18px ${SANS}`; const wide = Math.max(g.measureText(l.bold).width, g.measureText(l.rest ?? '').width, g.measureText(l.more ?? '').width, 90) + 24;
    g.globalAlpha = 1; g.fillStyle = base; g.fillRect(l.x - wide / 2, l.y - 20, wide, l.more ? 75 : 51);
    g.fillStyle = ink; g.fillText(l.bold, l.x, l.y);
    if (l.rest) { g.globalAlpha = 0.86; g.font = `500 17px ${SANS}`; g.fillText(l.rest, l.x, l.y + 23); }
    if (l.more) { g.globalAlpha = 0.86; g.fillText(l.more, l.x, l.y + 46); }
  });
  g.globalAlpha = 1;
  return c;
}
