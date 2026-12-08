/**
 * What lies on the mat behind the floppy disks once they are dealt out (./floppyLayer.ts): GitHub itself. Two things,
 * drawn here and lit by the layer.
 *
 * The print: white drafting ink on the mat, the way the mat's own grid is printed. The GitHub mark with its
 * construction circle and register ticks, his address on GitHub (it is a link: the layer opens it), and three numbers
 * from ./githubStats.ts: contributions this year, merged pull requests, repositories.
 *
 * The slips: his real merged pull requests, one a slip of the labels' cream paper, as GitHub lists them: the purple
 * merged sign, the title, the number, lines added in green and removed in red, the repository. They lie in one pile
 * with the top one read; a step of the disks deals the top slip to the bottom.
 *
 * Sizes are centimetres on the mat, from the middle of the disks' row (x to the right, y away from the eye).
 */
import { GITHUB_PATH } from '../githubRiseLayer';
import { GITHUB_PROFILE, type MergedPR } from './githubStats';

const GEIST = '"FB Geist", "Geist", system-ui, sans-serif';
const BRICOLAGE = '"FB Bricolage", "Bricolage Grotesque", system-ui, sans-serif';
const PAPER = '#fbf6ea';
const INK = '#18204f';
/** GitHub's own: merged purple, added green, removed red */
const MERGED = '#8250df';
const ADDED = '#1a7f37';
const REMOVED = '#cf222e';

const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** Where the stage lies (cm from the row's middle): one clean architectural header band above the 2×5 floppy gallery. */
export const STAGE = {
  /** the print's sheet on the mat: left, right, near edge, far edge */
  ink: { x0: -25.4, x1: 25.4, y0: 10.0, y1: 19.2 },
  /** the GitHub mark, top-left above the gallery: its middle and its width */
  mark: { x: -21.8, y: 14.5, d: 5.4 },
  /** his address, beside the mark: its left end, its baseline, its letters' size */
  url: { x: -17.6, base: 15.65, size: 1.85 },
  /** the three numbers in one crisp horizontal strip under the address */
  stats: { x0: -17.6, base: 12.6, step: 9.2, size: 1.55, wordSize: 0.54, gap: 0.42 },
  /** the pile of merged PR slips, top-right above the gallery */
  pile: { x: 18.4, y: 14.7, w: 12.6, h: 3.7, turn: -0.025 },
  /** what the camera must keep in sight: the four corners of the header band */
  sight: [[-25.0, 10.8], [-25.0, 18.4], [25.0, 18.4], [25.0, 10.8]],
} as const;

/** pixels a centimetre of the print */
const INK_PX = 56;

export interface StageInk {
  canvas: HTMLCanvasElement;
  /** the link's place on the mat (cm from the row's middle): the mark and the address */
  links: Array<{ x0: number; y0: number; x1: number; y1: number }>;
}

const numberWords: Array<[string, string]> = [
  [GITHUB_PROFILE.contributionsYear.toLocaleString('en-US'), 'contributions this year'],
  [GITHUB_PROFILE.mergedPRsTotal.toLocaleString('en-US'), 'merged PRs'],
  [GITHUB_PROFILE.reposTotal.toLocaleString('en-US'), 'repositories'],
];
/** his address on GitHub, as printed */
export const PROFILE_WORDS = GITHUB_PROFILE.url.replace(/^https?:\/\//, '');

/**
 * The print, as three inks in one picture (the layer colours and lights them): red is the white ink itself, green the
 * fine construction lines (thinner, fainter), blue the rule under the address that comes up under the pointer.
 */
export function drawStageInk(): StageInk {
  const { ink, mark, url, stats } = STAGE;
  const Wp = Math.round((ink.x1 - ink.x0) * INK_PX); const Hp = Math.round((ink.y1 - ink.y0) * INK_PX);
  const X = (x: number) => (x - ink.x0) * INK_PX; const Y = (y: number) => (ink.y1 - y) * INK_PX; const S = (v: number) => v * INK_PX;
  const layer = () => { const c = document.createElement('canvas'); c.width = Wp; c.height = Hp; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, Wp, Hp); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.textBaseline = 'alphabetic'; return { c, g }; };
  const main = layer(); const fine = layer(); const rule = layer();

  // the mark, and round it what a draughtsman leaves: its circle, and a tick at each quarter
  { const g = main.g; const s = S(mark.d) / 24;
    g.save(); g.translate(X(mark.x) - 12 * s, Y(mark.y) - 12 * s); g.scale(s, s); g.fill(new Path2D(GITHUB_PATH)); g.restore();
    const f = fine.g; const r = S(mark.d / 2 + 0.48);
    f.lineWidth = S(0.05); f.beginPath(); f.arc(X(mark.x), Y(mark.y), r, 0, Math.PI * 2); f.stroke();
    f.lineWidth = S(0.07); f.lineCap = 'butt';
    for (let q = 0; q < 4; q++) {
      const a = (q * Math.PI) / 2; const c = Math.cos(a), sn = Math.sin(a);
      f.beginPath(); f.moveTo(X(mark.x) + c * (r - S(0.34)), Y(mark.y) + sn * (r - S(0.34))); f.lineTo(X(mark.x) + c * (r + S(0.5)), Y(mark.y) + sn * (r + S(0.5))); f.stroke();
    }
  }

  // his address, with the arrow that says it opens elsewhere
  const g = main.g;
  g.font = `800 ${S(url.size)}px ${BRICOLAGE}`; g.textAlign = 'left';
  g.fillText(PROFILE_WORDS, X(url.x), Y(url.base));
  const wordsW = g.measureText(PROFILE_WORDS).width / INK_PX;
  { const s = S(url.size * 0.5); const ax = X(url.x + wordsW + 0.55); const ay = Y(url.base + 0.08);
    g.lineWidth = s * 0.2; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + s, ay - s); g.stroke();
    g.beginPath(); g.moveTo(ax + s * 0.26, ay - s); g.lineTo(ax + s, ay - s); g.lineTo(ax + s, ay - s * 0.26); g.stroke(); }
  const urlEnd = url.x + wordsW + 0.55 + url.size * 0.5 + 0.2;
  // the rule under it: fine always, and full under the pointer
  fine.g.fillRect(X(url.x), Y(url.base - 0.52), S(urlEnd - url.x), S(0.05));
  rule.g.fillRect(X(url.x), Y(url.base - 0.5), S(urlEnd - url.x), S(0.13));

  // the three numbers in one crisp horizontal architectural row under the address
  g.textAlign = 'left';
  let sx = stats.x0;
  numberWords.forEach(([numeral, words]) => {
    g.font = `800 ${S(stats.size)}px ${BRICOLAGE}`;
    g.fillText(numeral, X(sx), Y(stats.base));
    const nw = g.measureText(numeral).width / INK_PX;
    g.font = `600 ${S(stats.wordSize)}px ${GEIST}`;
    g.fillText(words, X(sx + nw + stats.gap), Y(stats.base + 0.08));
    const ww = g.measureText(words).width / INK_PX;
    sx += nw + stats.gap + ww + 1.9;
  });

  const out = document.createElement('canvas'); out.width = Wp; out.height = Hp;
  const o = out.getContext('2d')!;
  const r = main.g.getImageData(0, 0, Wp, Hp).data; const gg = fine.g.getImageData(0, 0, Wp, Hp).data; const b = rule.g.getImageData(0, 0, Wp, Hp).data;
  const img = o.createImageData(Wp, Hp); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = r[i]; d[i + 1] = gg[i]; d[i + 2] = b[i]; d[i + 3] = 255; }
  o.putImageData(img, 0, 0);
  const half = mark.d / 2 + 0.3;
  return {
    canvas: out,
    links: [
      { x0: mark.x - half, y0: mark.y - half, x1: mark.x + half, y1: mark.y + half },
      { x0: url.x - 0.3, y0: url.base - 0.9, x1: urlEnd + 0.3, y1: url.base + url.size * 0.86 },
    ],
  };
}

/* ---------- the slips ---------- */

/** pixels a centimetre of a slip */
const SLIP_PX = 80;
export const SLIP_PX_SIZE = { w: Math.round(STAGE.pile.w * SLIP_PX), h: Math.round(STAGE.pile.h * SLIP_PX) } as const;

function wrapWords(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []; let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width <= width || !line) line = next; else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

/** GitHub's merged sign: two commits on a line, a third joined in from the side. */
function mergedSign(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.save(); g.translate(x, y); g.strokeStyle = MERGED; g.lineWidth = s * 0.13; g.lineCap = 'round';
  const r = s * 0.15;
  g.beginPath(); g.moveTo(s * 0.24, s * 0.19 + r); g.lineTo(s * 0.24, s * 0.81 - r); g.stroke();
  g.beginPath(); g.moveTo(s * 0.24, s * 0.19 + r); g.bezierCurveTo(s * 0.26, s * 0.5, s * 0.42, s * 0.52, s * 0.76 - r, s * 0.52); g.stroke();
  for (const [cx, cy] of [[0.24, 0.19], [0.24, 0.81], [0.76, 0.52]] as const) { g.beginPath(); g.arc(s * cx, s * cy, r, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}

const count = (n: number) => n.toLocaleString('en-US');

/**
 * One merged pull request's slip: the labels' cotton paper with a merged-purple edge down its left, the merged sign,
 * the title in full (three lines at most, smaller if it needs it), and under a hairline its number, what it added and
 * removed, and the repository it went into.
 */
export function drawSlip(pr: MergedPR, seed: number): HTMLCanvasElement {
  const { w: Wp, h: Hp } = SLIP_PX_SIZE;
  const c = document.createElement('canvas'); c.width = Wp; c.height = Hp;
  const g = c.getContext('2d')!;
  const rnd = seeded(seed);
  const S = (v: number) => v * SLIP_PX;
  g.fillStyle = PAPER; g.fillRect(0, 0, Wp, Hp);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${rnd() < 0.55 ? '120,104,80' : '255,255,250'},${0.018 + rnd() * 0.03})`;
    g.fillRect(rnd() * Wp, rnd() * Hp, 0.8 + rnd() * 2.6, 0.6 + rnd() * 0.5);
  }
  g.save(); g.globalCompositeOperation = 'multiply';
  g.fillStyle = MERGED; g.fillRect(0, 0, S(0.24), Hp);
  const left = S(1.72); const right = Wp - S(0.5);
  mergedSign(g, S(0.56), S(0.32), S(0.98));
  // the title
  g.fillStyle = INK; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  let size = 0.6; let lines: string[] = [];
  for (; size >= 0.48; size -= 0.02) { g.font = `700 ${S(size)}px ${GEIST}`; lines = wrapWords(g, pr.title, right - left); if (lines.length <= 3) break; }
  const lead = size * 1.24;
  const foot = Hp - S(0.42);
  const ruleY = foot - S(0.8);
  // (two lines sit a little lower, so the slip never reads top-heavy)
  const first = S(0.3 + size * 0.86) + (lines.length < 3 ? S((3 - lines.length) * lead * 0.36) : 0);
  lines.slice(0, 3).forEach((line, i) => g.fillText(line, left, first + i * S(lead)));
  // the foot, under its rule
  g.fillStyle = 'rgba(24,32,79,0.26)'; g.fillRect(left, ruleY, right - left, 1.6);
  g.fillStyle = INK; g.font = `800 ${S(0.74)}px ${BRICOLAGE}`;
  const num = `#${pr.number}`; g.fillText(num, left - 2, foot);
  let x = left + g.measureText(num).width + S(0.42);
  g.font = `700 ${S(0.6)}px ${GEIST}`;
  g.fillStyle = ADDED; const plus = `+${count(pr.additions)}`; g.fillText(plus, x, foot); x += g.measureText(plus).width + S(0.3);
  g.fillStyle = REMOVED; g.fillText(`−${count(pr.deletions)}`, x, foot);
  // (the repository, where the numbers leave it room)
  x += g.measureText(`\u2212${count(pr.deletions)}`).width + S(0.5);
  g.fillStyle = 'rgba(24,32,79,0.62)'; g.font = `600 ${S(0.52)}px ${GEIST}`; g.textAlign = 'right';
  if (right - g.measureText(pr.repo).width >= x) g.fillText(pr.repo, right, foot);
  g.restore();
  // light and shade over both: brighter toward the window (upper right)
  const sheen = g.createLinearGradient(Wp, 0, 0, Hp);
  sheen.addColorStop(0, 'rgba(255,250,238,0.1)'); sheen.addColorStop(0.55, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(60,45,25,0.06)');
  g.fillStyle = sheen; g.fillRect(0, 0, Wp, Hp);
  return c;
}
