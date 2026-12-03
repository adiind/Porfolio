/**
 * The books' live scenes (lib/flipbook/live: every animated page of Surya, Jarvis, Muse and Bambu, with their sprite
 * sheets) are about 314 KB of code (110 KB as sent), a chunk of their own. Nothing of a book is drawn on the home page
 * before its light comes on (the books lie in the stack, drawn from their cover pictures), so the home does not wait for
 * that code: it is asked for with the live book's cover, as the light starts to come up (FlipBookApp's BookStage), or
 * the moment any book's pictures are asked for (pageArt's loadBookImages and fetchBookPages wait for it first, and the
 * engine counts no live page as drawable before it is here). The words those pages show on the home page's first code
 * path (data/flipbooks.ts) live apart from it, in live/jarvis/words.ts. Speed plan step 2, 2026-12-03.
 */
import type { LiveScene } from './live/types';
import type { FlipPage } from './types';

let scenes: Record<string, LiveScene> | null = null;
let asked: Promise<void> | null = null;

/** Fetch the live scenes' code (once; a failed fetch is asked for again next time). */
export function loadLiveScenes(): Promise<void> {
  if (!asked) {
    asked = import('./live').then((module) => { scenes = module.LIVE_SCENES; });
    asked.catch(() => { asked = null; });
  }
  return asked;
}

/** The live scenes' code is here. */
export const liveScenesLoaded = (): boolean => scenes !== null;

/** Whether any of these pages of a book has a live scene (only those wait for the scenes' code). */
export const needsLiveScenes = (pages: FlipPage[]): boolean => pages.some((page) => Boolean(page?.live));

/** The live scene a page asks for, once the scenes' code is here (null before that, and for a page without one). */
export const liveSceneFor = (page: FlipPage): LiveScene | null => (page.live && scenes ? scenes[page.live] ?? null : null);
