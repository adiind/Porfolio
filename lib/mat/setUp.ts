import { Vector4, type Material, type Mesh, type PerspectiveCamera, type Texture } from 'three';
import type { MatLayer, MatLayerContext } from '../flipbook/matLayer';
import { breath } from '../flipbook/quiet';

/**
 * Setting the table: everything the home's things need to open is loaded, drawn and sent to the graphics card while the
 * room is still dark, and only then does the light come up and the mat answer.
 *
 * Adi, 2026-12-23: "it just stuttered so much because I clicked things early because things loaded early. We should take
 * time to load things if they need to load, but only once they are loaded people should be able to interact." Until then
 * the light came up as soon as the first screen was drawn, and the insides of the bags, the lower decks, the disks'
 * labels and Self's circuit were made after it, in still moments, or on the spot by the click that needed them (up to
 * 0.45 s in one frame, measured: scripts/perf/early.mjs).
 */

/** The longest the room stays dark for things still on their way (a slow line): after it the light comes up anyway. */
export const SET_UP_MOST_MS = 8000;
/** The line that fills under the greeting shows only once the wait is long enough to be noticed. */
const LINE_AFTER_MS = 600;

export interface SetUp {
  /** Resolves when everything is ready, or when SET_UP_MOST_MS have passed. */
  ready: Promise<void>;
  /** What a thing still waits for (null: it is ready): on a slow line it opens once this is through, not before. */
  waitFor(id: string): Promise<void> | null;
}

/** `jobs`: by thing, what makes it ready to open. `last`: once they are all through (the graphics card's share). */
export function setUp(jobs: Array<[id: string, job: () => Promise<unknown>]>, last: () => Promise<unknown>): SetUp {
  const waiting = new Map<string, Promise<void>>();
  const line = progressLine();
  let done = 0;
  const all = jobs.map(([id, job]) => {
    const one = Promise.resolve().then(job).then(() => undefined, () => undefined).then(() => {
      if (waiting.get(id) === one) waiting.delete(id);
      done += 1;
      performance.mark(`mat-ready:${id}`);
      line.to(done / (jobs.length + 1));
    });
    waiting.set(id, one);
    return one;
  });
  performance.mark('mat-ready:start');
  const whole = Promise.all(all).then(last).then(() => undefined, () => undefined);
  const most = new Promise<void>((over) => { window.setTimeout(over, SET_UP_MOST_MS); });
  const ready = Promise.race([whole, most]).then(() => { performance.mark('mat-ready:light'); line.off(); });
  return { ready, waitFor: (id) => waiting.get(id) ?? null };
}

/** A thin line under the greeting, filling as things come in (the house's one way to show a wait: no spinners). */
function progressLine() {
  const el = document.createElement('div');
  el.id = 'mat-load';
  el.setAttribute('role', 'progressbar');
  el.setAttribute('aria-label', 'Loading');
  el.style.cssText = 'position:fixed;left:50%;top:calc(52vh + 9.4vw + 14px);width:132px;height:2px;margin-left:-66px;border-radius:2px;overflow:hidden;'
    + 'background:rgba(244,230,200,.2);opacity:0;transition:opacity .25s ease;z-index:29;pointer-events:none';
  const fill = document.createElement('i');
  fill.style.cssText = 'display:block;height:100%;background:#f4e6c8;transform-origin:0 50%;transform:scaleX(0);transition:transform .3s ease-out';
  el.appendChild(fill);
  document.body.appendChild(el);
  const show = window.setTimeout(() => { el.style.opacity = '1'; }, LINE_AFTER_MS);
  return {
    to(k: number) { fill.style.transform = `scaleX(${k.toFixed(3)})`; el.setAttribute('aria-valuenow', String(Math.round(k * 100))); },
    off() { window.clearTimeout(show); el.style.opacity = '0'; window.setTimeout(() => el.remove(), 280); },
  };
}

export interface WarmLayer extends MatLayer {
  /** Send everything in the scene, seen or not, to the graphics card: every shader, every picture, every shape. */
  run(): Promise<void>;
}

const isTexture = (v: unknown): v is Texture => Boolean(v && typeof v === 'object' && (v as Texture).isTexture);

export function createWarmLayer(): WarmLayer {
  let ctx: MatLayerContext | null = null;
  let eye: PerspectiveCamera | null = null;
  let whole: (() => void) | null = null;
  /** One frame of the whole scene, hidden parts too, into a single pixel: what a first showing would have to make is made. */
  const drawWhole = (c: MatLayerContext, camera: PerspectiveCamera) => {
    const r = c.renderer;
    const hidden: Array<{ visible: boolean }> = []; const culled: Mesh[] = [];
    c.scene.traverse((o) => {
      if (!o.visible) { hidden.push(o); }
      if ((o as Mesh).isMesh && o.frustumCulled) culled.push(o as Mesh);
    });
    hidden.forEach((o) => { o.visible = true; }); culled.forEach((o) => { o.frustumCulled = false; });
    const target = r.getRenderTarget(); const test = r.getScissorTest(); const was = r.getScissor(new Vector4());
    try {
      r.setRenderTarget(null); r.setScissorTest(true); r.setScissor(0, 0, 1, 1);
      r.render(c.scene, camera);
    } finally {
      r.setScissor(was); r.setScissorTest(test); r.setRenderTarget(target);
      hidden.forEach((o) => { o.visible = false; }); culled.forEach((o) => { o.frustumCulled = true; });
    }
  };
  return {
    attach(c) { ctx = c; },
    update(_dt, camera) {
      eye = camera;
      if (whole && ctx) { const done = whole; whole = null; drawWhole(ctx, camera); done(); }
      return false;
    },
    async run() {
      const c = ctx; if (!c) return;
      if (eye) await c.renderer.compileAsync(c.scene, eye).catch(() => undefined);
      const pictures = new Set<Texture>();
      c.scene.traverse((o) => {
        const m = (o as Mesh).material; if (!m) return;
        (Array.isArray(m) ? m : [m]).forEach((each: Material) => {
          Object.values(each).forEach((v) => { if (isTexture(v)) pictures.add(v); });
          const uniforms = (each as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
          if (uniforms) Object.values(uniforms).forEach(({ value }) => { if (isTexture(value)) pictures.add(value); else if (Array.isArray(value)) value.forEach((v) => { if (isTexture(v)) pictures.add(v); }); });
        });
      });
      for (const t of pictures) {
        if (ctx !== c) return;
        if (t.version === 0 || !t.image || (t as Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture) continue;
        if ((c.renderer.properties.get(t) as { __version?: number }).__version === t.version) continue;
        c.renderer.initTexture(t);
        await breath();
      }
      await new Promise<void>((done) => { whole = done; c.invalidate(); window.setTimeout(done, 1500); });
      // (two frames on: the card has taken it all in)
      await new Promise<void>((done) => { requestAnimationFrame(() => requestAnimationFrame(() => done())); });
    },
    dispose() { ctx = null; whole = null; },
  };
}
