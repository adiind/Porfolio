// The things on the home a visitor can click, for clicks.mjs and interrupt.mjs.
// where each thing is clicked, on the stage's 1440 by 900 drawing (lib/mat/homeLayout.ts); below 900 is the second page.
// open: how long to watch the open; close: the close; page: it leads to another page; back: 'escape' or 'none'
export const THINGS = {
  self: { x: 690, y: 350, open: 3600, close: 1500 },
  zomato: { x: 966, y: 312, open: 4800, close: 4200 },
  snapdeal: { x: 1246, y: 340, open: 3600, close: 2600 },
  resume: { button: 'Résumé', open: 2200, close: 2000 },
  decks: { x: 372, y: 118, open: 3000, close: 2200 },
  photo: { x: 193, y: 300, open: 2000, close: 2000 },
  github: { x: 760, y: 98, open: 3000, close: 2200 },
  record: { x: 925, y: 846, open: 5000, close: 2200, hoverMs: 600 },
  bot: { x: 1232, y: 838, open: 4500, close: 2500, page: true },
  surya: { button: 'Surya', open: 5000, close: 3600 },
  jarvis: { button: 'Jarvis', open: 5000, close: 3600 },
  muse: { button: 'Muse', open: 5000, close: 3600 },
  bambu: { button: 'Making together', open: 5000, close: 3600 },
  floppies: { x: 1236, y: 1112, open: 3000, close: 2200 },
  clip1: { x: 172, y: 1119, open: 4000, close: 2500, page: true },
  clip2: { x: 376, y: 1123, open: 4000, close: 2500, page: true },
  clip3: { x: 580, y: 1118, open: 4000, close: 2500, page: true },
  tile: { css: '.wk-card', open: 4000, close: 2500, page: true },
  stop: { css: '.tm-card', room: '#timeline', open: 2500, close: 2000 },
};
