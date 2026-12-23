/**
 * Self on the home mat, the whole play (Adi, 2026-12-01: "you click on the button and it just runs those lines, and then
 * you're zooming into that button, and that's the lock. And then the lock opens, and then go into the vault"):
 * a click on the lockbox puts the room's light out, the mat turns into a live circuit from the box outward
 * (./chipLayer.ts), the camera closes in on the box (./lockboxLayer.ts), its padlock opens, the lid lifts, the camera
 * goes down into it, and the inside of the vault (./vault.ts, a page over the mat) takes over. 2.6 seconds in all.
 *
 * One clock runs it, inside the engine's own frame: `pose(t)` places every moving thing at `t` seconds after the click.
 * Measured: HISTORY.md, 2026-12-01 (scripts/perf/self-frames.mjs).
 */
import { PerspectiveCamera, Quaternion, Vector2, Vector3, Vector4 } from 'three';
import type { MatLayer, MatLayerContext } from '../../flipbook/matLayer';
import { createChipLayer, type ChipLayer } from './chipLayer';
import { createLockboxLayer, type LockboxLayer } from './lockboxLayer';
import { createInside } from './vault';

/**
 * The lockbox's footprint for the circuit and the click target: the box is 26 cm (0.684 table units; one unit is about
 * 38 cm), 0.708 across its side ribs, so the circuit's pins start just outside the ribs.
 */
export const SELF_BLOCK = 0.71;
/** The play's length, seconds. */
export const SELF_PLAY_END = 2.6;
/** How much faster the rest of the play runs once the visitor asks for it (a second click or key). */
const HURRY = 5;
/** The camera's close-up was framed on a 20 cm block; the box is 26 cm, so the shot stands this much further back. */
const FRAME_SCALE = 1.3;
/** How dark the room goes (1: all the way out). */
const DARK = 0.95;
/** moments of the play drawn once each, unseen, before the first click (between them they show every state it uses) */
const WARM_AT = [0.3, 0.9, 1.4, 1.9, 2.5];
/**
 * How much of the canvas the play is drawn into on a 2x screen. There the whole frame costs the graphics card more than
 * a 60th of a second through most of the play (measured: 30 frames a second all through it). For those 2.6 s, with the
 * room dark and the camera moving fast, the scene is drawn into the canvas's lower-left 0.625 (as if drawn at 1.25x) and
 * the canvas is scaled up by the same amount so that corner fills the window. Changing the drawing's own resolution
 * instead rebuilds the canvas: measured, an 80-100 ms stall on the click. A 1x window keeps its whole drawing.
 */
const PLAY_SHARE = 0.625;

const glide = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

export interface SelfPlay {
  readonly lockbox: LockboxLayer;
  /** the circuit, once it is built (the warm-up or the first click builds it) */
  readonly chip: ChipLayer | null;
  /** the box is built */
  readonly ready: Promise<void>;
  /** the play is running, or the vault is open */
  readonly open: boolean;
  /** seconds into the play (0: the mat as it lies) */
  readonly at: number;
  /** Everything the play needs is built and sent to the graphics card now, unseen, so the click makes nothing. */
  warmUp(): Promise<void>;
  /** The click: resolves when the vault is open. */
  play(): Promise<void>;
  /** A second click or key on the way in: the rest of the play runs through quickly (nothing is cut). */
  hurry(): void;
  /** Out of the vault at once: the lit mat as it was. */
  back(): void;
  /** for stills and checks: hold the moment `t` */
  pose(t: number): void;
  dispose(): void;
}

export function createSelfPlay(opts: {
  /** the engine's room light and its loop */
  engine: { setRoomLight(level: number): void; pause(): void; resume(): void; addLayer(layer: MatLayer): () => void };
  canvas: HTMLCanvasElement;
  /** the box's middle, table units */
  x: number; y: number;
  /** page pixels to one table unit, and the page point at the table's origin (for the circuit, drawn in page pixels) */
  px: number; here: { x: number; y: number };
  /** the vault's page over the mat, and the element its scene is built into */
  screen: HTMLElement; scene: HTMLElement;
  reducedMotion: boolean;
  /** the box is built once this has happened: the room's light has begun to come up */
  after?: Promise<unknown>;
}): SelfPlay {
  const { engine, canvas, screen } = opts;
  const lockbox = createLockboxLayer({ x: opts.x, y: opts.y, turn: 0, after: opts.after });
  /**
   * Only the box is on the mat when the room lights up. The circuit (its traces laid out, its meshes built) and the
   * vault's page (its markup and a dozen pictures) are made later, by the warm-up once the room is lit and still, or by
   * the click if it comes first: made before the light, they held it back by a third of a second (measured, HISTORY.md).
   */
  let chip: ChipLayer | null = null;
  let inside: ReturnType<typeof createInside> | null = null;
  const removes: Array<() => void> = [];
  function ensure(): ChipLayer {
    if (!chip) {
      const t0 = performance.now();
      chip = createChipLayer({ x: opts.x, y: opts.y, block: SELF_BLOCK, px: opts.px, here: opts.here, seed: 7 });
      removes.push(engine.addLayer(chip));
      inside = createInside(opts.scene);
      performance.measure('self-play-build', { start: t0 });
    }
    return chip;
  }

  /**
   * The camera's flight: the engine places the home camera each frame; this blends from it to a shot framed on the box
   * (as the Zomato bag frames its close-ups: lib/mat/zomatoBag.ts). `mix` 0 is home, 1 the shot.
   */
  const shot = { mix: 0, tall: 1.2, pitch: 0.5, cy: 0.2, tz: 0.12 };
  const aim = new PerspectiveCamera(); const q0 = new Quaternion(); const p0 = new Vector3();
  const placeShot = (camera: PerspectiveCamera) => {
    if (shot.mix <= 0) return;
    p0.copy(camera.position); q0.copy(camera.quaternion);
    const dist = shot.tall / (2 * Math.tan(((camera.fov / 2) * Math.PI) / 180));
    const cx = opts.x; const cy = opts.y + shot.cy;
    aim.position.set(cx, cy - dist * Math.sin(shot.pitch), shot.tz + dist * Math.cos(shot.pitch));
    aim.up.set(0, 1, 0); aim.lookAt(cx, cy, shot.tz);
    camera.position.lerpVectors(p0, aim.position, shot.mix);
    camera.quaternion.slerpQuaternions(q0, aim.quaternion, shot.mix);
    camera.updateMatrixWorld(true);
  };

  let ctx: MatLayerContext | null = null;
  let disposed = false;
  /** the play: running, the moment shown (seconds after the click), when it started, and who waits for its end */
  let playing = false; let at = 0; let playStart = 0; let hurrying = 0; let playDone: (() => void) | null = null;
  /** the warm-up's frames still to draw (WARM_AT), and who waits for the last */
  let warmLeft: number[] = []; let warmDone: (() => void) | null = null;

  /* ---------- every moving thing at `t` ---------- */
  const setDark = (amount: number) => engine.setRoomLight(1 - Math.min(1, Math.max(0, amount)));
  const lockPose = { dial: 0, locked: true, open: 0 };
  /** every moving thing in the 3D scene at `t` seconds after the click */
  function pose3d(t: number) {
    // the light: out fast, then up a little once we are close, so the box reads while its lock turns
    setDark(glide(t / 0.35) * DARK - 0.1 * smooth((t - 0.7) / 0.6));
    chip?.setProgress(1 - (1 - Math.min(1, t / 1.0)) ** 2.2);
    // the camera: leaves at once, on the box by 1.2 s, then over the open box and down into it
    const dive = smooth((t - 1.75) / 0.8);
    shot.mix = glide((t - 0.1) / 1.1);
    shot.tall = (1.25 - 0.98 * dive) * FRAME_SCALE;
    shot.pitch = 0.5 - 0.42 * dive;
    shot.cy = 0.2 * (1 - dive) * FRAME_SCALE;
    shot.tz = (0.12 - 0.1 * dive) * FRAME_SCALE;
    // the lock: the padlock swings open, the bolt draws back, the lid swings up
    lockPose.dial = glide((t - 0.85) / 0.6) * 4.4; lockPose.locked = t < 1.3; lockPose.open = glide((t - 1.3) / 0.65);
    lockbox.pose(lockPose);
  }
  /** (what was last written on the page, so a frame writes only what changed) */
  let sceneOn = false; let shownOpacity = ''; let shownEvents = ''; let shownAt = '';
  /** and the page over it: the inside of the vault comes up over the last of the dive */
  function poseDom(t: number) {
    const opacity = String(smooth((t - 2.25) / 0.3));
    if (opacity !== shownOpacity) { screen.style.opacity = opacity; shownOpacity = opacity; }
    const events = t >= SELF_PLAY_END ? 'auto' : 'none';
    if (events !== shownEvents) { screen.style.pointerEvents = events; shownEvents = events; }
    if (t >= 2.3 && !sceneOn) { sceneOn = true; inside?.play(); } else if (t < 2.3 && sceneOn) { sceneOn = false; inside?.reset(); }
    const mark = t.toFixed(2);
    if (mark !== shownAt) { screen.dataset.at = mark; shownAt = mark; }
  }
  function pose(t: number) {
    at = t;
    pose3d(t);
    poseDom(t);
    ctx?.invalidate();
  }

  /* ---------- the play's share of the canvas (PLAY_SHARE) ---------- */
  let share = 1; let wantShare = 1;
  const drawSize = new Vector2();
  let shownScale = '';
  const scaleCanvas = (transform: string) => {
    if (transform === shownScale) return;
    canvas.style.transformOrigin = transform ? '0 100%' : '';
    canvas.style.transform = transform; shownScale = transform;
  };
  function applyShare() {
    const c = ctx!; const r = c.renderer;
    const ratio = r.getPixelRatio();
    const w = canvas.clientWidth; const h = canvas.clientHeight;
    r.getDrawingBufferSize(drawSize);
    const k = ratio > 1.5 ? wantShare : 1;
    if (k >= 1) {
      r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(false);
      c.screenSize.copy(drawSize);
      scaleCanvas('');
    } else {
      const vw = Math.round(drawSize.x * k); const vh = Math.round(drawSize.y * k);
      // (three takes the viewport in CSS pixels and floors it times the ratio: a quarter pixel over lands it exactly)
      r.setViewport(0, 0, (vw + 0.25) / ratio, (vh + 0.25) / ratio);
      r.setScissor(0, 0, (vw + 0.25) / ratio, (vh + 0.25) / ratio); r.setScissorTest(true);
      // (the shaders read the window light by their place in the drawing: the size of the part drawn into)
      c.screenSize.set(vw, vh);
      scaleCanvas(`scale(${drawSize.x / vw}, ${drawSize.y / vh})`);
    }
    share = wantShare;
  }

  /* ---------- the warm-up: nothing the play needs is made on the click ---------- */
  const warmCam = new PerspectiveCamera();
  const scissorWas = new Vector4();
  /**
   * One frame of it: the scene drawn at one moment of the play into one pixel in the canvas's corner, just before the
   * engine's own draw of this frame clears and draws the whole of it. Every mesh and texture that moment uses goes to
   * the graphics card here. One moment a frame, so no frame of the still mat carries more than one extra draw.
   */
  function warmFrame(camera: PerspectiveCamera, view: { width: number; height: number }) {
    const c = ctx!; const r = c.renderer;
    const t = warmLeft.shift()!;
    const scissorTest = r.getScissorTest(); r.getScissor(scissorWas);
    pose3d(t);
    warmCam.copy(camera); placeShot(warmCam);
    chip!.update(0, warmCam, view);
    r.setRenderTarget(null); r.setScissorTest(true); r.setScissor(0, 0, 1, 1);
    r.render(c.scene, warmCam);
    r.setScissor(scissorWas); r.setScissorTest(scissorTest);
    pose3d(0);
    if (!warmLeft.length) { const done = warmDone; warmDone = null; done?.(); } else c.invalidate();
  }
  /**
   * The first play of the vault's page costs one long frame (about 34 ms, measured) the first time it starts while the
   * pointer is over the page, and never again. So it is played and stopped, unseen (the page is at opacity 0), at the
   * pointer's first move over the page: the visitor is reaching for something on a still mat then, not watching the play.
   */
  const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  const warmInsideUnderPointer = () => {
    removeEventListener('pointermove', warmInsideUnderPointer);
    if (disposed || playing || at > 0) return;
    inside?.play();
    void frame().then(frame).then(frame).then(() => { if (!sceneOn) inside?.reset(); });
  };
  let warmed: Promise<void> | null = null;
  function warmUp(): Promise<void> {
    warmed ??= (async () => {
      await lockbox.ready;
      const c = ctx;
      if (!c || disposed || playing || at > 0) return;
      const made = ensure();
      await made.ready;
      if (disposed || playing || at > 0) return;
      // every shader of the play (the circuit's too, hidden till the click) compiled in parallel, without holding the page
      await Promise.all([c.renderer.compileAsync(c.scene, aim), made.prepare()]);
      if (disposed || playing || at > 0) return;
      await new Promise<void>((resolve) => { warmLeft = [...WARM_AT]; warmDone = resolve; c.invalidate(); });
      // the vault's pictures decoded and its type loaded
      await Promise.all([...screen.querySelectorAll('img')].filter((img) => img.src).map((img) => img.decode().catch(() => undefined)));
      if (!disposed) addEventListener('pointermove', warmInsideUnderPointer, { passive: true });
    })().catch(() => undefined);
    return warmed;
  }

  /**
   * The play's clock runs inside the engine's own frame, not in a loop of its own: each frame the moment is read from
   * the clock just before that frame is drawn, posed, and the camera placed. Given to the engine before the circuit and
   * the box, so they draw this frame's moment.
   */
  const director: MatLayer = {
    attach(c) { ctx = c; },
    update(_dt, camera, view) {
      // (a warm-up overtaken by the click is let go: the play poses every frame itself)
      if (warmLeft.length) { if (playing || at > 0) { warmLeft = []; const done = warmDone; warmDone = null; done?.(); } else warmFrame(camera, view); }
      // (the drawing's size is set here, just before this frame is drawn at it, and again every frame of the play: the
      // engine sets it back to the whole canvas if the window changes size)
      if ((playing && wantShare !== 1) || share !== wantShare) applyShare();
      if (playing) {
        const now = performance.now();
        // (hurried: every moment that passes counts for HURRY of them)
        if (hurrying) { playStart -= (now - hurrying) * (HURRY - 1); hurrying = now; }
        const t = Math.min(SELF_PLAY_END, (now - playStart) / 1000);
        pose(t);
        if (t >= SELF_PLAY_END) {
          playing = false; const done = playDone; playDone = null; done?.();
          // the vault's page now covers the whole window: the mat under it is not drawn again until Back
          engine.pause();
        }
      }
      placeShot(camera);
      return playing || warmLeft.length > 0;
    },
    dispose() { /* nothing held */ },
  };

  // (the director first: the circuit and the box draw the moment it has just posed)
  removes.push(engine.addLayer(director), engine.addLayer(lockbox));

  function play(): Promise<void> {
    if (playing || at > 0 || disposed) return Promise.resolve();
    // (a click that came before the warm-up: the circuit and the vault's page are made now)
    ensure();
    playing = true; hurrying = 0;
    // (reduced motion: no flight, the vault opens at once)
    playStart = performance.now() - (opts.reducedMotion ? SELF_PLAY_END * 1000 : 0);
    wantShare = opts.reducedMotion ? 1 : PLAY_SHARE;
    ctx?.invalidate();
    return new Promise((done) => { playDone = done; });
  }
  function hurry() { if (playing && !hurrying) hurrying = performance.now(); }
  function back() {
    playing = false; const done = playDone; playDone = null; done?.();
    wantShare = 1;
    engine.resume();
    pose(0);
  }

  return {
    lockbox,
    get chip() { return chip; },
    ready: lockbox.ready,
    get open() { return playing || at > 0; },
    get at() { return at; },
    warmUp, play, hurry, back,
    // (a finished play leaves the engine paused under the vault's page: a moment asked for by hand draws again)
    pose(t: number) { ensure(); playing = false; engine.resume(); pose(t); },
    dispose() {
      disposed = true;
      removeEventListener('pointermove', warmInsideUnderPointer);
      playing = false; warmLeft = []; warmDone?.(); warmDone = null; playDone?.(); playDone = null;
      inside?.reset();
      scaleCanvas('');
      engine.setRoomLight(1);
      removes.forEach((remove) => remove());
    },
  };
}
