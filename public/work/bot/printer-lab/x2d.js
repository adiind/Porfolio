// Bambu Lab X2D + AMS 2 Pro + angled hotend wall light with glowing braided LED rope.
// Hybrid architecture:
//   - Precision beveled hard-surface meshes from headless Blender (assets/x2d-parts.glb)
//   - Photo-rectified backlit stencil display mask (assets/display-mask.png) & studio drywall grain (assets/wall-grain.png)
//   - Analytical continuous polyline rope-light illumination shader injected into the studio wall (zero circular hotspots)
//   - Real Three.js lights for AMS top / printer shoulder / nozzle bounce / cool-white chamber interior
// Scale: 1 unit = 1 cm. Group sits on y = 0.

// Minimal zero-dependency glTF 2.0 binary (.glb) geometry loader (positions, normals, UVs, indices)
async function loadGlbGeometries(THREE, url) {
  const buf = await fetch(url).then((r) => {
    if (!r.ok) throw new Error(`Failed to fetch ${url}: ${r.status}`);
    return r.arrayBuffer();
  });
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('Invalid GLB header');

  let offset = 12;
  let gltf = null;
  let binStart = 0;
  while (offset < buf.byteLength) {
    const chunkLen = dv.getUint32(offset, true);
    const chunkType = dv.getUint32(offset + 4, true);
    offset += 8;
    if (chunkType === 0x4e4f534a) {
      gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, offset, chunkLen)));
    } else if (chunkType === 0x004e4942) {
      binStart = offset;
    }
    offset += chunkLen;
  }

  const COMP_TYPES = {
    5120: Int8Array,
    5121: Uint8Array,
    5122: Int16Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array,
  };
  const TYPE_COUNTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

  function readAccessor(idx) {
    const acc = gltf.accessors[idx];
    const bv = gltf.bufferViews[acc.bufferView];
    const Ctor = COMP_TYPES[acc.componentType];
    const itemSize = TYPE_COUNTS[acc.type];
    const byteOffset = binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const count = acc.count;
    const stride = bv.byteStride || 0;
    let array;
    if (!stride || stride === itemSize * Ctor.BYTES_PER_ELEMENT) {
      array = new Ctor(buf, byteOffset, count * itemSize).slice();
    } else {
      array = new Ctor(count * itemSize);
      const bpe = Ctor.BYTES_PER_ELEMENT;
      for (let i = 0; i < count; i++) {
        const src = new Ctor(buf, byteOffset + i * stride, itemSize);
        array.set(src, i * itemSize);
      }
    }
    return { array, itemSize };
  }

  const out = {};
  const nodes = gltf.nodes || [];
  for (const node of nodes) {
    if (node.mesh == null) continue;
    const meshDef = gltf.meshes[node.mesh];
    const prim = meshDef.primitives[0];
    const geo = new THREE.BufferGeometry();
    const pos = readAccessor(prim.attributes.POSITION);
    geo.setAttribute('position', new THREE.BufferAttribute(pos.array, pos.itemSize));
    if (prim.attributes.NORMAL != null) {
      const nrm = readAccessor(prim.attributes.NORMAL);
      geo.setAttribute('normal', new THREE.BufferAttribute(nrm.array, nrm.itemSize));
    }
    if (prim.attributes.TEXCOORD_0 != null) {
      const uv = readAccessor(prim.attributes.TEXCOORD_0);
      geo.setAttribute('uv', new THREE.BufferAttribute(uv.array, uv.itemSize));
    }
    if (prim.indices != null) {
      const ind = readAccessor(prim.indices);
      geo.setIndex(new THREE.BufferAttribute(ind.array, 1));
    }
    if (node.translation || node.rotation || node.scale) {
      const m = new THREE.Matrix4();
      const t = node.translation ? new THREE.Vector3(...node.translation) : new THREE.Vector3();
      const q = node.rotation ? new THREE.Quaternion(...node.rotation) : new THREE.Quaternion();
      const s = node.scale ? new THREE.Vector3(...node.scale) : new THREE.Vector3(1, 1, 1);
      m.compose(t, q, s);
      geo.applyMatrix4(m);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.computeBoundingSphere();
    out[node.name || meshDef.name] = geo;
  }
  return out;
}

export function buildPrinterPair(THREE, { RoundedBoxGeometry }) {
  const group = new THREE.Group();
  group.name = 'x2d-printer-pair';

  const assetUrl = (rel) => new URL(rel, import.meta.url).href;

  // ---------------- deterministic PRNG & CanvasTexture helpers ----------------
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909);
      return (s >>>= 0) / 4294967296;
    };
  }

  function makeTex(w, h, draw, { srgb = true, repeat = [1, 1], clamp = false, aniso = 8 } = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = aniso;
    return t;
  }

  function speckle(g, w, h, count, alpha, seed, size = 1.3) {
    const r = rng(seed);
    for (let i = 0; i < count; i++) {
      g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${alpha * r()})` : `rgba(0,0,0,${alpha * r()})`;
      g.fillRect(r() * w, r() * h, size, size);
    }
  }

  function roundedRectPath(w, h, r) {
    const s = new THREE.Shape();
    const hw = w / 2, hh = h / 2;
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return s;
  }

  function roundedRectHole(cx, cy, w, h, r) {
    const p = new THREE.Path();
    const hw = w / 2, hh = h / 2;
    p.moveTo(cx - hw + r, cy - hh);
    p.lineTo(cx + hw - r, cy - hh);
    p.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + r);
    p.lineTo(cx + hw, cy + hh - r);
    p.quadraticCurveTo(cx + hw, cy + hh, cx + hw - r, cy + hh);
    p.lineTo(cx - hw + r, cy + hh);
    p.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - r);
    p.lineTo(cx - hw, cy - hh + r);
    p.quadraticCurveTo(cx - hw, cy - hh, cx - hw + r, cy - hh);
    return p;
  }

  function castRec(mesh, cast = true, rec = true) {
    mesh.castShadow = cast;
    mesh.receiveShadow = rec;
    return mesh;
  }

  // ---------------- procedural & photo-derived textures ----------------
  // Fine bead-blasted matte powder-coat charcoal bump (matched to ref/printer-and-light-3q.jpg)
  const chassisBump = makeTex(512, 512, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    const r = rng(101);
    for (let i = 0; i < 9000; i++) {
      const x = r() * w, y = r() * h, rad = 0.7 + r() * 1.6;
      const v = r() > 0.5 ? 255 : 0;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(${v},${v},${v},0.16)`);
      gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    speckle(g, w, h, 11000, 0.08, 102, 1);
  }, { srgb: false, repeat: [2, 2] });

  // Deep matte charcoal albedo with subtle tactile tonal variation
  const chassisMap = makeTex(512, 512, (g, w, h) => {
    g.fillStyle = '#2a2c30'; // matte charcoal, lifted so the powder-coat texture reads (Adi: lost the matte texture)
    g.fillRect(0, 0, w, h);
    const r = rng(103);
    for (let i = 0; i < 42; i++) {
      const x = r() * w, y = r() * h, rad = 35 + r() * 80;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    speckle(g, w, h, 16000, 0.06, 104, 1.1);
  }, { repeat: [2, 2] });

  const chassisRough = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b4b4b6'; // ~0.71 base matte roughness
    g.fillRect(0, 0, w, h);
    const r = rng(105);
    for (let i = 0; i < 32; i++) {
      const x = r() * w, y = r() * h, rad = 18 + r() * 50;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)');
      gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    speckle(g, w, h, 3500, 0.05, 106, 1);
  }, { srgb: false, repeat: [2, 2] });

  // Calibrated matte off-white architectural studio wall (clean matte off-white; comb shadows & coral glow stay rich!)
  const wallMap = makeTex(512, 1024, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#b3b6b3');
    bg.addColorStop(0.55, '#aeb1ae');
    bg.addColorStop(1, '#a3a6a3');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const r = rng(202);
    for (let i = 0; i < 65; i++) {
      const x = r() * w, y = r() * h, rad = 45 + r() * 95;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() > 0.5 ? 'rgba(255,255,255,0.022)' : 'rgba(30,34,38,0.022)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    speckle(g, w, h, 8000, 0.016, 203, 1.2);
  }, { clamp: true });

  // Soft isotropic matte studio drywall stipple (zero tiling stripes at close-up!)
  const wallGrainTex = makeTex(512, 512, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    const r = rng(209);
    for (let i = 0; i < 6200; i++) {
      const x = r() * w, y = r() * h, rad = 1.0 + r() * 2.8;
      const v = r() > 0.5 ? 255 : 0;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(${v},${v},${v},0.10)`);
      gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    speckle(g, w, h, 7000, 0.04, 210, 1.1);
  }, { srgb: false, repeat: [3, 5] });
  const texLoader = new THREE.TextureLoader();

  // Subtle molded interior chamber floor texture (matte dark slate-grey with recessed perimeter channel)
  const chamberFloorTex = makeTex(512, 512, (g, w, h) => {
    g.fillStyle = '#2d323b';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(14,17,22,0.62)';
    g.lineWidth = 10;
    g.strokeRect(28, 28, w - 56, h - 56);
    g.strokeStyle = 'rgba(110,124,142,0.16)';
    g.lineWidth = 3;
    g.strokeRect(36, 36, w - 72, h - 72);
    // Molded center floor rib lines
    g.fillStyle = 'rgba(16,20,26,0.38)';
    for (let i = 0; i < 5; i++) {
      g.fillRect(88 + i * 82, 82, 10, h - 164);
    }
    speckle(g, w, h, 6500, 0.04, 217, 1.2);
  }, { clamp: true });

  // Textured PEI build plate
  const peiMap = makeTex(512, 512, (g, w, h) => {
    g.fillStyle = '#23221f';
    g.fillRect(0, 0, w, h);
    const r = rng(301);
    for (let i = 0; i < 16000; i++) {
      const bright = r() > 0.45;
      g.fillStyle = bright
        ? `rgba(170,150,100,${0.06 + r() * 0.10})`
        : `rgba(10,10,12,${0.12 + r() * 0.16})`;
      g.fillRect(r() * w, r() * h, 1.6, 1.6);
    }
    g.strokeStyle = 'rgba(225,228,232,0.34)';
    g.lineWidth = 3;
    g.strokeRect(24, 24, w - 48, h - 48);
    g.fillStyle = 'rgba(235,235,235,0.42)';
    g.font = '600 16px "Geist", system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('Bambu Textured PEI Plate', w / 2, h - 34);
  }, { clamp: true });

  const peiBump = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 14000, 0.35, 302, 1.5);
  }, { srgb: false, repeat: [3, 3] });

  // Inner walls: lit near the light bar at the top, fading to almost black at the floor (photo)
  const chamberFadeTex = makeTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, '#8a8a8a'); gr.addColorStop(0.55, '#262626'); gr.addColorStop(1, '#0a0a0a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { clamp: true });

  // Fan face: fine concentric grille rings and seven swept blades, for a bump map
  const fanGrilleTex = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    g.strokeStyle = '#3a3a3a'; g.lineWidth = 3;
    for (let r = 46; r < 126; r += 11) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = '#b4b4b4'; g.lineWidth = 5;
    for (let k = 0; k < 7; k++) {
      const a0 = k / 7 * Math.PI * 2;
      g.beginPath();
      for (let t = 0; t <= 1.001; t += 0.05) {
        const r = 40 + t * 84, a = a0 + t * 0.9;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        t === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
  }, { srgb: false, clamp: true });

  // Helical lead screw thread bump
  const threadBump = makeTex(128, 256, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#dcdcdc';
    g.lineWidth = 3;
    for (let y = -h; y < h * 2; y += 8) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 10); g.stroke();
    }
    g.strokeStyle = '#2a2a2a';
    g.lineWidth = 2;
    for (let y = -h + 4; y < h * 2; y += 8) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 10); g.stroke();
    }
  }, { srgb: false, repeat: [1, 14] });

  // Filament spool circumferential strand bump
  const filamentBump = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      g.fillStyle = '#c8c8c8'; g.fillRect(0, y, w, 2);
      g.fillStyle = '#404040'; g.fillRect(0, y + 2, w, 1.5);
    }
  }, { srgb: false, repeat: [1, 6] });

  // Fine FDM horizontal layer-line bump for the modest 3D-printed part on the bed
  const layerBump = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = '#a4a4a4'; g.fillRect(0, y, w, 1.5);
      g.fillStyle = '#5c5c5c'; g.fillRect(0, y + 1.5, w, 1.5);
    }
  }, { srgb: false, repeat: [1, 8] });

  // Transparent laser-etched front bezel decal: "Bambu Lab  X2D" (subtle tone-on-tone matching crop-3q-header.jpg)
  const headerDecalTex = makeTex(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(132,138,148,0.44)';
    g.textBaseline = 'middle';
    const bx = 46, by = h * 0.54;
    // Tiny Bambu stem mark
    g.fillRect(bx, by - 12, 5, 12);
    g.fillRect(bx, by + 2, 5, 10);
    g.fillRect(bx + 7, by - 12, 5, 9);
    g.fillRect(bx + 7, by - 1, 5, 13);
    g.font = '600 20px "Geist", system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText('Bambu', bx + 18, by - 8);
    g.fillText('Lab', bx + 18, by + 10);
    g.font = '700 44px "Geist", system-ui, sans-serif';
    g.fillText('X2D', bx + 94, by + 3);
  }, { clamp: true });

  // Honeycomb hex-mesh texture for the dark-grey 3D-printed Bambu Lab door handle (crop-3q-handle.jpg!)
  const handleHexTex = makeTex(512, 160, (g, w, h) => {
    g.fillStyle = '#4c4f54';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2400, 0.08, 411, 1.3);
    // Draw authentic honeycomb hex recesses along handle paddle
    g.fillStyle = '#181a1d';
    const r = 13, dx = r * 1.78, dy = r * 1.54;
    for (let row = -1; row < 8; row++) {
      for (let col = -1; col < 24; col++) {
        const cx = col * dx + (row % 2 ? dx * 0.5 : 0);
        const cy = row * dy;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + Math.PI / 6;
          const px = cx + Math.cos(a) * (r * 0.72);
          const py = cy + Math.sin(a) * (r * 0.72);
          k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
        }
        g.closePath();
        g.fill();
      }
    }
    // Outer solid border rim
    g.strokeStyle = '#52555a';
    g.lineWidth = 14;
    g.strokeRect(0, 0, w, h);
  }, { repeat: [1, 1] });

  // White/silver "Bambu Lab" oval pill badge on door handle (crop-3q-handle.jpg)
  const handleBadgeTex = makeTex(256, 96, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#dde0e3');
    gr.addColorStop(0.5, '#eceef0');
    gr.addColorStop(1, '#c8ccd0');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2d3035';
    g.font = '600 34px "Geist", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Bambu Lab', w / 2, h / 2 + 1);
  }, { clamp: true });

  // AMS 2 Pro front smoked acrylic window with crisp white silkscreen (crop-front-left.jpg & crop-3q-header.jpg)
  const amsFrontTex = makeTex(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const edge = g.createLinearGradient(0, 0, 0, h);
    edge.addColorStop(0, 'rgba(8,10,14,0.82)');
    edge.addColorStop(0.18, 'rgba(10,12,16,0.58)');
    edge.addColorStop(0.84, 'rgba(10,12,16,0.62)');
    edge.addColorStop(1, 'rgba(6,8,12,0.88)');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    // Subtle vertical glossy reflection streak on right third (matches crop-front-left.jpg)
    const refl = g.createLinearGradient(w * 0.56, 0, w * 0.94, 0);
    refl.addColorStop(0, 'rgba(255,255,255,0)');
    refl.addColorStop(0.35, 'rgba(215,226,240,0.11)');
    refl.addColorStop(0.75, 'rgba(215,226,240,0.08)');
    refl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = refl;
    g.fillRect(w * 0.56, 12, w * 0.38, h - 24);

    // Crisp white silkscreen: Bambu Lab + AMS 2 PRO
    const x0 = w * 0.58, y0 = h * 0.25;
    g.fillStyle = 'rgba(242,245,250,0.92)';
    g.fillRect(x0, y0 - 13, 5, 13);
    g.fillRect(x0, y0 + 2, 5, 9);
    g.fillRect(x0 + 7, y0 - 13, 5, 9);
    g.fillRect(x0 + 7, y0 - 2, 5, 13);
    g.font = '600 18px "Geist", system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText('Bambu', x0 + 18, y0 - 7);
    g.fillText('Lab', x0 + 18, y0 + 9);
    g.font = '700 42px "Geist", system-ui, sans-serif';
    g.fillText('AMS 2', x0 + 84, y0 + 2);
    g.strokeStyle = 'rgba(242,245,250,0.86)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.roundRect(x0 + 224, y0 - 13, 50, 24, 5);
    g.stroke();
    g.font = '700 15px "Geist", system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('PRO', x0 + 249, y0 + 0.5);
  }, { clamp: true });

  // Yellow hot-surface warning sticker inside upper-left chamber (crop-front-left.jpg)
  const warnTex = makeTex(128, 128, (g, w, h) => {
    g.fillStyle = '#191b1f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e4bc28';
    g.beginPath();
    g.moveTo(w / 2, 16); g.lineTo(w - 16, h - 18); g.lineTo(16, h - 18); g.closePath();
    g.fill();
    g.strokeStyle = '#141414'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#141414';
    g.fillRect(w / 2 - 5, 48, 10, 34);
    g.beginPath(); g.arc(w / 2, 95, 6, 0, Math.PI * 2); g.fill();
  }, { clamp: true });

  // Subtle matte 3D-printed / bead-blasted heatsink micro-grain bump
  const heatsinkBump = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
      g.fillRect(0, y, w, 1.4);
    }
    speckle(g, w, h, 3500, 0.06, 501, 1);
  }, { srgb: false, repeat: [2, 2] });

  // 3D-printed top surface for the hotend light: fine 45-degree extrusion lines + grain (ref/light-closeup.jpg)
  const printedBump = makeTex(512, 512, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(Math.PI / 4);
    for (let y = -h; y < h; y += 4) {
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(-w, y, 2 * w, 1.6);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(-w, y + 2, 2 * w, 1.2);
    }
    g.restore();
    speckle(g, w, h, 9000, 0.12, 733, 1.2);
  }, { srgb: false, repeat: [3, 3] });

  // Braided mesh sleeve over the LED rope: two sets of diagonal threads, over-under
  const weaveTex = makeTex(64, 64, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = 0.5 + 0.5 * Math.cos(2 * Math.PI * (x + y) / 16);
        const b = 0.5 + 0.5 * Math.cos(2 * Math.PI * (x - y) / 16);
        const over = (Math.floor((x + y) / 16) + Math.floor((x - y + 64) / 16)) % 2 === 0;
        const t1 = Math.pow(a, 2.2) * (over ? 1 : 0.78);
        const t2 = Math.pow(b, 2.2) * (over ? 0.78 : 1);
        const v = Math.min(1, Math.max(t1, t2) * 1.25);
        const i = (y * w + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(v * 255);
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false });

  // Soft clear smoked-glass reflection sheen texture (subtle studio skylight reflection, transparent interior!)
  const glassReflTex = makeTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // Light even smoke tint so you clearly see the lit chamber through the door
    // Smoke is light over the lit top band and heavy over the dark lower half (photo)
    const sm = g.createLinearGradient(0, 0, 0, h);
    sm.addColorStop(0, 'rgba(6,7,9,0.12)'); sm.addColorStop(0.3, 'rgba(6,7,9,0.18)');
    sm.addColorStop(0.45, 'rgba(6,7,9,0.62)'); sm.addColorStop(1, 'rgba(6,7,9,0.8)');
    g.fillStyle = sm;
    g.fillRect(0, 0, w, h);
    // Soft diagonal skylight reflection across upper-right quadrant
    const gr = g.createLinearGradient(w * 0.12, 0, w * 0.92, h * 0.88);
    gr.addColorStop(0, 'rgba(212,212,212,0.012)');
    gr.addColorStop(0.28, 'rgba(232,232,232,0.096)');
    gr.addColorStop(0.42, 'rgba(243,243,243,0.144)');
    gr.addColorStop(0.56, 'rgba(196,196,196,0.036)');
    gr.addColorStop(1, 'rgba(24,24,24,0.0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // Secondary softer lower diagonal reflection band
    const gr2 = g.createLinearGradient(0, h * 0.45, w * 0.72, h);
    gr2.addColorStop(0, 'rgba(222,222,222,0.0)');
    gr2.addColorStop(0.45, 'rgba(229,229,229,0.066)');
    gr2.addColorStop(1, 'rgba(222,222,222,0.0)');
    g.fillStyle = gr2;
    g.fillRect(0, 0, w, h);
    // Crisp delicate specular right edge line
    const er = g.createLinearGradient(w * 0.9, 0, w, 0);
    er.addColorStop(0, 'rgba(255,255,255,0.0)');
    er.addColorStop(0.7, 'rgba(243,243,243,0.132)');
    er.addColorStop(1, 'rgba(255,255,255,0.036)');
    g.fillStyle = er;
    g.fillRect(w * 0.9, 0, w * 0.1, h);
  }, { clamp: true });

  // Photo-rectified backlit stencil display mask ("0.2 | Bambu Lab" from ref/light-closeup.jpg)
  const displayMaskTex = texLoader.load(assetUrl('./assets/display-mask.png'));
  displayMaskTex.colorSpace = THREE.NoColorSpace;
  displayMaskTex.anisotropy = 8;

  // ---------------- analytical continuous rope-light shader uniforms for studio wall ----------------
  const ROPE_SEGS = 16;
  const ropeShaderUniforms = {
    uRopePts: { value: Array.from({ length: ROPE_SEGS + 1 }, () => new THREE.Vector3()) },
    uRopeCols: { value: Array.from({ length: ROPE_SEGS + 1 }, () => new THREE.Color('#ff5a22')) },
    uRopeGain: { value: 1.0 },
  };

  // Matte studio drywall material with analytical polyline illumination from the glowing LED rope!
  // Zero circular hotspots — produces rich velvety coral-to-amber grazing light across the wall.
  const wallFaceMat = new THREE.MeshStandardMaterial({
    map: wallMap,
    bumpMap: wallGrainTex,
    bumpScale: 0.045,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  wallFaceMat.onBeforeCompile = (shader) => {
    shader.uniforms.uRopePts = ropeShaderUniforms.uRopePts;
    shader.uniforms.uRopeCols = ropeShaderUniforms.uRopeCols;
    shader.uniforms.uRopeGain = ropeShaderUniforms.uRopeGain;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWallWorldPos;\nvarying vec3 vWallWorldNorm;'
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWallWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWallWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRopePts[${ROPE_SEGS + 1}];
        uniform vec3 uRopeCols[${ROPE_SEGS + 1}];
        uniform float uRopeGain;
        varying vec3 vWallWorldPos;
        varying vec3 vWallWorldNorm;`
      )
      .replace(
        '#include <dithering_fragment>',
        `// Continuous analytical polyline tube-light scatter on the matte studio wall
        vec3 ropeGlow = vec3(0.0);
        vec3 wn = normalize(vWallWorldNorm);
        for (int i = 0; i < ${ROPE_SEGS}; i++) {
          vec3 a = uRopePts[i];
          vec3 b = uRopePts[i + 1];
          vec3 ab = b - a;
          float segLen = length(ab);
          float h = clamp(dot(vWallWorldPos - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
          vec3 closest = a + ab * h;
          vec3 toLight = closest - vWallWorldPos;
          float dist2 = dot(toLight, toLight);
          float dist = sqrt(dist2 + 0.8);
          // Smooth wall grazing factor + vivid dual-scale photographic halo (bright tight core + wide velvety wash)
          float nz = clamp(dot(wn, toLight / dist) * 0.55 + 0.45, 0.14, 1.0);
          float attenNear = 1.65 / (dist2 + 9.0);
          float attenMid  = 0.72 / (dist2 + 52.0);
          float attenWide = 0.28 / (dist2 + 280.0);
          vec3 segCol = mix(uRopeCols[i], uRopeCols[i + 1], h);
          ropeGlow += segCol * (attenNear + attenMid + attenWide) * segLen * nz;
        }
        vec3 wallWash = ropeGlow * (uRopeGain * 0.42);
        gl_FragColor.rgb += wallWash * diffuseColor.rgb;
        #include <dithering_fragment>`
      );
  };

  // ---------------- shared PBR materials ----------------
  const SOFT = 0.32; // every glow is soft and subtle: rope, wash, display, lights (Adi, 2026-12-16)
  const M = {
    chassis: new THREE.MeshStandardMaterial({
      map: chassisMap,
      roughnessMap: chassisRough,
      bumpMap: chassisBump,
      bumpScale: 0.45,
      roughness: 0.8,
      metalness: 0.05,
      envMapIntensity: 0.6,
    }),
    headerDecal: new THREE.MeshStandardMaterial({
      map: headerDecalTex,
      transparent: true,
      roughness: 0.65,
      metalness: 0.18,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    darkTrim: new THREE.MeshStandardMaterial({
      color: '#14161a',
      roughness: 0.64,
      metalness: 0.1,
      bumpMap: chassisBump,
      bumpScale: 0.21,
      envMapIntensity: 0.4,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: '#111215',
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.2,
    }),
    chamberWall: new THREE.MeshStandardMaterial({
      map: chamberFadeTex,
      color: '#0d0f12',
      roughness: 0.84,
      metalness: 0.04,
      bumpMap: chassisBump,
      bumpScale: 0.21,
      envMapIntensity: 0.0,
    }),
    chamberFloor: new THREE.MeshStandardMaterial({
      map: chamberFloorTex,
      color: '#15171b',
      roughness: 0.84,
      metalness: 0.04,
      bumpMap: chassisBump,
      bumpScale: 0.18,
      envMapIntensity: 0.0,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: '#b0b8c2',
      roughness: 0.28,
      metalness: 0.86,
      envMapIntensity: 0.82,
    }),
    leadScrew: new THREE.MeshStandardMaterial({
      color: '#9fa7b2',
      roughness: 0.34,
      metalness: 0.82,
      bumpMap: threadBump,
      bumpScale: 0.16,
      envMapIntensity: 0.76,
    }),
    carbonRod: new THREE.MeshStandardMaterial({
      color: '#282b30',
      roughness: 0.32,
      metalness: 0.32,
      envMapIntensity: 0.6,
    }),
    // Authentic lighter satin cool-grey Bambu X2D toolhead shroud (crop-front-left.jpg!)
    toolhead: new THREE.MeshStandardMaterial({
      color: '#7c828b',
      roughness: 0.56,
      metalness: 0.16,
      bumpMap: chassisBump,
      bumpScale: 0.18,
      envMapIntensity: 0.62,
    }),
    toolRing: new THREE.MeshStandardMaterial({
      color: '#cfd5dc',
      roughness: 0.26,
      metalness: 0.8,
      envMapIntensity: 0.95,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: '#c89e48',
      roughness: 0.32,
      metalness: 0.86,
    }),
    pei: new THREE.MeshStandardMaterial({
      map: peiMap,
      bumpMap: peiBump,
      bumpScale: 0.1,
      roughness: 0.64,
      metalness: 0.24,
      envMapIntensity: 0.55,
    }),
    // Clear smoked glass door: clearly see lit chamber from top to floor with refined smoked tint & soft reflections!
    smokedGlass: new THREE.MeshPhysicalMaterial({
      color: '#0b0c0e',
      map: glassReflTex,
      roughness: 0.22,
      metalness: 0.02,
      clearcoat: 0.3,
      clearcoatRoughness: 0.3,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      envMapIntensity: 0.35,
    }),
    sideGlass: new THREE.MeshPhysicalMaterial({
      color: '#0e1620',
      roughness: 0.07,
      metalness: 0.0,
      clearcoat: 0.75,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.20,
      depthWrite: false,
      envMapIntensity: 0.72,
    }),
    // Deeply smoked glossy charcoal polycarbonate AMS 2 Pro arched lid
    amsGlass: new THREE.MeshPhysicalMaterial({
      color: '#040609',
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 0.15,
      clearcoatRoughness: 0.45,
      transparent: true,
      opacity: 0.80,
      depthWrite: false,
      side: THREE.FrontSide,
      envMapIntensity: 0.18,
    }),
    fritBlack: new THREE.MeshStandardMaterial({
      color: '#0a0b0e',
      roughness: 0.28,
      metalness: 0.08,
      envMapIntensity: 0.55,
    }),
    handleHex: new THREE.MeshStandardMaterial({
      map: handleHexTex,
      bumpMap: handleHexTex,
      bumpScale: 0.12,
      roughness: 0.68,
      metalness: 0.08,
      envMapIntensity: 0.45,
    }),
    handleBadge: new THREE.MeshStandardMaterial({
      map: handleBadgeTex,
      roughness: 0.34,
      metalness: 0.32,
      envMapIntensity: 0.7,
    }),
    amsBase: new THREE.MeshStandardMaterial({
      map: chassisMap,
      color: '#9a9da2',
      bumpMap: chassisBump,
      bumpScale: 0.36,
      roughness: 0.66,
      metalness: 0.12,
      envMapIntensity: 0.45,
    }),
    wallFace: wallFaceMat,
    wallEdge: new THREE.MeshStandardMaterial({
      color: '#aaadaa',
      bumpMap: wallGrainTex,
      bumpScale: 0.03,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.14,
    }),
    wallPlinth: new THREE.MeshStandardMaterial({
      color: '#181a1f',
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: 0.28,
    }),
    // Deep velvety matte-satin jet black heatsink (matched to ref/light-closeup.jpg!)
    heatsink: new THREE.MeshStandardMaterial({
      color: '#27282b',
      bumpMap: printedBump,
      bumpScale: 0.35,
      roughness: 0.74,
      metalness: 0.0,
      envMapIntensity: 0.45,
    }),
    // Authentic matte medium-dark neutral grey neck (ref/light-closeup.jpg!)
    neckGrey: new THREE.MeshStandardMaterial({
      color: '#6f7377',
      bumpMap: printedBump,
      bumpScale: 0.25,
      roughness: 0.8,
      metalness: 0.0,
      envMapIntensity: 0.35,
    }),
    nozzleCollar: new THREE.MeshStandardMaterial({
      color: '#3a3e43',
      bumpMap: heatsinkBump,
      bumpScale: 0.035,
      roughness: 0.70,
      metalness: 0.10,
      envMapIntensity: 0.30,
    }),
    // Modest real matte PLA filament (rich matte terracotta clay PLA — grounded, zero glare!)
    printPart: new THREE.MeshStandardMaterial({
      color: '#934834',
      roughness: 0.72,
      metalness: 0.0,
      bumpMap: layerBump,
      bumpScale: 0.055,
      envMapIntensity: 0.24,
    }),
  };

  // ============================================================================
  // 1. ARCHITECTURAL MATTE OFF-WHITE STUDIO WALL SECTION (thin dark base, no tan edge)
  // ============================================================================
  const WALL_Z = -31.5; // ~9.75 cm behind printer rear (z = -21.75)
  const WALL_W = 112;
  const WALL_H = 158;
  const WALL_X = 16; // wall runs further right than the printer, to hold the decal
  const WALL_D = 4.2;
  const BASE_H = 2.2;

  const wallGroup = new THREE.Group();
  wallGroup.name = 'studio-wall';
  wallGroup.position.x = WALL_X;
  group.add(wallGroup);

  // Thin dark architectural base plinth sitting cleanly on y = 0
  const wallBase = castRec(
    new THREE.Mesh(new RoundedBoxGeometry(WALL_W + 0.2, BASE_H, WALL_D + 0.35, 2, 0.12), M.wallPlinth),
    true, true,
  );
  wallBase.position.set(0, BASE_H / 2, WALL_Z - WALL_D / 2 + 0.05);
  wallGroup.add(wallBase);

  // Clean monolithic matte off-white architectural wall slab (sides, top & back match drywall cleanly!)
  const wallSlab = castRec(
    new THREE.Mesh(new RoundedBoxGeometry(WALL_W, WALL_H - BASE_H, WALL_D, 2, 0.2), M.wallEdge),
    true, true,
  );
  wallSlab.position.set(0, BASE_H + (WALL_H - BASE_H) / 2, WALL_Z - WALL_D / 2 - 0.03);
  wallGroup.add(wallSlab);

  // Studio matte off-white painted drywall front face with analytical rope-glow shader (seamless edge-to-edge!)
  const wallFront = castRec(
    new THREE.Mesh(new THREE.PlaneGeometry(WALL_W - 0.24, WALL_H - BASE_H - 0.24), M.wallFace),
    false, true,
  );
  wallFront.position.set(0, BASE_H + (WALL_H - BASE_H) / 2, WALL_Z);
  wallGroup.add(wallFront);

  // Wall decal in Bambu Lab's look: black heavy sans, one green accent, printed straight on the paint
  const decalCanvas = document.createElement('canvas');
  decalCanvas.width = 1024; decalCanvas.height = 768;
  const decalTex = new THREE.CanvasTexture(decalCanvas);
  decalTex.colorSpace = THREE.SRGBColorSpace;
  decalTex.anisotropy = 8;
  let decalStatus = { text: '', dot: '#00ae42' };
  const drawDecal = () => {
    const g = decalCanvas.getContext('2d');
    g.clearRect(0, 0, 1024, 768);
    const ink = '#17181a', green = '#00ae42';
    const font = (w, px) => `${w} ${px}px "Geist", "Helvetica Neue", Arial, sans-serif`;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = green; g.fillRect(40, 64, 12, 300);           // green rule
    g.fillStyle = ink; g.font = font(800, 132);
    g.fillText('PRINTER', 84, 190);
    g.fillText('LED SYNC', 84, 340);
    // green tag
    g.font = font(700, 54);
    const tw = g.measureText('PREVIEW').width;
    g.fillStyle = green;
    g.beginPath(); g.roundRect(84, 384, tw + 56, 80, 12); g.fill();
    g.fillStyle = '#ffffff'; g.fillText('PREVIEW', 112, 442);
    // What the preview is showing right now
    g.fillStyle = '#6b6e72'; g.font = font(600, 44);
    g.fillText('NOW SHOWING', 88, 556);
    g.fillStyle = decalStatus.dot;
    g.beginPath(); g.arc(108, 640, 21, 0, Math.PI * 2); g.fill();
    g.fillStyle = ink;
    let px = 84; g.font = font(700, px);
    while (g.measureText(decalStatus.text).width > 860 && px > 40) { px -= 2; g.font = font(700, px); }
    g.fillText(decalStatus.text, 146, 670);
    decalTex.needsUpdate = true;
  };
  drawDecal();
  if (document.fonts) document.fonts.ready.then(drawDecal);
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(46, 34.5), new THREE.MeshStandardMaterial({
    map: decalTex, transparent: true, roughness: 0.62, metalness: 0, envMapIntensity: 0.3,
    polygonOffset: true, polygonOffsetFactor: -2,
  }));
  decal.position.set(43 - WALL_X, 112.25, WALL_Z + 0.03);
  decal.receiveShadow = true;
  wallGroup.add(decal);

  // ============================================================================
  // 2. BAMBU LAB X2D PRINTER CHASSIS (41.0 x 44.0 x 43.5 cm, sits on y = 0)
  // ============================================================================
  const PW = 41.0, PH = 44.0, PD = 43.5, Y0 = 0.6;

  const printerGroup = new THREE.Group();
  printerGroup.name = 'x2d-printer';
  group.add(printerGroup);

  // 4 matte rubber feet lifting chassis 0.6 cm off y = 0
  const footGeo = new THREE.CylinderGeometry(1.75, 1.9, Y0 + 0.2, 20);
  for (const [fx, fz] of [[-16.0, -17.0], [16.0, -17.0], [-16.0, 17.0], [16.0, 17.0]]) {
    const ft = castRec(new THREE.Mesh(footGeo, M.rubber), true, true);
    ft.position.set(fx, Y0 / 2 + 0.05, fz);
    printerGroup.add(ft);
  }

  // Container for the Blender seamless unibody X2D chassis mesh (attached when GLB finishes)
  const chassisSlot = new THREE.Group();
  printerGroup.add(chassisSlot);

  // Subtle laser-etched "Bambu Lab  X2D" decal on upper-right front header bezel
  const headerDecal = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 3.3), M.headerDecal);
  headerDecal.position.set(11.4, Y0 + PH - 2.9, PD / 2 + 0.03);
  printerGroup.add(headerDecal);

  // Smoked glass top lid sitting flush inside top collar
  const topGlass = new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.34, 35.4), M.sideGlass);
  topGlass.position.set(0, Y0 + PH - 0.3, 0.3);
  topGlass.renderOrder = 3;
  printerGroup.add(topGlass);

  // Left & Right upper side window rubber gasket frames & smoked glass panes
  const WIN_W = 27.4, WIN_H = 9.8, WIN_CY = Y0 + 33.8;
  const winBezelShape = roundedRectPath(WIN_W + 0.65, WIN_H + 0.65, 1.45);
  winBezelShape.holes.push(roundedRectHole(0, 0, WIN_W - 0.25, WIN_H - 0.25, 1.15));
  const winBezelGeo = new THREE.ExtrudeGeometry(winBezelShape, {
    depth: 0.55,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 14,
  });
  const sideGlassGeo = new THREE.ShapeGeometry(roundedRectPath(WIN_W - 0.1, WIN_H - 0.1, 1.2), 14);

  for (const side of [-1, 1]) {
    const wb = castRec(new THREE.Mesh(winBezelGeo, M.rubber), false, true);
    wb.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2;
    wb.position.set(side * (PW / 2 - 0.45), WIN_CY, 0);
    printerGroup.add(wb);

    const sg = new THREE.Mesh(sideGlassGeo, M.sideGlass);
    sg.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2;
    sg.position.set(side * (PW / 2 - 0.22), WIN_CY, 0);
    sg.renderOrder = 4;
    printerGroup.add(sg);
  }

  // Dark recessed inner door surround frame
  const surroundShape = roundedRectPath(34.8, 36.4, 0.6);
  surroundShape.holes.push(roundedRectHole(0, 0, 33.6, 35.4, 0.45));
  const surroundGeo = new THREE.ExtrudeGeometry(surroundShape, { depth: 1.5, bevelEnabled: false, curveSegments: 8 });
  const doorSurround = castRec(new THREE.Mesh(surroundGeo, M.darkTrim), false, true);
  doorSurround.position.set(0, Y0 + 2.2 + 18.2, PD / 2 - 2.0);
  printerGroup.add(doorSurround);

  // ============================================================================
  // 3. PRINTER INTERIOR CHAMBER, GANTRY, TOOLHEAD, MID-HEIGHT BED & LOWER DETAILS
  //    Cool-white lit throughout from gantry down to chamber floor (ZERO black void!)
  // ============================================================================
  const chamber = new THREE.Group();
  chamber.name = 'chamber';
  printerGroup.add(chamber);

  const innerFloor = castRec(new THREE.Mesh(new THREE.BoxGeometry(36.2, 0.6, 38.4), M.chamberFloor), false, true);
  innerFloor.position.set(0, Y0 + 2.6, -0.3);
  chamber.add(innerFloor);

  const innerBack = castRec(new THREE.Mesh(new THREE.BoxGeometry(36.4, 39.4, 1.0), M.chamberWall), false, true);
  innerBack.position.set(0, Y0 + 22.3, -19.0);
  chamber.add(innerBack);

  // Molded cool-grey back wall structural panels, stiffening ribs, carbon filter & purge chute
  const upperBaffle = castRec(
    new THREE.Mesh(new THREE.BoxGeometry(35.6, 11.2, 0.45), new THREE.MeshStandardMaterial({
      color: '#22262c', roughness: 0.72, metalness: 0.12, envMapIntensity: 0.25,
    })),
    false, true,
  );
  upperBaffle.position.set(0, Y0 + 34.8, -18.3);
  chamber.add(upperBaffle);



  const linerMat = M.chamberWall.clone(); linerMat.map = null; linerMat.color.set('#07080a');
  // Lower inner side liners (stop cleanly below side windows at y = 28.8)
  for (const side of [-1, 1]) {
    const liner = castRec(new THREE.Mesh(new THREE.BoxGeometry(0.9, 25.8, 37.2), linerMat), false, true);
    liner.position.set(side * 17.9, Y0 + 15.6, -0.3);
    chamber.add(liner);
  }

  // Upper CoreXY Y-axis polished steel linear rails & structural carriages (visible through side window!)
  const yRailGeo = new THREE.CylinderGeometry(0.46, 0.46, 35.2, 16);
  yRailGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const ry of [34.4, 36.8]) {
      const yr = castRec(new THREE.Mesh(yRailGeo, M.steel), true, true);
      yr.position.set(side * 16.0, Y0 + ry, -0.4);
      chamber.add(yr);
    }
    const beam = castRec(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 35.6), M.darkTrim), true, true);
    beam.position.set(side * 16.6, Y0 + 38.4, -0.4);
    chamber.add(beam);

    for (const pz of [-16.2, 15.2]) {
      const blk = new THREE.Mesh(new RoundedBoxGeometry(2.6, 4.4, 2.8, 2, 0.25), M.darkTrim);
      blk.position.set(side * 15.6, Y0 + 35.8, pz);
      chamber.add(blk);
    }
  }

  // Moving Y-axis gantry bridge (dual chrome + carbon X-rods + bright linear bar + side carriages)
  const gantryY = new THREE.Group();
  gantryY.position.set(0, Y0 + 35.6, 2.4);
  chamber.add(gantryY);

  const xRailMain = castRec(new THREE.Mesh(new THREE.BoxGeometry(32.0, 0.95, 0.85), M.steel), true, true);
  xRailMain.position.set(0, -1.1, 0.6);
  gantryY.add(xRailMain);

  const xRodGeo = new THREE.CylinderGeometry(0.44, 0.44, 32.0, 16);
  xRodGeo.rotateZ(Math.PI / 2);
  for (const ry of [-0.1, 1.35]) {
    const xr = castRec(new THREE.Mesh(xRodGeo, ry > 0 ? M.steel : M.carbonRod), true, true);
    xr.position.set(0, ry, 0.2);
    gantryY.add(xr);
  }
  const xBelt = new THREE.Mesh(new THREE.BoxGeometry(31.6, 0.55, 0.28), M.rubber);
  xBelt.position.set(0, 0.5, -0.65);
  gantryY.add(xBelt);

  for (const side of [-1, 1]) {
    const car = castRec(new THREE.Mesh(new RoundedBoxGeometry(2.5, 4.4, 4.6, 2, 0.28), M.darkTrim), true, true);
    car.position.set(side * 15.8, 0.2, 0);
    gantryY.add(car);
    const carPlate = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 3.2), M.steel);
    carPlate.position.set(side * 17.08, 0.2, 0);
    gantryY.add(carPlate);
  }

  // Toolhead riding on X-axis rods
  const toolhead = new THREE.Group();
  toolhead.position.set(5.4, -0.8, 0.8);
  gantryY.add(toolhead);

  const toolheadSlot = new THREE.Group();
  toolhead.add(toolheadSlot);

  // Big dark round fan filling the top of the head, thin satin rim (ref/two-printers-front.jpg)
  const fanY = 0.95;
  const fanRim = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.13, 12, 64), M.toolRing);
  fanRim.position.set(0, fanY, 3.08);
  toolhead.add(fanRim);
  const fanFace = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.MeshStandardMaterial({
    color: '#16181c', roughness: 0.62, metalness: 0.1, bumpMap: fanGrilleTex, bumpScale: 0.5, envMapIntensity: 0.4,
  }));
  fanFace.position.set(0, fanY, 2.72);
  toolhead.add(fanFace);
  const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.36, 32), new THREE.MeshStandardMaterial({
    color: '#1d2025', roughness: 0.5, metalness: 0.2, envMapIntensity: 0.5,
  }));
  fanHub.rotation.x = Math.PI / 2;
  fanHub.position.set(0, fanY, 2.88);
  toolhead.add(fanHub);
  // Darker lower band of the head, under the fan
  const thBand = new THREE.Mesh(new RoundedBoxGeometry(7.04, 1.9, 6.3, 2, 0.28), new THREE.MeshStandardMaterial({
    color: '#34383e', roughness: 0.6, metalness: 0.14, bumpMap: chassisBump, bumpScale: 0.12, envMapIntensity: 0.45,
  }));
  thBand.position.set(0, -2.78, 0);
  toolhead.add(thBand);

  const thLedMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#ff5a1c',
    emissiveIntensity: 2.6,
    roughness: 0.3,
  });
  const thLed = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.14), thLedMat);
  thLed.position.set(-2.2, -2.6, 3.2);
  toolhead.add(thLed);

  const duct = new THREE.Mesh(new RoundedBoxGeometry(4.8, 1.4, 3.4, 2, 0.28), M.darkTrim);
  duct.position.set(0, -4.2, -0.1);
  toolhead.add(duct);

  const sock = new THREE.Mesh(new RoundedBoxGeometry(1.6, 1.3, 1.6, 2, 0.2), M.rubber);
  sock.position.set(0, -4.65, 0.3);
  toolhead.add(sock);

  const nozzleTip = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.8, 12), M.brass);
  nozzleTip.rotation.x = Math.PI;
  nozzleTip.position.set(0, -5.55, 0.3);
  toolhead.add(nozzleTip);

  // Arched white PTFE tube + subtle cable-chain accent at top of chamber
  const ptfeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(5.2, Y0 + 38.5, 2.4),
    new THREE.Vector3(1.5, Y0 + 41.2, -2.5),
    new THREE.Vector3(-5.0, Y0 + 41.4, -9.0),
    new THREE.Vector3(-6.8, Y0 + 38.6, -17.6),
  ]);
  const ptfeTube = new THREE.Mesh(
    new THREE.TubeGeometry(ptfeCurve, 28, 0.24, 8, false),
    new THREE.MeshStandardMaterial({ color: '#e4e2da', roughness: 0.42 }),
  );
  chamber.add(ptfeTube);

  // Heated Build Plate assembly (sits near the MIDDLE of the chamber with visible under-bed hardware!)
  const bedGroup = new THREE.Group();
  chamber.add(bedGroup);

  const bedFrame = castRec(new THREE.Mesh(new RoundedBoxGeometry(29.8, 1.25, 29.8, 2, 0.25), M.darkTrim), false, true);
  bedFrame.position.set(0, -0.8, 0.4);
  bedGroup.add(bedFrame);

  const peiPlate = castRec(new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.22, 28.4), M.pei), false, true);
  peiPlate.position.set(0, -0.04, 0.4);
  bedGroup.add(peiPlate);

  const peiTab = new THREE.Mesh(new RoundedBoxGeometry(6.6, 0.22, 1.5, 2, 0.08), M.pei);
  peiTab.position.set(0, -0.04, 15.1);
  bedGroup.add(peiTab);

  // Modest 3D print in a real matte filament colour (terracotta clay PLA stepped mechanical housing)
  const printGroup = new THREE.Group();
  printGroup.position.set(1.0, 0.08, 1.8);
  bedGroup.add(printGroup);

  // Failed print: a tangle of loose filament on the bed under the nozzle, with strands
  // still hanging from the nozzle tip. Seeded so it looks the same every load.
  const SPAG_GAP = 5.2; // nozzle tip height above the bed when the print failed
  const spaghetti = new THREE.Group();
  spaghetti.visible = false;
  bedGroup.add(spaghetti);
  {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const cx = 5.4, cz = 3.4; // under the nozzle when the head stops (see update())
    const strandMat = M.printPart;
    for (let k = 0; k < 26; k++) {
      const pts = [];
      let a = rnd() * Math.PI * 2, r = 0.4 + rnd() * 3.2;
      for (let i = 0; i < 9; i++) {
        a += 0.9 + rnd() * 1.6; r = THREE.MathUtils.clamp(r + (rnd() - 0.5) * 1.6, 0.2, 4.0);
        const lift = (1 - r / 4.2) * 2.6 * (0.5 + rnd() * 0.6);
        pts.push(new THREE.Vector3(cx + Math.cos(a) * r, 0.12 + lift, cz + Math.sin(a) * r * 0.85));
      }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.075, 5, false), strandMat);
      tube.castShadow = true;
      spaghetti.add(tube);
    }
    // Strands from the nozzle down into the tangle
    for (let k = 0; k < 5; k++) {
      const a = rnd() * Math.PI * 2;
      const pts = [
        new THREE.Vector3(cx + 0.1 * Math.cos(a), SPAG_GAP - 0.05, cz + 0.1 * Math.sin(a)),
        new THREE.Vector3(cx + 0.6 * Math.cos(a), SPAG_GAP - 1.2 - rnd() * 0.5, cz + 0.6 * Math.sin(a)),
        new THREE.Vector3(cx + (1.0 + rnd()) * Math.cos(a + 1), 2.2 + rnd() * 0.6, cz + (1.0 + rnd()) * Math.sin(a + 1)),
        new THREE.Vector3(cx + (1.6 + rnd()) * Math.cos(a + 2), 1.0, cz + (1.6 + rnd()) * Math.sin(a + 2)),
      ];
      spaghetti.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.07, 5, false), strandMat));
    }
    // A small blob of melted filament stuck on the nozzle
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), strandMat);
    blob.scale.set(1.2, 0.8, 1.1);
    blob.position.set(cx, SPAG_GAP - 0.35, cz);
    spaghetti.add(blob);
  }

  // Compact engineered housing (max height 6.4cm at p=1.0; ~4.7cm at p=0.6 so bed sits cleanly near mid-chamber)
  const printBase = castRec(new THREE.Mesh(new RoundedBoxGeometry(7.6, 2.2, 5.4, 2, 0.24), M.printPart), true, true);
  printBase.position.set(0, 1.1, 0);
  printGroup.add(printBase);
  const printUpper = castRec(new THREE.Mesh(new RoundedBoxGeometry(5.2, 3.4, 4.2, 2, 0.22), M.printPart), true, true);
  printUpper.position.set(-0.6, 3.7, -0.2);
  printGroup.add(printUpper);
  const printBoss = castRec(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 4.4, 24), M.printPart), true, true);
  printBoss.position.set(2.3, 3.6, 0.3);
  printGroup.add(printBoss);
  const printBore = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.2, 20), M.darkTrim);
  printBore.position.set(2.3, 5.78, 0.3);
  printGroup.add(printBore);
  const printRib = castRec(new THREE.Mesh(new RoundedBoxGeometry(1.7, 2.0, 3.2, 2, 0.15), M.printPart), true, true);
  printRib.position.set(-2.2, 5.2, 0.05);
  printGroup.add(printRib);

  // Cool-White Interior LED Light Bars & Calibrated Full-Chamber Illumination (crisp cool-white, zero bloom blowout!)
  const chamberLedMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#e6f3ff',
    emissiveIntensity: 2.6,
    roughness: 0.2,
  });
  const ledStripFront = new THREE.Mesh(new THREE.BoxGeometry(30.5, 0.42, 0.7), chamberLedMat);
  ledStripFront.position.set(0, Y0 + 40.4, 16.8);
  chamber.add(ledStripFront);

  const ledStripLeft = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 26.0), chamberLedMat);
  ledStripLeft.position.set(-16.8, Y0 + 40.4, 0);
  chamber.add(ledStripLeft);

  const ledStripRight = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 26.0), chamberLedMat);
  ledStripRight.position.set(16.8, Y0 + 40.4, 0);
  chamber.add(ledStripRight);

  // Upper cool-white chamber light (positioned near front LED bar to spread evenly without center rail glare!)
  const chamberLight = new THREE.PointLight('#e4f2ff', 300, 30, 2.0); // lights the top of the chamber only; below stays dark, as in the photo
  chamberLight.position.set(0, Y0 + 39.8, 13.0);
  chamber.add(chamberLight);

  // Side window cool-white bounce light
  const chamberSideLight = new THREE.PointLight('#d8ecff', 140, 18, 2.0);
  chamberSideLight.position.set(-13.4, Y0 + 35.0, 0.8);
  chamber.add(chamberSideLight);

  const ledStripSideWin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 25.0), chamberLedMat);
  ledStripSideWin.position.set(-17.1, Y0 + 38.2, 0);
  chamber.add(ledStripSideWin);

  const sideSubRail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, 29.5), M.steel);
  sideSubRail.position.set(-15.5, Y0 + 32.8, -0.2);
  chamber.add(sideSubRail);
  const sideCarriage = new THREE.Mesh(new RoundedBoxGeometry(1.8, 3.6, 5.2, 2, 0.2), M.toolhead);
  sideCarriage.position.set(-15.3, Y0 + 35.0, 2.2);
  chamber.add(sideCarriage);

  // ============================================================================
  // 4. CLEAR SMOKED GLASS FRONT DOOR, THIN BLACK FRIT, 4 SILVER FASTENERS & HANDLE
  // ============================================================================
  const DOOR_W = 34.6, DOOR_H = 36.2;
  const DOOR_Y = Y0 + 2.2 + DOOR_H / 2;
  const DOOR_Z = PD / 2 - 0.25;

  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, DOOR_Y, DOOR_Z);
  printerGroup.add(doorGroup);

  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W - 0.3, DOOR_H - 0.3, 0.34), M.smokedGlass);
  doorGlass.renderOrder = 5;
  doorGroup.add(doorGlass);

  // Thin crisp black ceramic frit perimeter border around clear smoked glass
  const fritShape = roundedRectPath(DOOR_W, DOOR_H, 0.5);
  fritShape.holes.push(roundedRectHole(0, -0.05, DOOR_W - 1.4, DOOR_H - 1.6, 0.32));
  const fritGeo = new THREE.ExtrudeGeometry(fritShape, { depth: 0.38, bevelEnabled: false, curveSegments: 10 });
  const doorFrit = new THREE.Mesh(fritGeo, M.fritBlack);
  doorFrit.position.z = -0.19;
  doorGroup.add(doorFrit);

  // Left door hinge blocks
  for (const hy of [-11.5, 11.5]) {
    const hinge = castRec(new THREE.Mesh(new RoundedBoxGeometry(0.9, 2.7, 0.65, 2, 0.12), M.darkTrim), true, true);
    hinge.position.set(-DOOR_W / 2 - 0.08, hy, 0.1);
    doorGroup.add(hinge);
  }

  // 4 tiny machined silver knurled fasteners (2 top-left + 2 bottom-left)
  const magGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.14, 16);
  magGeo.rotateX(Math.PI / 2);
  for (const my of [-DOOR_H / 2 + 0.72, DOOR_H / 2 - 0.72]) {
    for (const mx of [-14.2, -11.6]) {
      const mag = new THREE.Mesh(magGeo, M.darkTrim); // door magnets: dark, not white dots (round 13)
      mag.position.set(mx, my, 0.22);
      doorGroup.add(mag);
    }
  }

  // Authentic Bambu Lab honeycomb door handle
  const handleGroup = new THREE.Group();
  handleGroup.position.set(DOOR_W / 2 - 1.8, -1.8, 0.32);
  doorGroup.add(handleGroup);

  const handleSlot = new THREE.Group();
  handleGroup.add(handleSlot);

  const handleClamp = castRec(new THREE.Mesh(new RoundedBoxGeometry(1.7, 2.32, 0.72, 2, 0.16), M.rubber), true, true);
  handleClamp.position.set(-1.35, 0, 0.22);
  handleGroup.add(handleClamp);

  const handleStripe = new THREE.Mesh(new RoundedBoxGeometry(0.42, 2.34, 0.78, 2, 0.08), M.steel);
  handleStripe.position.set(-0.42, 0, 0.24);
  handleGroup.add(handleStripe);

  const badgeShape = roundedRectPath(3.2, 1.24, 0.58);
  const badgeGeo = new THREE.ExtrudeGeometry(badgeShape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  {
    const pos = badgeGeo.attributes.position;
    const uv = badgeGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + 1.6) / 3.2, (pos.getY(i) + 0.62) / 1.24);
    }
    uv.needsUpdate = true;
  }
  const handleBadge = new THREE.Mesh(badgeGeo, M.handleBadge);
  handleBadge.position.set(3.25, 0, 0.38);
  handleGroup.add(handleBadge);

  // ============================================================================
  // 5. SMALL DARK FRONT-EDGE SCREEN (top-left of printer front bezel, mostly unlit!)
  // ============================================================================
  const scrCanvas = document.createElement('canvas');
  scrCanvas.width = 512;
  scrCanvas.height = 280;
  const scrCtx = scrCanvas.getContext('2d');
  const scrTex = new THREE.CanvasTexture(scrCanvas);
  scrTex.colorSpace = THREE.SRGBColorSpace;
  scrTex.anisotropy = 8;

  const screenGroup = new THREE.Group();
  // Mounted directly on the printer's top-left front edge (matches ref/printer-and-light-3q.jpg & two-printers-front.jpg!)
  screenGroup.position.set(-10.8, Y0 + PH - 2.1, PD / 2 + 0.44);
  screenGroup.rotation.x = -THREE.MathUtils.degToRad(6);
  printerGroup.add(screenGroup);

  const screenShellSlot = new THREE.Group();
  screenGroup.add(screenShellSlot);

  const scrBracket = castRec(new THREE.Mesh(new RoundedBoxGeometry(4.2, 1.8, 1.2, 2, 0.16), M.darkTrim), true, true);
  scrBracket.position.set(0, -1.2, -0.7);
  screenGroup.add(scrBracket);

  // Deep obsidian anti-glare mostly-unlit panel (stays dark from EVERY angle including front door view!)
  const scrFaceMat = new THREE.MeshPhysicalMaterial({
    map: scrTex,
    emissive: '#ffffff',
    emissiveMap: scrTex,
    emissiveIntensity: 0.08,
    roughness: 0.28,
    metalness: 0.0,
    specularIntensity: 0.14,
    clearcoat: 0.10,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.08,
  });
  const scrFace = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectPath(10.0, 5.2, 0.54), 10), scrFaceMat);
  {
    const pos = scrFace.geometry.attributes.position;
    const uv = scrFace.geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + 5.0) / 10.0, (pos.getY(i) + 2.6) / 5.2);
    }
    uv.needsUpdate = true;
  }
  scrFace.position.z = 0.35;
  screenGroup.add(scrFace);

  // ============================================================================
  // 6. AMS 2 PRO FILAMENT UNIT ON TOP (39.2 x 16.8 x 33.0 cm, sleek & nearly full width!)
  // ============================================================================
  const AMS_W = 39.2, AMS_D = 29.6, AMS_BASE_H = 9.4, AMS_LID_H = 14.3;
  const AMS_Y = Y0 + PH; // 44.6
  const AMS_Z = -3.4;

  const amsGroup = new THREE.Group();
  amsGroup.name = 'ams-2-pro';
  amsGroup.position.set(0, AMS_Y, AMS_Z);
  printerGroup.add(amsGroup);

  const amsBaseSlot = new THREE.Group();
  amsGroup.add(amsBaseSlot);

  // Rubber feet under AMS
  for (const [ax, az] of [[-15.8, -12.6], [15.8, -12.6], [-15.8, 12.6], [15.8, 12.6]]) {
    const af = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.38, 14), M.rubber);
    af.position.set(ax, 0.19, az);
    amsGroup.add(af);
  }

  // Dark upper lip seal bar at seam between AMS base and low arched smoked lid
  const amsRim = castRec(new THREE.Mesh(new RoundedBoxGeometry(AMS_W + 0.15, 0.65, AMS_D + 0.15, 2, 0.22), M.darkTrim), true, true);
  amsRim.position.set(0, AMS_BASE_H + 0.45, 0);
  amsGroup.add(amsRim);

  // Small silver center lid-latch button
  const amsCenterLatch = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.68, 0.52, 2, 0.12), M.steel);
  amsCenterLatch.position.set(0, AMS_BASE_H + 0.52, AMS_D / 2 + 0.1);
  amsGroup.add(amsCenterLatch);

  // Dark smoked acrylic front faceplate with crisp "Bambu Lab AMS 2 PRO" silkscreen
  const amsFrontMat = new THREE.MeshPhysicalMaterial({
    map: amsFrontTex,
    roughness: 0.1,
    metalness: 0.04,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 0.85,
  });
  const amsFrontWin = new THREE.Mesh(new THREE.PlaneGeometry(AMS_W - 2.4, AMS_BASE_H - 1.2), amsFrontMat);
  amsFrontWin.position.set(0, 1.15 + (AMS_BASE_H - 1.5) / 2, AMS_D / 2 - 0.06);
  amsFrontWin.renderOrder = 6;
  amsGroup.add(amsFrontWin);

  const amsInnerBaffle = new THREE.Mesh(new THREE.BoxGeometry(AMS_W - 3.4, AMS_BASE_H - 1.8, 0.6), M.rubber);
  amsInnerBaffle.position.set(0, AMS_BASE_H / 2 + 0.2, AMS_D / 2 - 5.8);
  amsGroup.add(amsInnerBaffle);

  // 4 Filament Feeder Bays + 4 Filament Spools cleanly inside the lower AMS dome (generous headroom, ZERO clipping!)
  const spoolColors = ['#a88326', '#7d211c', '#1c1f25', '#87847d'];
  const flangeGeo = new THREE.CylinderGeometry(9.6, 9.6, 0.24, 48);
  flangeGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(2.8, 2.8, 6.2, 24);
  hubGeo.rotateZ(Math.PI / 2);
  const filGeo = new THREE.CylinderGeometry(8.7, 8.7, 5.5, 48);
  filGeo.rotateZ(Math.PI / 2);

  const amsFeederLeds = [];
  for (let i = 0; i < 4; i++) {
    const sx = -13.2 + i * 8.8;

    const feeder = new THREE.Mesh(new RoundedBoxGeometry(3.8, 5.2, 4.4, 2, 0.45), M.rubber);
    feeder.position.set(sx, 4.8, AMS_D / 2 - 3.8);
    amsGroup.add(feeder);

    const fLedMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: i === 0 ? '#ff3c18' : '#707885',
      emissiveIntensity: i === 0 ? 4.2 : 0.35,
      roughness: 0.25,
    });
    const fLed = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.16), fLedMat);
    fLed.position.set(sx, 6.4, AMS_D / 2 - 1.5);
    amsGroup.add(fLed);
    amsFeederLeds.push(fLedMat);

    const spG = new THREE.Group();
    spG.position.set(sx, AMS_BASE_H + 1.0, -0.3);
    amsGroup.add(spG);

    for (const fx of [-2.95, 2.95]) {
      const fl = castRec(new THREE.Mesh(flangeGeo, M.rubber), true, true);
      fl.position.x = fx;
      spG.add(fl);
    }
    spG.add(new THREE.Mesh(hubGeo, M.rubber));

    const filMat = new THREE.MeshStandardMaterial({
      color: spoolColors[i],
      bumpMap: filamentBump,
      bumpScale: 0.1,
      roughness: 0.56,
      metalness: 0.04,
      envMapIntensity: 0.35,
    });
    spG.add(castRec(new THREE.Mesh(filGeo, filMat), true, true));
  }

  // Container for Blender sculpted AMS_Lid smoked dome
  const amsLidSlot = new THREE.Group();
  amsGroup.add(amsLidSlot);

  // Subtle rear PTFE filament loop from AMS back into printer back
  const rearPtfe = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.0, AMS_Y + 4.2, AMS_Z - AMS_D / 2),
    new THREE.Vector3(-13.8, AMS_Y - 1.0, -24.2),
    new THREE.Vector3(-17.4, AMS_Y - 9.8, -23.6),
    new THREE.Vector3(-10.5, AMS_Y - 13.5, -21.75),
  ]);
  const rearPtfeMesh = new THREE.Mesh(
    new THREE.TubeGeometry(rearPtfe, 28, 0.22, 8, false),
    new THREE.MeshStandardMaterial({ color: '#c4c2ba', roughness: 0.5 }),
  );
  printerGroup.add(rearPtfeMesh);

  // ============================================================================
  // 7. WALL LIGHT — PRECISION BLENDER HOTEND HEATSINK + PHOTO-EXACT "0.2 | Bambu Lab"
  // ============================================================================
  const lightGroup = new THREE.Group();
  lightGroup.name = 'wall-light';
  lightGroup.position.set(2.4, 128.0, WALL_Z);
  lightGroup.rotation.z = -THREE.MathUtils.degToRad(34.5);
  group.add(lightGroup);

  const STANDOFF = 1.45;
  const HS_DEPTH = 5.4;

  // Hidden rear wall mounting spacer behind central spine
  const mountBlock = castRec(
    new THREE.Mesh(new RoundedBoxGeometry(3.4, 15.0, STANDOFF + 0.35, 2, 0.12), M.rubber),
    true, true,
  );
  mountBlock.position.set(0, 1.2, STANDOFF / 2);
  lightGroup.add(mountBlock);

  const lightPartsSlot = new THREE.Group();
  lightGroup.add(lightPartsSlot);

  // Seamless additive backlit stencil "0.2 | Bambu Lab" directly on jet-black spine
  const displayMat = new THREE.MeshBasicMaterial({
    map: displayMaskTex,
    color: new THREE.Color(3.6, 0.24, 0.02),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: true,
  });
  const displayFace = new THREE.Mesh(new THREE.PlaneGeometry(4.15 * 1.22, 12.6 * 1.44), displayMat); // text runs from the neck up past the middle fins, as in the photo
  displayFace.position.set(0, -1.9, STANDOFF + HS_DEPTH + 0.03); // text spans the spine below the top tab (measured)
  displayFace.renderOrder = 8;
  lightGroup.add(displayFace);

  // Subtle display bounce light onto neighboring black fins
  const displayLight = new THREE.PointLight('#ff3008', 12, 16, 2);
  displayLight.position.set(0, -1.6, STANDOFF + HS_DEPTH + 1.4);
  lightGroup.add(displayLight);

  // Exact world coordinates of the stepped nozzle mouth bore
  group.updateMatrixWorld(true);
  const nozzleLocal = new THREE.Vector3(0, -22.25, STANDOFF + HS_DEPTH / 2 - 0.15);
  const nozzleWorld = nozzleLocal.clone();
  lightGroup.localToWorld(nozzleWorld);
  const nozzleDir = new THREE.Vector3(0, -1, 0)
    .applyQuaternion(lightGroup.quaternion)
    .normalize();

  // ============================================================================
  // 8. SMOOTH SILICONE LED ROPE (neck -> AMS top) + ANALYTICAL WALL WASH
  // ============================================================================
  // Single clean convex-left C-arc exiting straight from the grey neck down into the AMS top (zero S-bend!)
  // The tube hangs from the light and drips straight down the wall, past the left side of the
  // printer, to the floor, where it curls forward (ref/printer-and-light-3q.jpg).
  const RX = -29.0, RZ = WALL_Z + 1.1;
  const ropeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(RX - 9.0, 0.9, RZ + 13.0),
    new THREE.Vector3(RX - 3.5, 0.9, RZ + 6.5),
    new THREE.Vector3(RX, 1.6, RZ + 1.2),
    new THREE.Vector3(RX, 6.0, RZ),
    new THREE.Vector3(RX + 0.4, 40.0, RZ),
    new THREE.Vector3(RX + 2.6, 76.0, RZ + 0.2),
    new THREE.Vector3(nozzleWorld.x - 5.5, nozzleWorld.y - 14.0, RZ + 0.8),
    nozzleWorld.clone().addScaledVector(nozzleDir, 2.6),
    nozzleWorld.clone().addScaledVector(nozzleDir, -0.45),
  ], false, 'centripetal', 0.5);
  const ropeInU = 0; // no part of the tube is hidden

  // Populate analytical polyline points for the wall shader
  for (let i = 0; i <= ROPE_SEGS; i++) {
    ropeShaderUniforms.uRopePts.value[i].copy(ropeCurve.getPointAt(i / ROPE_SEGS));
  }

  // Smooth round silicone tube (24 radial segments, zero bump, even glow — NO caterpillar ridges!)
  const ropeGeo = new THREE.TubeGeometry(ropeCurve, 128, 0.76, 24, false);

  const ropeCanvas = document.createElement('canvas');
  ropeCanvas.width = 1024;
  ropeCanvas.height = 32;
  const ropeCtx = ropeCanvas.getContext('2d');
  const ropeEmTex = new THREE.CanvasTexture(ropeCanvas);
  ropeEmTex.colorSpace = THREE.SRGBColorSpace;
  ropeEmTex.wrapS = THREE.ClampToEdgeWrapping;
  ropeEmTex.wrapT = THREE.RepeatWrapping;
  ropeEmTex.anisotropy = 8;

  // Smooth translucent silicone diffuser material (vivid coral-to-amber even glow, pops clearly over wall wash!)
  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#8a3a2e',
    roughness: 0.78,
    metalness: 0.0,
    bumpMap: heatsinkBump,
    bumpScale: 0.02,
    emissive: '#ffffff',
    emissiveMap: ropeEmTex,
    emissiveIntensity: 6.4,
    envMapIntensity: 0.08,
  });

  const ropeMesh = castRec(new THREE.Mesh(ropeGeo, ropeMat), false, false);
  ropeMesh.name = 'led-rope';
  group.add(ropeMesh);

  // Braided mesh diffuser sleeve over the glowing core: threads catch the light, gaps show the core
  const sleeveWeave = weaveTex.clone();
  sleeveWeave.repeat.set(40, 3); // ~0.45 cm diamonds, as in ref/light-closeup.jpg
  sleeveWeave.needsUpdate = true;
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: '#ff7a64',
    roughness: 0.9,
    metalness: 0.0,
    alphaMap: sleeveWeave,
    bumpMap: sleeveWeave,
    bumpScale: 0.6,
    transparent: true,
    depthWrite: false,
    emissive: '#ffffff',
    emissiveMap: ropeEmTex,
    emissiveIntensity: 1,
  });
  const sleeveMesh = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 128, 0.84, 24, false), sleeveMat);
  sleeveMesh.name = 'led-rope-sleeve';
  sleeveMesh.renderOrder = 6;
  group.add(sleeveMesh);

  // 3 carefully positioned real PointLights to softly illuminate the AMS top lid, upper printer shoulder & grey nozzle mouth
  const amsTopPt = ropeCurve.getPointAt(0.3);
  const amsTopLight = new THREE.PointLight('#ff6418', 260, 56, 1.75);
  amsTopLight.position.set(amsTopPt.x + 3.0, amsTopPt.y, amsTopPt.z + 4.0);
  group.add(amsTopLight);

  const chassisRimLight = new THREE.PointLight('#ff5a18', 260, 48, 1.85);
  chassisRimLight.position.set(-24.5, 48.0, -24.0);
  group.add(chassisRimLight);

  const nozzleBounceLight = new THREE.PointLight('#ff2e0c', 115, 16, 2.1);
  nozzleBounceLight.position.copy(nozzleWorld).addScaledVector(nozzleDir, 1.45);
  group.add(nozzleBounceLight);

  const objectLights = [
    { light: amsTopLight, u: 0.3, base: 150 },
    { light: chassisRimLight, u: 0.5, base: 200 },
    { light: nozzleBounceLight, u: 0.98, base: 115 },
  ];

  // ============================================================================
  // 9. STATE MACHINE & LIVE CANVAS UPDATES
  // ============================================================================
  const STATES = {
    printing: {
      label: 'Printing',
      dispCol: '#ff2004',
      dispHdr: [3.7, 0.24, 0.02],  // vivid electric crimson-orange under NeutralToneMapping (ref/light-closeup.jpg!)
      lowCol: [255, 104, 14],      // saturated orange for the part of the tube already 'printed'
      lowCore: [255, 168, 70],
      highCol: [255, 16, 3],       // deep saturated fiery red-coral (stays vivid red-orange under HDR tone mapping!)
      highCore: [255, 58, 16],
      wallLow: '#ff6a10',
      wallHigh: '#ff2008',
      lightGain: 1.0,
      ropeIntensity: 6.8,
      chamberCol: '#e4f2ff',
      chamberGain: 1.0,
      chamberLed: '#e6f3ff',
      uiAccent: '#ff5c24',
      nozzleTemp: 220,
      bedTemp: 60,
    },
    idle: {
      label: 'Available',
      dispCol: '#ffd09c',
      dispHdr: [1.5, 1.15, 0.72],
      lowCol: [228, 204, 170],
      lowCore: [252, 240, 218],
      highCol: [188, 168, 142],
      highCore: [225, 210, 186],
      wallLow: '#ffddb4',
      wallHigh: '#ffd09c',
      lightGain: 0.24,
      ropeIntensity: 1.6,
      chamberCol: '#ffe6c8',
      chamberGain: 0.24,
      chamberLed: '#ffdfb8',
      uiAccent: '#b0aba0',
      nozzleTemp: 34,
      bedTemp: 28,
    },
    paused: {
      label: 'Paused',
      dispCol: '#ff9608',
      dispHdr: [3.1, 1.05, 0.04],
      lowCol: [255, 170, 26],
      lowCore: [255, 224, 128],
      highCol: [235, 118, 10],
      highCore: [255, 180, 64],
      wallLow: '#ffa418',
      wallHigh: '#e87808',
      lightGain: 0.72,
      ropeIntensity: 3.4,
      chamberCol: '#ffd89a',
      chamberGain: 0.65,
      chamberLed: '#ffcf80',
      uiAccent: '#ffaa22',
      nozzleTemp: 190,
      bedTemp: 60,
    },
    error: {
      label: 'Error',
      dispCol: '#ff120a',
      dispHdr: [4.0, 0.08, 0.03],
      lowCol: [255, 22, 14],
      lowCore: [255, 108, 86],
      highCol: [215, 12, 10],
      highCore: [255, 62, 50],
      wallLow: '#ff1c10',
      wallHigh: '#e0100a',
      lightGain: 1.08,
      ropeIntensity: 4.6,
      chamberCol: '#ff5e4e',
      chamberGain: 0.72,
      chamberLed: '#ff4e40',
      uiAccent: '#ff3428',
      nozzleTemp: 145,
      bedTemp: 55,
    },
    failed: {
      label: 'Failed',
      dispCol: '#ff120a',
      dispHdr: [3.4, 0.07, 0.03],
      lowCol: [255, 22, 14],
      lowCore: [255, 96, 76],
      highCol: [220, 12, 10],
      highCore: [255, 56, 44],
      wallLow: '#ff1c10',
      wallHigh: '#e0100a',
      lightGain: 0.9,
      ropeIntensity: 4.2,
      chamberCol: '#e4f2ff',
      chamberGain: 0.85,
      chamberLed: '#e6f3ff',
      uiAccent: '#ff3428',
      nozzleTemp: 220,
      bedTemp: 60,
    },
    finished: {
      label: 'Finished',
      dispCol: '#1ee066',
      dispHdr: [0.18, 2.8, 0.68],
      lowCol: [42, 238, 112],
      lowCore: [164, 255, 198],
      highCol: [24, 196, 88],
      highCore: [110, 244, 162],
      wallLow: '#2ee872',
      wallHigh: '#1ec45c',
      lightGain: 0.78,
      ropeIntensity: 3.6,
      chamberCol: '#d6ffe6',
      chamberGain: 0.85,
      chamberLed: '#c8ffde',
      uiAccent: '#2ee072',
      nozzleTemp: 42,
      bedTemp: 35,
    },
  };

  let curState = 'printing';
  let curProgress = 0.6;
  let lastRopeDraw = -1;

  function drawTouchscreen() {
    const st = STATES[curState] || STATES.printing;
    const g = scrCtx, w = 512, h = 280;
    // Mostly unlit dark obsidian glass panel (very subtle dim standby status so it reads dark like the photos)
    g.fillStyle = '#06080b';
    g.fillRect(0, 0, w, h);

    // Subtle dark hairline header & very dim state indicator dot
    g.fillStyle = '#0c0f14';
    g.fillRect(0, 0, w, 36);
    g.fillStyle = '#2d333d';
    g.font = '600 16px "Geist", system-ui, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('X2D', 22, 19);
    g.fillStyle = st.uiAccent;
    g.globalAlpha = 0.42;
    g.beginPath(); g.arc(w - 24, 19, 4.5, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1.0;

    // Very muted sleep-dim progress readout
    const pct = curState === 'finished' ? 1 : curState === 'idle' ? 0 : curProgress;
    g.fillStyle = '#262b34';
    g.font = '600 44px "Geist", system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(curState === 'idle' ? 'READY' : curState === 'failed' ? 'FAILED' : `${Math.round(pct * 100)}%`, 32, 138);

    g.fillStyle = '#1e232c';
    g.font = '600 18px "Geist", system-ui, sans-serif';
    g.fillText(`${st.nozzleTemp}°  ·  ${st.bedTemp}°`, 34, 188);

    g.fillStyle = '#141820';
    g.fillRect(32, h - 32, w - 64, 5);
    g.fillStyle = st.uiAccent;
    g.globalAlpha = 0.35;
    g.fillRect(32, h - 32, (w - 64) * pct, 5);
    g.globalAlpha = 1.0;

    scrTex.needsUpdate = true;

    const STATUS = {
      printing: [`Printing · ${Math.round(curProgress * 100)}%`, '#ff5c24'],
      idle: ['Available', '#8f8b80'],
      finished: ['Print ready to pick up', '#00ae42'],
      failed: ['Print failed', '#ff2a1c'],
      paused: ['Paused', '#ffaa22'],
      error: ['Error', '#ff2a1c'],
    }[curState] || ['', '#00ae42'];
    decalStatus = { text: STATUS[0], dot: STATUS[1] };
    drawDecal();
  }

  // Like the real wall light: lit from the bottom up to the print %, the rest a dim red (u 0 = floor, 1 = nozzle)
  const fillAt = p => p >= 1 ? 1.2 : 0.02 + p * 0.94;

  function drawRopeTexture(pulse = 1, shimmerPhase = 0) {
    const st = STATES[curState] || STATES.printing;
    const W = 1024, H = 32;
    const g = ropeCtx;

    // Smooth silicone diffuser fill front (rises cleanly from AMS top toward the neck with progress!)
    const fillU = curState === 'printing' ? fillAt(curProgress)
      : curState === 'finished' ? 1.0
      : curState === 'idle' ? 0.0
      : curProgress;

    const img = g.createImageData(W, H);
    const data = img.data;

    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      // Wide, silky-smooth transition from warm bright lower section into rich coral-red upper silicone tube
      const kFill = curState === 'printing'
        ? 1 - THREE.MathUtils.smoothstep(u, fillU - 0.025, fillU + 0.025)
        : curState === 'finished' ? 1.0 : 0.0;

      // Very gentle slow travelling breath pulse (zero segmentation!)
      const wave = curState === 'printing'
        ? 1.0 + 0.04 * Math.exp(-Math.pow((u - ((shimmerPhase * 0.25) % 1.0) * fillU) * 5, 2)) * kFill
        : 1.0;

      const r0 = THREE.MathUtils.lerp(st.highCol[0], st.lowCol[0], kFill);
      const g0 = THREE.MathUtils.lerp(st.highCol[1], st.lowCol[1], kFill);
      const b0 = THREE.MathUtils.lerp(st.highCol[2], st.lowCol[2], kFill);

      const rc = THREE.MathUtils.lerp(st.highCore[0], st.lowCore[0], kFill);
      const gc = THREE.MathUtils.lerp(st.highCore[1], st.lowCore[1], kFill);
      const bc = THREE.MathUtils.lerp(st.highCore[2], st.lowCore[2], kFill);

      // Gentle dim right inside nozzle bore & inside AMS entry collar
      const tipDim = (u > 0.965 ? 1 - (u - 0.965) / 0.035 * 0.28 : 1)
        * (u < ropeInU ? 0.22 + (u / ropeInU) * 0.2 : 1);

      for (let y = 0; y < H; y++) {
        const v = y / (H - 1);
        // Pure smooth round silicone luminance (slightly brighter along tube core, rich smooth saturation toward edge)
        const coreAmt = 0.42 + 0.58 * Math.sin(v * Math.PI);
        const mult = wave * pulse * tipDim * (curState === 'printing' ? 0.3 + 0.7 * kFill : 1);

        const idx = (y * W + x) * 4;
        data[idx]     = Math.min(255, Math.round(THREE.MathUtils.lerp(r0, rc, coreAmt * 0.58) * mult));
        data[idx + 1] = Math.min(255, Math.round(THREE.MathUtils.lerp(g0, gc, coreAmt * 0.58) * mult));
        data[idx + 2] = Math.min(255, Math.round(THREE.MathUtils.lerp(b0, bc, coreAmt * 0.58) * mult));
        data[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    ropeEmTex.needsUpdate = true;
  }

  function updateBedAndPrint() {
    const p = curState === 'idle' ? 0 : curState === 'finished' ? 1 : curProgress;
    // Nozzle tip sits at y = Y0 + 35.6 - 0.8 - 5.55 = Y0 + 29.25 cm
    const NOZZLE_Y = Y0 + 29.25;
    spaghetti.visible = curState === 'failed';
    if (curState === 'idle') {
      printGroup.visible = false;
      bedGroup.position.y = Y0 + 19.5;
    } else if (curState === 'failed') {
      // Print came loose low down; the head kept extruding into a tangle on the bed
      printGroup.visible = true;
      printGroup.scale.set(0.72, 0.42 * 0.32, 0.72);
      bedGroup.position.y = NOZZLE_Y - SPAG_GAP;
    } else {
      printGroup.visible = true;
      const scaleY = 0.35 + 0.65 * p;
      printGroup.scale.set(0.72, scaleY * 0.32, 0.72); // a low flat print, so the bed sits high under the light bar as in the photo
      const printTopH = 6.6 * scaleY * 0.32; // ~4.9 cm at p=0.6 -> bed sits near middle of glass door (~Y0 + 24.0)!
      const clearance = curState === 'finished' ? 5.5 : 0.25;
      bedGroup.position.y = NOZZLE_Y - printTopH - clearance;
    }
  }

  const _cLow = new THREE.Color();
  const _cHigh = new THREE.Color();

  function applyStateVisuals(pulse = 1, shimmerPhase = 0) {
    const st = STATES[curState] || STATES.printing;

    displayMat.color.setRGB(st.dispHdr[0] * pulse * .42, st.dispHdr[1] * pulse * .42, st.dispHdr[2] * pulse * .42);
    displayLight.color.set(st.dispCol);
    displayLight.intensity = 12 * SOFT * st.lightGain * pulse;

    // the unlit tube takes the state's own hue, so a red tint never turns green light yellow
    const TUBE = { idle: ['#6a675f', '#d9d4c8'], finished: ['#1f5c38', '#5fe08f'], printing: ['#4a1c16', '#7d352b'] }[curState] || ['#8a3a2e', '#ff7a64'];
    ropeMat.color.set(TUBE[0]); sleeveMat.color.set(TUBE[1]);
    ropeMat.emissiveIntensity = st.ropeIntensity * SOFT * 1.0 * pulse;
    sleeveMat.emissiveIntensity = st.ropeIntensity * SOFT * .95 * pulse; // threads read paler and brighter than the gaps
    _cLow.set(st.wallLow);
    _cHigh.set(st.wallHigh);

    const fillU = curState === 'printing' ? fillAt(curProgress)
      : curState === 'finished' ? 1 : 0;

    // Update analytical wall-wash polyline segment colors (zero hotspots!)
    for (let i = 0; i <= ROPE_SEGS; i++) {
      const u = i / ROPE_SEGS;
      const k = curState === 'printing'
        ? 1 - THREE.MathUtils.smoothstep(u, fillU - 0.05, fillU + 0.05)
        : curState === 'finished' ? 1 : 0;
      const endFade = (0.75 + 0.25 * THREE.MathUtils.smoothstep(u, 0.0, 0.03)) * (1 - THREE.MathUtils.smoothstep(u, 0.96, 1.0) * 0.45);
      ropeShaderUniforms.uRopeCols.value[i]
        .copy(_cHigh)
        .lerp(_cLow, k)
        .multiplyScalar((curState === 'printing' ? 0.3 + 1.14 * k : 0.86 + 0.58 * k) * endFade);
    }
    ropeShaderUniforms.uRopeGain.value = st.lightGain * pulse;

    // Update real 3D object accent lights
    for (const rl of objectLights) {
      const k = curState === 'printing'
        ? 1 - THREE.MathUtils.smoothstep(rl.u, fillU - 0.06, fillU + 0.06)
        : curState === 'finished' ? 1 : 0;
      rl.light.color.copy(_cHigh).lerp(_cLow, k);
      rl.light.intensity = rl.base * SOFT * st.lightGain * (0.72 + 0.45 * k) * pulse;
    }

    // Cool-white interior chamber lighting (calibrated upper gantry + side window + soft lower fill, zero bloom!)
    const errMod = curState === 'error' ? (0.55 + 0.45 * pulse) : 1;
    chamberLight.color.set(st.chamberCol);
    chamberLight.intensity = 300 * 1.0 * st.chamberGain * errMod;
    chamberSideLight.color.set(st.chamberCol);
    chamberSideLight.intensity = 140 * .5 * st.chamberGain * errMod;
    chamberLedMat.emissive.set(st.chamberLed);
    chamberLedMat.emissiveIntensity = 2.6 * .4 * st.chamberGain * errMod;

    thLedMat.emissive.set(st.dispCol);
    thLedMat.emissiveIntensity = 2.6 * .4 * pulse;

    amsFeederLeds[0].emissive.set(st.dispCol);
    amsFeederLeds[0].emissiveIntensity = 4.2 * .4 * pulse;

    drawRopeTexture(pulse, shimmerPhase);
  }

  // The four states the page shows: printing, available, printed, failed (spaghetti)
  const STATE_ALIAS = { available: 'idle', printed: 'finished', done: 'finished', spaghetti: 'failed' };
  function setState(state) {
    state = STATE_ALIAS[state] || state;
    if (!STATES[state]) return;
    curState = state;
    drawTouchscreen();
    updateBedAndPrint();
    applyStateVisuals(1, 0);
  }

  function setProgress(p) {
    curProgress = THREE.MathUtils.clamp(Number(p) || 0, 0, 1);
    drawTouchscreen();
    updateBedAndPrint();
    applyStateVisuals(1, 0);
  }

  function update(t = 0) {
    let pulse = 1.0;
    if (curState === 'printing') {
      pulse = 0.97 + 0.03 * Math.sin(t * 2.2);
      const tx = 3.8 + Math.sin(t * 1.9) * 3.0 + Math.sin(t * 4.7) * 0.7;
      const tz = 1.8 + Math.cos(t * 1.55) * 1.8;
      toolhead.position.x = tx;
      gantryY.position.z = tz;
    } else if (curState === 'failed') {
      pulse = 0.8 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.6));
      toolhead.position.x = 5.4;
      gantryY.position.z = 2.2;
    } else if (curState === 'error') {
      pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 5.2));
      toolhead.position.x = 5.4;
      gantryY.position.z = 2.2;
    } else if (curState === 'paused') {
      pulse = 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.8));
      toolhead.position.x = -7.0;
      gantryY.position.z = -2.5;
    } else if (curState === 'idle') {
      pulse = 0.92 + 0.08 * Math.sin(t * 1.1);
      toolhead.position.x = 5.8;
      gantryY.position.z = -4.0;
    } else if (curState === 'finished') {
      pulse = 0.95 + 0.05 * Math.sin(t * 1.5);
      toolhead.position.x = 5.8;
      gantryY.position.z = -4.0;
    }

    const q = Math.floor(t * 18);
    if (q !== lastRopeDraw) {
      lastRopeDraw = q;
      applyStateVisuals(pulse, t);
    }
  }

  // ============================================================================
  // 10. ASYNC ATTACH OF PRECISION BLENDER GLB MESHES & PHOTO TEXTURES
  // ============================================================================
  const ready = Promise.all([
    loadGlbGeometries(THREE, assetUrl('./assets/x2d-parts.glb')),
    new Promise((res) => {
      if (displayMaskTex.image) return res();
      const chk = () => (displayMaskTex.image ? res() : setTimeout(chk, 12));
      chk();
    }),
  ]).then(([geos]) => {
    if (geos.X2D_Chassis) {
      chassisSlot.add(castRec(new THREE.Mesh(geos.X2D_Chassis, M.chassis), true, true));
    }
    if (geos.Light_Spine) {
      lightPartsSlot.add(castRec(new THREE.Mesh(geos.Light_Spine, M.heatsink), true, true));
    }
    if (geos.Light_Fins) {
      lightPartsSlot.add(castRec(new THREE.Mesh(geos.Light_Fins, M.heatsink), true, true));
    }
    if (geos.Light_NeckStep) {
      lightPartsSlot.add(castRec(new THREE.Mesh(geos.Light_NeckStep, M.rubber), true, true));
    }
    if (geos.Light_Neck) {
      lightPartsSlot.add(castRec(new THREE.Mesh(geos.Light_Neck, M.neckGrey), true, true));
    }
    if (geos.Light_Nozzle) {
      lightPartsSlot.add(castRec(new THREE.Mesh(geos.Light_Nozzle, M.nozzleCollar), true, true));
    }
    if (geos.AMS_Base) {
      amsBaseSlot.add(castRec(new THREE.Mesh(geos.AMS_Base, M.amsBase), true, true));
    }
    if (geos.AMS_Lid) {
      const lid = new THREE.Mesh(geos.AMS_Lid, M.amsGlass);
      lid.renderOrder = 7;
      amsLidSlot.add(lid);
    }
    if (geos.Screen_Shell) {
      screenShellSlot.add(castRec(new THREE.Mesh(geos.Screen_Shell, M.darkTrim), true, true));
    }
    if (geos.Door_Handle) {
      handleSlot.add(castRec(new THREE.Mesh(geos.Door_Handle, M.handleHex), true, true));
    }
    if (geos.Toolhead_Body) {
      toolheadSlot.add(castRec(new THREE.Mesh(geos.Toolhead_Body, M.toolhead), true, true));
    }
  });

  // Initialize default state (printing at 60%)
  setState('printing');
  setProgress(0.6);

  return { group, setState, setProgress, update, ready };
}
