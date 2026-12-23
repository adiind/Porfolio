/**
 * Where the home's things lie, by kind (live since 2026-12-22). Adi: "People don't even know if something's work-related or not";
 * then "maybe there's more about me on the first page and most of these exist on the second page". Page 1 is him and his
 * jobs, page 2 is everything he made (two more cutting mats, then More projects), and the Timeline closes.
 * Middles, in pixels of the stage's 1440 by 900 drawing; below 900 is further down the same mat. Turns in degrees, clockwise.
 */
import { drawCuttingMat } from './cuttingMat';
import { WORDS_BIG_BELOW } from './wordPieces';

export interface Spot { x: number; y: number; turn: number }
interface HomeLayout {
  self: Spot; zomato: Spot; snapdeal: Spot; clips: Spot[]; clipScale: number; books: Spot; bookLand: Spot; record: Spot; bot: Spot; floppies: Spot; decks: Spot;
  /** (top left corner, as layoutWords has it) */
  github: Spot;
  /** The second page: how far to scroll to face it, and where the page's own content may start under it. */
  second: { face: number; until: number };
  /** The mats themselves (middle and size). */
  ground: Array<{ id: string; x: number; y: number; w: number; h: number; draw(w: number, h: number): HTMLCanvasElement }>;
}

/** On a narrower window his words are set larger and run further down: what lies under them starts lower. */
const LOWER = typeof window !== 'undefined' && window.innerWidth < WORDS_BIG_BELOW ? 56 : 0;
/** Page 1: him and his jobs. Page 2: everything he made. The Timeline closes. (Results: data/resume-2026.json) */
/**
 * Is a thing seen before the page is scrolled? (Its middle and height in the 1440 by 900 drawing, which is laid out by the
 * window's width.) What is not can be fetched and built once the room is lit: the light never waits for page 2.
 * index.html's first-frame picture list asks the same question (`below`).
 */
export function onFirstScreen(y: number, h: number, win: { w: number; h: number } = { w: window.innerWidth, h: window.innerHeight }): boolean {
  return ((y - h / 2) * win.w) / 1440 < win.h;
}

export const HOME: HomeLayout = {
  self: { x: 690, y: 350, turn: 0 }, zomato: { x: 966, y: 312, turn: 0 }, snapdeal: { x: 1246, y: 340, turn: 3 },
  clips: [{ x: 172, y: 1119 + LOWER, turn: -1.4 }, { x: 376, y: 1123 + LOWER, turn: 0.8 }, { x: 580, y: 1118 + LOWER, turn: 1.6 }], clipScale: 1.2,
  books: { x: 930, y: 1100, turn: 0 }, bookLand: { x: 985, y: 1100, turn: -3 },
  bot: { x: 1232, y: 838, turn: 0 }, record: { x: 925, y: 846, turn: 0 }, floppies: { x: 1236, y: 1112, turn: -5 },
  decks: { x: 372, y: 118, turn: 4 }, github: { x: 600, y: 48, turn: -0.8 },
  second: { face: 655, until: 1296 + LOWER },
  ground: [
    { id: 'word:board-jobs', x: 966, y: 379, w: 852, h: 542, draw: (w, h) => drawCuttingMat('black', w, h, 'Jobs', [
      { x: 150, y: 440, bold: 'AI Product Manager intern', rest: 'Privacy and payments agents,', more: 'prototyped with engineers' },
      { x: 426, y: 440, bold: 'Senior Product Analyst', rest: 'Friends’ recommendations from', more: 'a graph of 1 billion contacts' },
      { x: 706, y: 440, bold: 'Data Analyst', rest: 'Ad experiments that raised', more: 'seller ad revenue 14%' },
    ]) },
    { id: 'word:board-school', x: 376, y: 1097 + LOWER, w: 652, h: 386, draw: (w, h) => drawCuttingMat('plum', w, h, 'Human-centered design') },
    { id: 'word:board-own', x: 1062, y: 985 + LOWER / 2, w: 660, h: 610 + LOWER, draw: (w, h) => drawCuttingMat('green', w, h, 'Tinkering') },
  ],
};
