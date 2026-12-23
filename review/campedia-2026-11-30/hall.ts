import * as THREE from 'three';
import { cast, type Member, type Op } from './cast';
import posterUrl from './assets/poster.webp?url';
import guideUrl from './assets/field-guide.webp?url';
import coverUrl from './assets/fusion-cover.webp?url';
import pageUrl from './assets/fusion-page.webp?url';

const pictures = import.meta.glob<string>('./assets/cast/*.webp', { eager: true, query: '?url', import: 'default' });

export const INTRO_END = 4.8;
export const STORY_END = 23;
const WALL_Z = -46;
const SKY = '#fbf8f2'; // the gallery wall's own colour, so wall tops and sky read as one room
const MAT = '#1b62d4';

export const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => { const x = clamp(v); return x * x * (3 - 2 * x); };
export const glide = (v: number) => 1 - (1 - clamp(v)) ** 3;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const span = (s: number, from: number, to: number) => clamp((s - from) / (to - from));

export function loadImage(url: string) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

function texture(source: HTMLImageElement | HTMLCanvasElement) {
  const t = new THREE.Texture(source);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!);
  return el;
}

const flat = (map: THREE.Texture | null, extra: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false, ...extra });

function plane(w: number, h: number, material: THREE.Material, sx = 1, sy = 1) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h, sx, sy), material);
}

/** The portfolio's blue cutting mat: fine grid, stronger every fifth, small crosses. */
function matTexture() {
  const t = texture(canvas(1000, 1000, (c) => {
    c.fillStyle = '#1b62d4';
    c.fillRect(0, 0, 1000, 1000);
    for (let i = 0; i <= 20; i++) {
      const strong = i % 5 === 0;
      c.fillStyle = strong ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.2)';
      c.fillRect(i * 50 - 1, 0, strong ? 3 : 1.5, 1000);
      c.fillRect(0, i * 50 - 1, 1000, strong ? 3 : 1.5);
    }
    c.fillStyle = '#fff';
    for (let x = 0; x <= 1000; x += 250) for (let y = 0; y <= 1000; y += 250) {
      c.fillRect(x - 11, y - 2, 22, 4);
      c.fillRect(x - 2, y - 11, 4, 22);
    }
  }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(20, 20);
  return t;
}

const soft = (inner: string) => texture(canvas(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(1, inner.replace(/[\d.]+\)$/, '0)'));
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
}));

// The paintings hanging in the poster's own gallery: x, y, width, height in poster pixels.
const paintings = [
  [307, 493, 161, 176], [486, 535, 201, 137], [576, 781, 313, 188], [995, 492, 143, 176],
  [718, 498, 80, 77], [1053, 832, 91, 98], [864, 485, 76, 91], [1055, 398, 84, 84],
];

type Actor = {
  member: Member; mesh: THREE.Mesh; geometry: THREE.PlaneGeometry; base: Float32Array;
  w: number; h: number; seed: number; shadow: THREE.Mesh; extra?: THREE.Object3D; string?: THREE.Mesh;
};

function weight(du: number, dv: number, radius: number) {
  const d = Math.hypot(du, dv) / radius;
  return d >= 1.25 ? 0 : 1 - smooth((d - 0.55) / 0.7);
}

/** Moves the parts of one still drawing: arms, legs, fur, tentacles, head. */
function deform(actor: Actor, t: number, life: number) {
  const { geometry, base, w, h, seed, member } = actor;
  const out = geometry.attributes.position as THREE.BufferAttribute;
  const array = out.array as Float32Array;
  for (let i = 0; i < base.length; i += 3) {
    // x, y in world units with the feet at y = 0; u, v as in the cast table.
    let x = base[i], y = base[i + 1] + h / 2;
    const u = clamp(x / w + 0.5), v = clamp(1 - y / h);
    const turn = (pu: number, pv: number, angle: number) => {
      const px = (pu - 0.5) * w, py = (1 - pv) * h;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const dx = x - px, dy = y - py;
      x = px + dx * cos - dy * sin;
      y = py + dx * sin + dy * cos;
    };
    member.ops.forEach((op: Op, n) => {
      const phase = seed + n * 1.9;
      if (op[0] === 'arm') {
        const [, au, av, r, pu, pv, amp, speed] = op;
        const k = weight((u - au) * w / h, v - av, r);
        if (k) turn(pu, pv, Math.sin(t * speed + phase) * amp * k * life);
      } else if (op[0] === 'legs') {
        const [, hip, amp, speed] = op;
        const k = smooth((v - hip) / (1 - hip) * 2.2);
        if (k) {
          const side = Math.tanh((u - 0.5) * 9);
          turn(0.5, hip, Math.sin(t * speed + seed) * amp * side * k * life);
          y += Math.max(0, Math.sin(t * speed + seed + (side > 0 ? 0 : Math.PI))) * h * 0.035 * k * amp * 4 * life;
        }
      } else if (op[0] === 'tentacles') {
        const [, from, reach, speed] = op;
        const k = smooth((v - from) / Math.max(0.15, 1 - from));
        x += Math.sin(t * speed + v * 11 + u * 8 + phase) * reach * h * k * life;
      } else if (op[0] === 'fur') {
        const [, ripple, speed] = op;
        const du = u - 0.5, dv = v - 0.5, edge = clamp(Math.hypot(du, dv) * 2.2);
        const wave = Math.sin(t * speed + Math.atan2(dv, du) * 9 + phase) * ripple * h * edge * life;
        x += wave * Math.sign(du);
        y += Math.cos(t * speed * 0.8 + u * 17 + phase) * ripple * h * edge * 0.6 * life;
      } else if (op[0] === 'sway') {
        const [, lean, speed] = op;
        x += Math.sin(t * speed + phase) * lean * h * (1 - v) ** 1.5 * life;
      } else if (op[0] === 'breathe') {
        const [, amount, speed] = op;
        const b = Math.sin(t * speed + phase) * amount * life;
        y *= 1 + b;
        x *= 1 - b * 0.7;
      } else if (op[0] === 'head') {
        const [, neck, tilt, speed] = op;
        const k = smooth((neck + 0.12 - v) / 0.24);
        if (k) turn(0.5, neck, Math.sin(t * speed + phase) * tilt * k * life);
      }
    });
    array[i] = x;
    array[i + 1] = y;
    array[i + 2] = base[i + 2];
  }
  out.needsUpdate = true;
}

export async function createHall(host: HTMLElement) {
  const [poster, guide, cover, page, ...sprites] = await Promise.all([
    loadImage(posterUrl), loadImage(guideUrl), loadImage(coverUrl), loadImage(pageUrl),
    ...cast.map((m) => loadImage(pictures[`./assets/cast/${m.name}.webp`])),
  ]);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(SKY);
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY, 17, 52);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

  // Mat under everything; window light drifts across it.
  const mat = plane(200, 200, flat(matTexture(), { fog: false }));
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(0, -0.03, -40);
  scene.add(mat);
  const sky = new THREE.Color(SKY), matBlue = new THREE.Color(MAT);
  const light = soft('rgba(255,246,220,.34)');
  const sunlight = Array.from({ length: 5 }, (_, i) => {
    const patch = plane(9, 14, flat(light, { transparent: true, depthWrite: false, fog: false }));
    patch.rotation.x = -Math.PI / 2;
    scene.add(patch);
    return { patch, i };
  });

  // The white gallery rolls out over the mat.
  const floorMap = texture(canvas(512, 512, (c) => {
    c.fillStyle = '#f5f1ea';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) {
      c.strokeStyle = `rgba(120,116,120,${0.025 + (i % 5) * 0.012})`;
      c.lineWidth = 0.6 + (i % 3);
      let x = (i * 97) % 512, y = (i * 211) % 512;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += 24 + (i * k) % 31; y += ((i + k * 13) % 41) - 20; c.lineTo(x, y); }
      c.stroke();
    }
    c.strokeStyle = 'rgba(90,86,90,.13)';
    c.lineWidth = 2;
    c.strokeRect(0, 0, 512, 512);
  }));
  floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(5, 28);
  const floorLength = 8 - WALL_Z;
  const floor = plane(1, floorLength, flat(floorMap));
  floor.geometry.translate(0, floorLength / 2, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 8);
  scene.add(floor);

  const crop = ([x, y, w, h]: number[]) => canvas(w, h, (c) => c.drawImage(poster, x, y, w, h, 0, 0, w, h));
  const wallPaint = flat(null, { color: '#fbf8f2' });
  const sides = ([-1, 1] as const).map((side) => {
    const wall = new THREE.Group(); // pivots at the floor line, so it can stand up
    const surface = plane(floorLength, 5.4, wallPaint);
    surface.position.set(0, 2.7, 0);
    wall.add(surface);
    // Balcony ledge for the figures who stand upstairs in the poster.
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(floorLength, 0.16, 1.15), flat(null, { color: '#d9d6d1' }));
    ledge.position.set(0, 1.72, 0.58);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(floorLength, 0.045, 0.05), flat(null, { color: '#7f93a8' }));
    lip.position.set(0, 1.74, 1.17);
    wall.add(ledge, lip);
    paintings.filter((_, i) => (i % 2 === 0) === (side < 0)).forEach((rect, i) => {
      const height = 1.75 + (i % 2) * 0.25, width = height * rect[2] / rect[3];
      const frame = plane(width, height, flat(texture(crop(rect))));
      const back = plane(width + 0.14, height + 0.14, flat(null, { color: '#8a5a2e' }));
      // Wall faces inward: local x runs along the hall.
      const along = floorLength / 2 - 9 - i * 11.5 - (side > 0 ? 4 : 0);
      back.position.set(-side * along, 3.95, 0.02);
      frame.position.set(-side * along, 3.95, 0.04);
      wall.add(back, frame);
    });
    wall.rotation.order = 'YXZ';
    wall.rotation.y = -side * Math.PI / 2;
    scene.add(wall);
    return { wall, side };
  });

  // End wall, with the real poster hung as the way in.
  const posterW = 6, posterH = posterW * poster.naturalHeight / poster.naturalWidth;
  const end = new THREE.Group();
  const piece = (w: number, h: number, x: number, y: number) => {
    const p = plane(w, h, wallPaint);
    p.position.set(x, y, 0);
    end.add(p);
    return p;
  };
  // The wall around the poster is re-fitted to the poster's drawn size (smaller on phones), so no mat shows beside it before it opens.
  const wallLeft = piece(12, posterH + 3, -posterW / 2 - 6, (posterH + 3) / 2);
  const wallRight = piece(12, posterH + 3, posterW / 2 + 6, (posterH + 3) / 2);
  const wallAbove = piece(posterW, 3, 0, posterH + 1.5 + 0.001);
  end.position.z = WALL_Z;
  scene.add(end);
  const leaf = new THREE.Group(); // hinged on its left edge so the art stays whole
  const front = plane(posterW, posterH, flat(texture(poster), { side: THREE.FrontSide, fog: false }));
  front.position.set(posterW / 2, posterH / 2, 0);
  const reverse = plane(posterW, posterH, flat(null, { color: '#efe7d8', side: THREE.BackSide, fog: false }));
  reverse.position.copy(front.position);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.06, posterH, 0.04), flat(null, { color: '#d8cbb0', fog: false }));
  edge.position.set(posterW, posterH / 2, -0.025);
  leaf.add(front, reverse, edge);
  leaf.position.set(-posterW / 2, 0.01, 0.03); // local to the end wall, so the wall and its opened poster fold away together
  end.add(leaf);

  // The insides of Campedia, lying on the mat behind the poster.
  const inside = new THREE.Group();
  inside.position.set(0, 0.06, -55);
  inside.rotation.x = -Math.PI / 2;
  scene.add(inside);
  const paper = (map: THREE.Texture, extra = {}) => flat(map, { fog: false, side: THREE.FrontSide, ...extra });
  const blank = flat(null, { color: '#f2ead9', fog: false, side: THREE.BackSide });
  const shade = soft('rgba(2,10,44,.55)');
  const shadowUnder = (w: number, h: number, x: number) => {
    const s = plane(w * 1.3, h * 1.3, flat(shade, { transparent: true, depthWrite: false, fog: false }));
    s.position.set(x + 0.15, -0.2, -0.04);
    inside.add(s);
  };
  const guideW = 6.4, guideH = guideW * guide.naturalHeight / guide.naturalWidth;
  const guideMap = texture(guide);
  const half = (from: number) => {
    const g = new THREE.PlaneGeometry(guideW / 2, guideH, 1, 1);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, from + uv.getX(i) * 0.5);
    return g;
  };
  shadowUnder(guideW, guideH, 0);
  const guideLeft = new THREE.Mesh(half(0), paper(guideMap));
  guideLeft.position.x = -guideW / 4;
  const guideFold = new THREE.Group();
  const guideRight = new THREE.Mesh(half(0.5), paper(guideMap));
  const guideBack = new THREE.Mesh(new THREE.PlaneGeometry(guideW / 2, guideH), blank);
  guideRight.position.x = guideBack.position.x = guideW / 4;
  guideFold.add(guideRight, guideBack);
  inside.add(guideLeft, guideFold);

  const bookW = 3.5, bookH = bookW * cover.naturalHeight / cover.naturalWidth, bookX = 9;
  shadowUnder(bookW, bookH, bookX);
  const under = plane(bookW, bookH, paper(texture(page)));
  under.position.set(bookX, 0, 0);
  inside.add(under);
  const turning = new THREE.Group();
  const curl = new THREE.PlaneGeometry(bookW, bookH, 30, 1);
  curl.translate(bookW / 2, 0, 0);
  const curlBase = Float32Array.from(curl.attributes.position.array);
  turning.add(new THREE.Mesh(curl, paper(texture(cover))), new THREE.Mesh(curl, blank));
  turning.position.set(bookX - bookW / 2, 0, 0.03);
  inside.add(turning);

  // The forty.
  const shadowMap = soft('rgba(40,28,40,.42)');
  const actors: Actor[] = cast.map((member, index) => {
    const image = sprites[index];
    const aspect = image.naturalWidth / image.naturalHeight;
    const h = member.h, w = h * aspect;
    const geometry = new THREE.PlaneGeometry(w, h, 24, 32);
    const base = Float32Array.from(geometry.attributes.position.array);
    const mesh = new THREE.Mesh(geometry, flat(texture(image), { alphaTest: 0.4, alphaToCoverage: true }));
    mesh.name = member.name;
    mesh.frustumCulled = false;
    mesh.rotation.order = 'YXZ';
    scene.add(mesh);
    const shadow = plane(w * 1.15, w * 0.42, flat(shadowMap, { transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    scene.add(shadow);
    const actor: Actor = { member, mesh, geometry, base, w, h, seed: index * 2.399, shadow };
    if (member.place === 'plinth') {
      const block = new THREE.Group();
      const box = new THREE.BoxGeometry(Math.max(0.75, w * 0.9), 0.5, 0.65);
      const faces = ['#d8d3ca', '#cfc9bf', '#f6f2ea', '#bbb5ab', '#e7e2d9', '#c9c3b9'].map((color) => flat(null, { color }));
      block.add(new THREE.Mesh(box, faces));
      scene.add(block);
      actor.extra = block;
    }
    if (member.place === 'hang') {
      actor.string = plane(0.018, 6, flat(null, { color: '#3a3038' }));
      scene.add(actor.string);
    }
    return actor;
  });

  let narrow = false;
  let aspect = 1;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    aspect = w / h;
    narrow = aspect < 0.8;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.fov = narrow ? 62 : 42;
    camera.updateProjectionMatrix();
    const halfWidth = narrow ? 2.5 : 4.7;
    floor.scale.x = halfWidth * 2;
    sides.forEach(({ wall, side }) => wall.position.set(side * halfWidth, 0, (8 + WALL_Z) / 2));
    const ps = posterScale();
    wallLeft.position.x = -posterW * ps / 2 - 6;
    wallRight.position.x = posterW * ps / 2 + 6;
    wallAbove.scale.x = ps;
    wallAbove.position.y = posterH * ps + 1.5 + 0.001;
  }

  const kx = () => (narrow ? 0.5 : 1);
  const size = () => (narrow ? 0.78 : 1);
  const posterScale = () => (narrow ? 0.8 : 1);

  /** Where the camera is at story time s. Pure, so scroll can run it both ways. */
  function frame(s: number) {
    const arrive = glide(s / 3.4);
    const position = new THREE.Vector3(0, mix(8.5, 2.9, arrive), mix(15, 7.6, arrive) - span(s, 2.8, INTRO_END) * 0.35);
    const look = new THREE.Vector3(0, mix(-1, 2.05, arrive), mix(0, -6, arrive));
    // The walk: weave down the aisle, leaning toward whoever is coming up.
    const walk = span(s, INTRO_END, 14.8);
    if (walk > 0) {
      const w = 0.12 * walk * walk + 0.88 * smooth(walk);
      const stop = WALL_Z + (narrow ? 11.5 : 10.4);
      const weave = Math.sin(w * Math.PI * 5) * Math.sin(w * Math.PI) ** 0.5;
      const z = mix(position.z, stop, w);
      const centre = posterH * posterScale() / 2;
      const arriveAtPoster = smooth((walk - 0.78) / 0.22);
      position.set(weave * (narrow ? 0.22 : 0.65), mix(mix(2.9, 2.35, smooth(walk * 4)), centre, arriveAtPoster), z);
      look.set(weave * (narrow ? -0.1 : -0.3), mix(mix(2.05, 1.75, smooth(walk * 4)), centre, arriveAtPoster), z - mix(13.6, 10.4, arriveAtPoster));
    }
    // Through the opened poster, then down over the mat.
    const through = smooth(span(s, 15.6, 17.8));
    if (through > 0) {
      const fit = (w: number, h: number) => Math.max(w / aspect, h) / 2 / Math.tan(camera.fov * Math.PI / 360);
      const toBook = smooth(span(s, 19.6, 20.8));
      let x = bookX * toBook, z = -55;
      let distance = mix(fit(guideW * (narrow ? 1.08 : 1.28), guideH * 1.35), fit(bookW * 1.18, bookH * 1.16), toBook);
      if (narrow) {
        // Phone: read the field guide close, left half then right half.
        const close = smooth(span(s, 18.1, 18.6)) * (1 - toBook);
        distance = mix(distance, fit(guideW * 0.55, guideH), close);
        x += mix(-guideW / 4, guideW / 4, smooth(span(s, 18.8, 19.4))) * close;
      }
      const down = 1.17; // slanted, never straight down
      const target = new THREE.Vector3(x, 0, z);
      const above = new THREE.Vector3(x, Math.sin(down) * distance, z + Math.cos(down) * distance);
      const arc = Math.sin(through * Math.PI);
      position.lerp(above, through);
      position.y += arc * 0.6;
      look.lerp(target, smooth(span(s, 16.2, 17.8)));
    }
    camera.position.copy(position);
    camera.lookAt(look);
  }

  function actorAt(actor: Actor, index: number, s: number, t: number, life: number) {
    const { member, mesh, shadow, h, w, seed } = actor;
    const scale = size();
    const halfWidth = narrow ? 2.5 : 4.7;
    const delay = 0.7 + (index % 10) * 0.17 + (index % 4) * 0.11;
    const raw = span(s, delay, delay + 1.05 + (index % 3) * 0.18);
    const p = glide(raw), away = 1 - p;
    const side = member.side;
    let x = side * member.x * kx(), y = 0, z = member.z;
    let face = 1, yaw = 0, roll = 0, squashX = 1;

    if (member.place === 'ledge') { x = side * (halfWidth - (narrow ? 0.38 : 0.72)); y = 1.8; }
    if (member.place === 'plinth') { x = side * member.x * (narrow ? 0.72 : 1); y = 0.5; }
    if (member.place === 'hang') { x = side * member.x * (narrow ? 0.65 : 1); y = 3.15; }

    const beat = t * (0.8 + (index % 5) * 0.13) + seed;
    if (member.move === 'pace') {
      // Walk a stretch, turn round as a paper figure would, walk back.
      const rate = t * (0.55 + (index % 4) * 0.08) + seed;
      const reach = member.place === 'ledge' ? 0 : (narrow ? 0.22 : 0.65);
      const heading = Math.cos(rate);
      x += Math.sin(rate) * reach * life;
      if (member.place === 'ledge') z += Math.sin(rate) * 0.9 * life;
      const direction = member.place === 'ledge' ? side * heading : heading;
      face = clamp(direction * 6 / 2 + 0.5) * 2 - 1;
      face *= member.face ?? 1;
      y += Math.abs(Math.sin(t * 4.1 + seed)) * 0.035 * life;
    } else if (member.move === 'float') {
      y += (0.25 + Math.sin(beat * 1.6) * 0.18) * life;
    } else if (member.move === 'swing') {
      roll = Math.sin(t * 1.7 + seed) * 0.2 * life;
      x += Math.sin(t * 1.7 + seed) * 0.3 * life;
      yaw = Math.sin(t * 0.9 + seed) * 0.7 * life;
    } else if (member.move === 'turn') {
      yaw = Math.sin(beat * 1.25) * 0.55 * life;
    } else if (member.move === 'step') {
      x += Math.sin(beat * 1.9) * (narrow ? 0.09 : 0.22) * life;
      roll = Math.sin(beat * 1.9) * -0.055 * life;
    } else if (member.move === 'circle') {
      x += Math.cos(beat * 1.1) * (narrow ? 0.15 : 0.42) * life;
      z += Math.sin(beat * 1.1) * 0.55 * life;
      y += (0.12 + Math.sin(beat * 2.2) * 0.09) * life;
      face = clamp(-Math.sin(beat * 1.1) * 4 + 0.5) * 2 - 1;
    } else {
      yaw = Math.sin(beat * 0.7) * 0.14 * life;
    }

    // Seven ways in, each already moving and settling on a long tail.
    let pitch = 0;
    switch (member.enter) {
      case 'walk': x += side * away * 3.2; z += away * 0.6; break;
      case 'drop': y += away * 4.6; roll += away * side * 0.5; break;
      case 'stand': pitch = -away * Math.PI * 0.49; break;
      case 'arc': x += side * away * 2.4; y += Math.sin(p * Math.PI) * 1.4; z += away * 5; roll += away * side * 0.8; break;
      case 'roll': x -= side * away * 2.2; roll += side * away * Math.PI * 2; y += away * 0.3; break;
      case 'spin': yaw += away * Math.PI * 3; y += away * 2.4; break;
      case 'rise': y -= away * (h * scale + (member.place === 'floor' ? 0.1 : 0.6)); break;
    }

    const visible = raw > 0;
    mesh.visible = visible;
    const hang = member.place === 'hang';
    const centre = member.enter === 'roll' ? away : 0;
    deform(actor, t, life * (0.35 + 0.65 * p));
    mesh.position.set(x + Math.sin(roll) * h * scale * 0.5 * centre, y + (1 - Math.cos(roll)) * h * scale * 0.5 * centre, z);
    squashX = Math.abs(face) < 0.06 ? 0.06 * Math.sign(face || 1) : face;
    mesh.scale.set(scale * squashX, scale, 1);
    mesh.rotation.set(pitch, yaw, roll);

    // Their shadow leaves the floor with them.
    const ground = member.place === 'ledge' ? 1.805 : 0.012;
    const lift = Math.max(0, y - ground);
    shadow.visible = visible && member.place !== 'plinth';
    shadow.position.set(x, ground + 0.004 * (index % 3), z);
    shadow.scale.setScalar(scale * clamp(1 - lift * 0.16) * (0.4 + 0.6 * p));
    if (actor.extra) {
      actor.extra.position.set(side * member.x * (narrow ? 0.72 : 1), 0.25 - (1 - glide(span(s, delay - 0.4, delay + 0.4))) * 0.6, member.z);
      actor.extra.scale.set(scale, 1, scale);
    }
    if (actor.string) {
      actor.string.visible = visible;
      actor.string.position.set(mesh.position.x, y + h * scale * 0.96 + 3, z - 0.02);
      actor.string.rotation.z = roll * 0.35;
    }
    return { x: mesh.position.x, y: mesh.position.y, w: w * scale };
  }

  /** The whole frame from two clocks: s is where the story is, t is the cast's own time. */
  function paint(s: number, t: number, life = 1) {
    // Once the poster is open and the camera has gone through, the hall lies back down (the entrance in reverse) and the sky turns mat-blue,
    // so the mat fills the view and no wall stands between the camera and what is inside.
    const fold = smooth(span(s, 16.6, 18.0));
    const retract = smooth(span(s, 17.2, 18.4));
    const roll = glide(span(s, 0.25, 1.7)) * (1 - retract);
    floor.scale.y = Math.max(0.001, roll);
    floorMap.repeat.y = 28 * Math.max(0.001, roll);
    floor.visible = roll > 0.002;
    sky.set(SKY).lerp(matBlue, smooth(span(s, 16.4, 17.8)));
    renderer.setClearColor(sky);
    sides.forEach(({ wall, side }, i) => {
      const up = glide(span(s, 0.7 + i * 0.12, 2.1 + i * 0.12)) * (1 - fold);
      wall.visible = up > 0.002;
      wall.rotation.x = -(1 - up) * Math.PI * 0.495;
      wall.rotation.y = -side * Math.PI / 2;
    });
    end.rotation.x = fold * Math.PI * 0.495; // tips back into the hall, away from the mat
    end.visible = s > 1.6 && fold < 0.999;
    sunlight.forEach(({ patch, i }) => patch.position.set(Math.sin(t * 0.12 + i * 2) * 7 + (i - 2) * 5, -0.02 + i * 0.001, -54 + Math.cos(t * 0.09 + i) * 6));

    actors.forEach((actor, index) => actorAt(actor, index, s, t, life));

    const open = smooth(span(s, 14.7, 16.4));
    leaf.scale.setScalar(posterScale());
    leaf.position.x = -posterW * posterScale() / 2;
    leaf.rotation.y = open * Math.PI * 0.62;

    const unfold = glide(span(s, 17.1, 18.5));
    guideFold.rotation.y = -(1 - unfold) * Math.PI * 0.985;
    guideFold.position.z = 0.02 * (1 - unfold) + 0.002;

    const turn = smooth(span(s, 21.2, 22.5));
    const position = curl.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const along = curlBase[i * 3] / bookW;
      const angle = turn * Math.PI * 0.97;
      const bend = Math.sin(turn * Math.PI) * 0.9 * along;
      position.setXYZ(i,
        Math.cos(angle - bend * 0.5) * curlBase[i * 3],
        curlBase[i * 3 + 1],
        Math.sin(angle - bend * 0.5) * curlBase[i * 3] + 0.001);
    }
    position.needsUpdate = true;
    curl.computeBoundingSphere();

    frame(s);
    renderer.render(scene, camera);
  }

  /** Test hook: where every figure is drawn right now, including its moving limbs. */
  function pose() {
    return actors.map(({ member, mesh, geometry }) => {
      const a = geometry.attributes.position.array as Float32Array;
      let limbs = 0;
      for (let i = 0; i < a.length; i += 3) limbs += a[i] * ((i % 11) + 1) + a[i + 1] * ((i % 7) + 1);
      const p = mesh.position.clone().project(camera);
      return {
        name: member.name, visible: mesh.visible,
        key: [mesh.position.x, mesh.position.y, mesh.rotation.y, mesh.rotation.z, mesh.scale.x, limbs / 100].map((v) => v.toFixed(3)).join(','),
        onScreen: p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.1,
        distance: camera.position.distanceTo(mesh.position),
      };
    });
  }

  resize();
  return { paint, resize, pose, poster, count: actors.length };
}
