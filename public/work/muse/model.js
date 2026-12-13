// Adapted from Adi's October Muse explainer. The imported mesh stages share a
// millimetre coordinate frame with the display and subtractive tools below.
import * as THREE from 'three';
import { GLTFLoader, DRACOLoader } from './loaders.js';
import { RoomEnvironment } from '/work/bot/vendor/jsm/environments/RoomEnvironment.js';
const STEPS = [
  { cam: { t: [0, 0, 0], d: 820, az: -24, el: 10 } },
  { cam: { t: [0, -68, 0], d: 470, az: -20, el: 12 } },
  { cam: { t: [0, 0, 0], d: 820, az: -28, el: 10 } },
  { cam: { t: [0, 0, 0], d: 780, az: 72, el: 12 } },
  { cam: { t: [0, 0, 0], d: 800, az: 62, el: 16 } },
  { cam: { t: [0, 0, 0], d: 760, az: 76, el: 14 } },
  { cam: { t: [0, 0, 0], d: 980, az: 52, el: 18 } },
  { cam: { t: [0, -30, 250], d: 326, az: 6, el: 4 } },
  { cam: { t: [0, -30, 220], d: 360, az: 42, el: 12 } },
  { cam: { t: [0, -30, 255], d: 565, az: 35, el: 12 } },
  { cam: { t: [0, 0, 20], d: 870, az: 38, el: 10 } },
  { cam: { t: [0, 0, 30], d: 910, az: 118, el: 16 } },
  { cam: { t: [0, -20, 20], d: 990, az: 128, el: 22 } },
  { cam: { t: [0, 0, 20], d: 890, az: 42, el: 14 } },
  { cam: { t: [0, 0, 0], d: 820, az: -30, el: 10 } },
  { cam: { t: [0, -26, 50], d: 840, az: -8, el: 6 } },
  { cam: { t: [0, -30, 40], d: 820, az: 60, el: 12 } },
  { cam: { t: [0, -20, 30], d: 800, az: -14, el: 8 } },
  { cam: { t: [0, 0, 0], d: 840, az: -24, el: 10 } },
];
export function init(onReady, fail) {
  const canvas = document.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    stencil: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.84;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;

  const camera = new THREE.PerspectiveCamera(28, 1, 5, 8000);
  const key = new THREE.DirectionalLight('#fff0dc', 2.2);
  key.position.set(270, 760, 390);
  key.shadow.radius = 6;
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -320,
    right: 320,
    top: 320,
    bottom: -320,
    near: 10,
    far: 2000,
  });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.8;
  scene.add(key);
  const rimA = new THREE.DirectionalLight('#58d8e8', 1.4);
  rimA.position.set(460, 240, -380);
  scene.add(rimA);
  const rimB = new THREE.DirectionalLight('#ff6f8e', 1.1);
  rimB.position.set(-480, 140, -300);
  scene.add(rimB);
  const fill = new THREE.HemisphereLight('#f6e8ff', '#1a1420', 0.55);
  scene.add(fill);

  const GROUND_Y = -121;
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(2400, 64),
    new THREE.ShadowMaterial({ color: '#000000', opacity: 0.23 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y;
  ground.receiveShadow = true;
  scene.add(ground);

  /* the cut: one vertical plane through Muse's middle; keeps everything left of x = cutX */
  const cutPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 400);
  /* the pouch "being generated": revealed from the bottom up */
  const revealPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -200);

  const COL = {
    body: '#ece5da',
    back: '#dcd3c6',
    cut: '#ff7d4d',
    tool: '#6fe3ff',
    pouch: '#c1702f',
    brass: '#d6a748',
    bezel: '#5a6068',
    board: '#1d2a2e',
  };
  function skin(color, extra = {}) {
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.82,
      sheen: 0.6,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#fff4e6'),
      alphaHash: true,
      ...extra,
    });
  }
  const toolMat = () =>
    new THREE.MeshPhysicalMaterial({
      color: '#0f8fc4',
      emissive: '#0a8fd0',
      emissiveIntensity: 0.6,
      roughness: 0.25,
      envMapIntensity: 0.3,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  const toolWire = () =>
    new THREE.LineBasicMaterial({
      color: '#b8f6ff',
      transparent: true,
      opacity: 0.9,
    });

  /* ------------------------------------------------------------------ section caps
   Standard stencil trick: count how many surfaces a pixel's ray crosses behind the cut;
   odd = inside solid plastic, so paint the cut plane there in the "cut" colour. */
  function addCap(meshes, order) {
    const mk = (side, op) =>
      new THREE.MeshBasicMaterial({
        side,
        clippingPlanes: [cutPlane],
        depthWrite: false,
        depthTest: false,
        colorWrite: false,
        stencilWrite: true,
        stencilFunc: THREE.AlwaysStencilFunc,
        stencilFail: op,
        stencilZFail: op,
        stencilZPass: op,
      });
    const helpers = [];
    meshes.forEach((m) => {
      const b = new THREE.Mesh(
        m.geometry,
        mk(THREE.BackSide, THREE.IncrementWrapStencilOp),
      );
      b.renderOrder = order;
      const f = new THREE.Mesh(
        m.geometry,
        mk(THREE.FrontSide, THREE.DecrementWrapStencilOp),
      );
      f.renderOrder = order;
      m.add(b, f);
      helpers.push(b, f);
    });
    const cap = new THREE.Mesh(
      new THREE.PlaneGeometry(700, 700),
      new THREE.MeshStandardMaterial({
        color: COL.cut,
        roughness: 0.6,
        emissive: COL.cut,
        emissiveIntensity: 0.18,
        stencilWrite: true,
        stencilRef: 0,
        stencilFunc: THREE.NotEqualStencilFunc,
        stencilFail: THREE.ReplaceStencilOp,
        stencilZFail: THREE.ReplaceStencilOp,
        stencilZPass: THREE.ReplaceStencilOp,
      }),
    );
    cap.rotation.y = Math.PI / 2;
    cap.renderOrder = order + 0.1;
    cap.onAfterRender = (r) => r.clearStencil();
    scene.add(cap);
    return {
      cap,
      helpers,
      set(on) {
        cap.visible = on;
        helpers.forEach((h) => (h.visible = on));
      },
    };
  }

  /* ------------------------------------------------------------------ load the model */

  const draco = new DRACOLoader().setDecoderPath('/work/muse/');
  new GLTFLoader().setDRACOLoader(draco).load(
    '/work/muse/muse.glb',
    (gltf) => {
      try {
        onModel(gltf);
      } catch (error) {
        fail(error);
      } finally {
        draco.dispose();
      }
    },
    undefined,
    fail,
  );
  const rig = new THREE.Group();
  scene.add(rig); // spins on the first and last stop
  const frontG = new THREE.Group(),
    backG = new THREE.Group(),
    pouchG = new THREE.Group();
  rig.add(frontG, backG, pouchG);
  const N = {}; // named parts
  let capA, capB;

  function track(obj) {
    const e = { obj, mats: [] };
    obj.traverse((o) => {
      if (o.isMesh && o.userData.fade !== false) e.mats.push(o.material);
    });
    return e;
  }
  function setOp(e, op) {
    e.obj.visible = op > 0.004;
    e.mats.forEach((m) => {
      m.opacity = op;
    });
    e.obj.traverse((o) => {
      if (o.isMesh && o.userData.fade !== false) o.castShadow = op > 0.5;
    });
  }
  function part(node, material, parent, clip) {
    const m = node.isMesh ? node : node.getObjectByProperty('isMesh', true);
    m.material = material;
    if (clip) ((material.clippingPlanes = clip), (material.clipShadows = true));
    m.castShadow = true;
    m.receiveShadow = true;
    m.renderOrder = 6;
    m.position.set(0, 0, 0);
    m.rotation.set(0, 0, 0);
    m.scale.set(1, 1, 1);
    const g = new THREE.Group();
    g.add(m);
    parent.add(g);
    return Object.assign(track(g), { g, m });
  }
  const ADD = { color: '#e8a91c', emissive: '#d99a10', wire: '#ffe39a' }; // added material, vs blue = cut away
  function tool(geometry, parent, pos, wireGeo, look) {
    const g = new THREE.Group();
    const m = toolMat(),
      w = toolWire();
    if (look) {
      m.color.set(look.color);
      m.emissive.set(look.emissive);
      w.color.set(look.wire);
    }
    const mesh = new THREE.Mesh(geometry, m);
    mesh.renderOrder = 20;
    mesh.userData.fade = false;
    const wire = new THREE.LineSegments(
      wireGeo || new THREE.EdgesGeometry(geometry, 20),
      w,
    );
    wire.renderOrder = 21;
    g.add(mesh, wire);
    g.position.copy(pos);
    g.userData.home = pos.clone();
    parent.add(g);
    return { g, mesh, wire };
  }
  function roundedOutline(s, w, h, r) {
    const x = -w / 2,
      y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  const roundedShape = (w, h, r) => roundedOutline(new THREE.Shape(), w, h, r);
  const roundedPath = (w, h, r) => roundedOutline(new THREE.Path(), w, h, r);
  function roundedBox(w, h, d, r) {
    const g = new THREE.ExtrudeGeometry(roundedShape(w, h, r), {
      depth: d,
      bevelEnabled: false,
      curveSegments: 6,
    });
    g.translate(0, 0, -d / 2);
    return g;
  }

  function onModel(gltf) {
    const byName = {};
    gltf.scene.traverse((o) => {
      if (o.name) byName[o.name] = o;
    });
    const need = [
      'source',
      'hollow_front',
      'hollow_back',
      'pocket_front',
      'final_front',
      'final_back',
      'pouch_raw',
      'pouch',
      'bezel',
      'pin',
    ];
    const miss = need.filter((n) => !byName[n]);
    if (miss.length) throw Error('Missing mesh ' + miss.join(', '));

    N.source = part(
      byName.source,
      skin(COL.body, { clippingPlanes: [cutPlane] }),
      rig,
      [cutPlane],
    );
    N.hFront = part(byName.hollow_front, skin(COL.body), frontG, [cutPlane]);
    N.hBack = part(byName.hollow_back, skin(COL.back), backG, [cutPlane]);
    N.pFront = part(byName.pocket_front, skin(COL.body), frontG);
    N.fFront = part(byName.final_front, skin(COL.body), frontG);
    N.fBack = part(byName.final_back, skin(COL.back), backG);
    N.pouchRaw = part(
      byName.pouch_raw,
      new THREE.MeshPhysicalMaterial({
        color: COL.pouch,
        roughness: 0.55,
        sheen: 0.4,
        sheenColor: new THREE.Color('#ffd2a6'),
        alphaHash: true,
        side: THREE.DoubleSide,
      }),
      pouchG,
      [revealPlane],
    );
    N.pouch = part(
      byName.pouch,
      new THREE.MeshPhysicalMaterial({
        color: COL.pouch,
        roughness: 0.55,
        sheen: 0.4,
        sheenColor: new THREE.Color('#ffd2a6'),
        alphaHash: true,
      }),
      pouchG,
    );
    N.bezel = part(
      byName.bezel,
      new THREE.MeshPhysicalMaterial({
        color: COL.bezel,
        roughness: 0.5,
        alphaHash: true,
      }),
      frontG,
    );

    // four friction pins at the real socket sites (x, height) from the build script
    N.pins = [
      [-64, 0],
      [64, 0],
      [-34, -80],
      [34, -80],
    ].map(([x, y], i) => {
      const node = i === 0 ? byName.pin : byName.pin.clone();
      const p = part(
        node,
        new THREE.MeshPhysicalMaterial({
          color: COL.brass,
          roughness: 0.35,
          metalness: 0.85,
          alphaHash: true,
        }),
        frontG,
      );
      p.home = new THREE.Vector3(x, y, 0);
      p.g.position.copy(p.home);
      return p;
    });

    // The screen board, LCDWiki ES3C28P, modelled from the maker's drawing (BOARD.md), in the
    // front shell's frame: PCB 50 x 86 x 1.6 R3.5, holes Ø3.2 on 42 x 78, LCD 50 x 69.2 (8.22 from top),
    // picture 43.2 x 57.6 (11.12 from top), USB-C and RESET/BOOT on the bottom edge, mic top-right.
    const boardG = new THREE.Group();
    frontG.add(boardG);
    const BY = -29.48,
      TOP = BY + 43; // board centre height, PCB top edge
    const mat = (color, extra = {}) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.45,
        alphaHash: true,
        ...extra,
      });
    const sub = () => {
      const g = new THREE.Group();
      boardG.add(g);
      return Object.assign(track(g), { g });
    };
    N.bPcb = sub();
    N.bLcd = sub();
    N.bAct = sub();
    N.bBack = sub();
    const pcbShape = roundedShape(50, 86, 3.5);
    const HOLES = [
      [-21, 39],
      [21, 39],
      [-21, -39],
      [21, -39],
    ];
    HOLES.forEach(([x, y]) => {
      const h = new THREE.Path();
      h.absarc(x, y, 1.6, 0, Math.PI * 2, true);
      pcbShape.holes.push(h);
    });
    const pcb = new THREE.Mesh(
      new THREE.ExtrudeGeometry(pcbShape, {
        depth: 1.6,
        bevelEnabled: false,
        curveSegments: 8,
      }),
      mat('#1f6b45', { roughness: 0.6 }),
    );
    pcb.position.set(0, BY, 38.4);
    N.bPcb.g.add(pcb);
    HOLES.forEach(([x, y]) => {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(1.6, 2.8, 24),
        mat('#d9b25a', { metalness: 0.8, roughness: 0.3 }),
      );
      r.position.set(x, BY + y, 40.02);
      N.bPcb.g.add(r);
    });
    const lcd = new THREE.Mesh(
      new THREE.BoxGeometry(50, 69.2, 9),
      mat('#2a2f34', { roughness: 0.35 }),
    );
    lcd.position.set(0, TOP - 8.22 - 34.6, 44.5);
    N.bLcd.g.add(lcd);
    const act = new THREE.Mesh(
      new THREE.PlaneGeometry(43.2, 57.6),
      mat('#000000', {
        emissive: '#ffffff',
        emissiveIntensity: 0.9,
        roughness: 0.15,
        clearcoat: 1,
      }),
    );
    act.position.set(0, TOP - 11.12 - 28.8, 49.03);
    N.bAct.g.add(act);
    const usb = new THREE.Mesh(
      new THREE.BoxGeometry(9, 7.3, 3.2),
      mat('#c3c7cc', { metalness: 0.85, roughness: 0.3 }),
    );
    usb.position.set(0, BY - 43 + 3.1, 36.8);
    N.bBack.g.add(usb);
    [-11.57, 11.56].forEach((x) => {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 3, 1.6),
        mat('#30343a'),
      );
      b.position.set(x, BY - 43 + 3.26, 37.6);
      N.bBack.g.add(b);
    });
    const mic = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 2.7, 1),
      mat('#c9ccd1', { metalness: 0.7 }),
    );
    mic.position.set(15, 9.52, 37.9);
    N.bBack.g.add(mic);
    boardG.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    N.boardG = boardG;

    // the cutting tools, at their real positions from build-muse.py
    N.eggBelly = tool(
      new THREE.SphereGeometry(1, 48, 32).scale(50, 70, 30),
      rig,
      new THREE.Vector3(0, -15, 0),
      new THREE.WireframeGeometry(
        new THREE.SphereGeometry(1, 14, 10).scale(50, 70, 30),
      ),
    );
    N.eggHead = tool(
      new THREE.SphereGeometry(1, 48, 32).scale(45, 42.5, 24),
      rig,
      new THREE.Vector3(0, 67, 0),
      new THREE.WireframeGeometry(
        new THREE.SphereGeometry(1, 14, 10).scale(45, 42.5, 24),
      ),
    );
    // ---- the CAD stage. Everything here is drawn from numbers, in the front shell's frame (mm).
    // It is built a little in front of the belly (cadG pushed forward) and later slides into place.
    const cadG = new THREE.Group();
    frontG.add(cadG);
    N.cadG = cadG;
    const FACE = 49; // board's glass face, depth into the shell
    const sk = new THREE.Group();
    sk.position.set(0, BY, FACE + 0.3);
    cadG.add(sk);
    N.sketch = sk;
    const blue = '#fffefa',
      blueDim = '#c6ebff';
    // The cutting mat already supplies the grid.

    // sketch lines draw themselves: outline, holes, screen
    // sketch strokes are thin tubes so they read on any screen; drawing = revealing the tube along its path
    const drawLine = (pts, color = blue, r = 0.42) => {
      const path = new THREE.CurvePath();
      for (let i = 1; i < pts.length; i++)
        path.add(
          new THREE.LineCurve3(
            new THREE.Vector3(pts[i - 1][0], pts[i - 1][1], 0),
            new THREE.Vector3(pts[i][0], pts[i][1], 0),
          ),
        );
      const segs = Math.max(24, pts.length * 3);
      const geo = new THREE.TubeGeometry(path, segs, r, 6, false);
      const l = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          depthWrite: false,
        }),
      );
      l.renderOrder = 30;
      l.userData.n = segs;
      l.userData.per = 6 * 6;
      sk.add(l);
      return l;
    };
    const outlinePts = roundedShape(50, 86, 3.5)
      .getPoints(10)
      .map((v) => [v.x, v.y]);
    outlinePts.push(outlinePts[0]);
    const circle = (cx, cy, r) =>
      Array.from({ length: 33 }, (_, i) => [
        cx + r * Math.cos((i / 32) * 2 * Math.PI),
        cy + r * Math.sin((i / 32) * 2 * Math.PI),
      ]);
    N.skOutline = drawLine(outlinePts);
    N.skHoles = HOLES.map(([x, y]) => drawLine(circle(x, y, 1.6)));
    const scrY = 43 - 11.12 - 28.8; // picture centre, from the board's top edge
    N.skScreen = drawLine(
      [
        [-21.6, scrY - 28.8],
        [21.6, scrY - 28.8],
        [21.6, scrY + 28.8],
        [-21.6, scrY + 28.8],
        [-21.6, scrY - 28.8],
      ],
      '#8fd3ff',
    );
    // dimension lines with their numbers
    const dim = (a, b, off, text, size = 5) => {
      const g = new THREE.Group();
      sk.add(g);
      const [ax, ay] = a,
        [bx, by] = b,
        [ox, oy] = off;
      const dx = bx - ax,
        dy = by - ay,
        L = Math.hypot(dx, dy),
        nx = (-dy / L) * 2.2,
        ny = (dx / L) * 2.2;
      const segs = [
        [ax, ay, ax + ox, ay + oy],
        [bx, by, bx + ox, by + oy],
        [ax + ox, ay + oy, bx + ox, by + oy],
        [ax + ox - nx, ay + oy - ny, ax + ox + nx, ay + oy + ny],
        [bx + ox - nx, by + oy - ny, bx + ox + nx, by + oy + ny],
      ];
      const lm = new THREE.MeshBasicMaterial({
        color: blueDim,
        transparent: true,
        depthWrite: false,
      });
      const lines = { material: lm };
      segs.forEach(([x1, y1, x2, y2]) => {
        const m = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.LineCurve3(
              new THREE.Vector3(x1, y1, 0),
              new THREE.Vector3(x2, y2, 0),
            ),
            1,
            0.22,
            4,
            false,
          ),
          lm,
        );
        m.renderOrder = 30;
        g.add(m);
      });
      const lab = label(text, size);
      lab.position.set((ax + bx) / 2 + ox * 1.55, (ay + by) / 2 + oy * 1.55, 0);
      g.add(lab);
      return { g, lines, lab };
    };
    N.dims = [
      dim([-25, -43], [25, -43], [0, -9], '50'),
      dim([25, -43], [25, 43], [10, 0], '86'),
      dim([-21, 39], [21, 39], [0, 12], '42'),
      dim([-21, -39], [-21, 39], [-12, 0], '78'),
    ];
    N.dimR = label('R3.5', 3.6);
    N.dimR.position.set(31, 47, 0);
    sk.add(N.dimR);
    N.dimScr = label('screen 43.2 × 57.6', 3.4);
    N.dimScr.position.set(0, scrY, 0);
    sk.add(N.dimScr);
    N.dimDepth = label('10.6 deep', 4);
    N.dimDepth.position.set(-8, -41, 0);
    sk.add(N.dimDepth);
    // the extruded block: a solid with exactly the board's shape, CAD-blue with crisp edges
    const blockGeo = new THREE.ExtrudeGeometry(roundedShape(50, 86, 3.5), {
      depth: 10.6,
      bevelEnabled: false,
      curveSegments: 10,
    }).translate(0, 0, -10.6);
    const block = new THREE.Group();
    block.position.set(0, BY, FACE);
    cadG.add(block);
    const blockMesh = new THREE.Mesh(
      blockGeo,
      new THREE.MeshPhysicalMaterial({
        color: '#7cc4f0',
        roughness: 0.35,
        transparent: true,
        opacity: 0.85,
        depthWrite: true,
      }),
    );
    const blockEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(blockGeo, 25),
      new THREE.LineBasicMaterial({ color: '#e8f6ff', transparent: true }),
    );
    block.add(blockMesh, blockEdges);
    N.block = { g: block, mesh: blockMesh, edges: blockEdges };

    // board-derived cuts (same sizes as build-muse.py): bezel pocket, screen window, and the board's outline + 0.3 mm
    N.pocket = tool(
      roundedBox(62.6, 94.6, 51.4, 7),
      cadG,
      new THREE.Vector3(0, -26.4, 74.3),
    );
    N.hole = tool(
      roundedBox(56, 88, 105, 0.6),
      cadG,
      new THREE.Vector3(0, -26.4, 47.5),
    );
    N.nest = tool(
      roundedBox(50.6, 86.6, 45, 3.8).translate(0, 0, -22.5),
      cadG,
      new THREE.Vector3(0, -29.48, 40),
    );
    // added material: the ledge the board rests on, and four screw posts on the board's hole spots
    const ledge = roundedShape(68, 102, 10);
    ledge.holes.push(roundedPath(56, 88, 0.6));
    N.seat = tool(
      new THREE.ExtrudeGeometry(ledge, {
        depth: 5,
        bevelEnabled: false,
        curveSegments: 6,
      }),
      cadG,
      new THREE.Vector3(0, -26.4, 44),
      null,
      ADD,
    );
    N.posts = HOLES.map(([x, y]) =>
      tool(
        new THREE.CylinderGeometry(4.2, 4.2, 6.3, 24)
          .rotateX(Math.PI / 2)
          .translate(0, 0, 3.15),
        frontG,
        new THREE.Vector3(x, BY + y, 40),
        null,
        ADD,
      ),
    );
    N.small = [
      ...[
        [-64, 0],
        [64, 0],
        [-34, -80],
        [34, -80],
      ].map(([x, y]) =>
        tool(
          new THREE.CylinderGeometry(3.62, 3.62, 6.6, 24).rotateX(Math.PI / 2),
          frontG,
          new THREE.Vector3(x, y, 3.2),
        ),
      ),
      tool(
        new THREE.CylinderGeometry(1.2, 1.2, 65, 16).rotateX(Math.PI / 2),
        frontG,
        new THREE.Vector3(15, 9.52, 67.5),
      ),
      tool(
        new THREE.BoxGeometry(8, 15, 5),
        frontG,
        new THREE.Vector3(0, -72.5, 7.5),
      ),
    ];

    // scan line that sweeps up while the pouch is "generated"
    N.scan = new THREE.Mesh(
      new THREE.BoxGeometry(96, 0.8, 56),
      new THREE.MeshBasicMaterial({
        color: COL.tool,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      }),
    );
    N.scan.position.set(0, 0, 36);
    pouchG.add(N.scan);
    // click ring when the pouch lands
    N.ring = new THREE.Mesh(
      new THREE.TorusGeometry(60, 1.4, 8, 64),
      new THREE.MeshBasicMaterial({
        color: '#ffd2a6',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    N.ring.position.set(0, -26.4, 58);
    rig.add(N.ring);

    // height ruler for the first two stops
    N.ruler = makeRuler();
    rig.add(N.ruler.g);

    capA = addCap([N.source.m], 2);
    capB = addCap([N.hFront.m, N.hBack.m], 4);

    const texture = new THREE.TextureLoader().load(
      '/images/flipbook/muse/parts/sdk-screen.webp',
      () => draw(),
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    N.bAct.g.children[0].material.emissiveMap = texture;
    onReady((p, solo, angle, lit) => {
      state = { p, solo, angle, lit };
      if (!pending) pending = requestAnimationFrame(draw);
    });
  }
  function label(text, h) {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const font = '500 64px "JetBrains Mono", ui-monospace, monospace';
    ctx.font = font;
    c.width = Math.ceil(ctx.measureText(text).width) + 24;
    c.height = 88;
    ctx.font = font;
    ctx.fillStyle = '#122e66';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 12, 46);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: t,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
    sp.scale.set((h * c.width) / c.height, h, 1).multiplyScalar(1.48);
    sp.renderOrder = 31;
    return sp;
  }
  function makeRuler() {
    const g = new THREE.Group();
    g.position.set(-135, GROUND_Y, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 1.4), mat);
    bar.geometry.translate(0, 0.5, 0);
    const tickA = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 1.4), mat),
      tickB = tickA.clone();
    g.add(bar, tickA, tickB);
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      }),
    );
    label.scale.set(64, 24, 1);
    g.add(label);
    let last = '';
    return {
      g,
      set(h, op) {
        g.visible = op > 0.01;
        mat.opacity = 0.85 * op;
        label.material.opacity = op;
        bar.scale.y = h;
        tickB.position.y = h;
        label.position.set(-6, h + 18, 0);
        const txt = `${(h / 10).toFixed(0)} cm`;
        if (txt !== last) {
          last = txt;
          ctx.clearRect(0, 0, 256, 96);
          ctx.fillStyle = '#ffffff';
          ctx.font = '600 56px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(txt, 128, 66);
          tex.needsUpdate = true;
        }
      },
    };
  }

  /* ------------------------------------------------------------------ motion */
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (t) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const sm = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const pulse = (x, at, w) => Math.exp(-Math.pow((x - at) / w, 2));

  function camAt(p) {
    const i = Math.floor(p),
      f = i === 9 ? sm(9, 9.45, p) : sm(i, i + 1, p);
    const a = STEPS[Math.min(i, STEPS.length - 1)].cam,
      b = STEPS[Math.min(i + 1, STEPS.length - 1)].cam;
    return {
      t: new THREE.Vector3(
        lerp(a.t[0], b.t[0], f),
        lerp(a.t[1], b.t[1], f),
        lerp(a.t[2], b.t[2], f),
      ),
      d: lerp(a.d, b.d, f),
      az: lerp(a.az, b.az, f),
      el: lerp(a.el, b.el, f),
    };
  }

  function toolState(t, op, from, flash) {
    t.g.visible = op > 0.004;
    t.g.position
      .copy(t.g.userData.home)
      .addScaledVector(from, 1 - ease(clamp(op > 0 ? t._fly : 0)));
    t.mesh.material.opacity = 0.6 * op;
    t.wire.material.opacity = 0.9 * op;
    t.mesh.material.emissiveIntensity = 0.6 + 2.4 * flash;
  }

  let state, pending;
  function draw() {
    pending = 0;
    if (!state) return;
    const { p, solo, angle, lit } = state;
    const W = canvas.clientWidth,
      H = canvas.clientHeight;
    if (!W || !H) return;
    if (
      canvas.width !== Math.floor(W * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(H * renderer.getPixelRatio())
    ) {
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    }
    // ---- phases (numbers are scroll stops; 3.5 means halfway from stop 3 to 4)
    const heroOut = sm(0.2, 0.75, p),
      heroOp = 1 - heroOut; // finished Muse leaves, sculpt drops in
    const grow = sm(1.2, 1.85, p); // 10 cm -> 24 cm
    const slice = sm(2.2, 2.85, p) - sm(5.05, 5.4, p); // cut plane slides in, later slides out
    const eggs = sm(3.15, 3.8, p); // egg tools fly in
    const scoop = sm(4.42, 4.58, p); // eggs subtracted: solid -> hollow
    const spread = sm(5.25, 5.85, p) - sm(13.2, 13.8, p); // halves apart, then closed
    const cad = sm(6.15, 6.5, p) - sm(9.04, 9.34, p); // CAD stage: blueprint look, body becomes a ghost
    const extrude = sm(7.2, 7.7, p);
    const room = sm(8.2, 8.6, p),
      nest = sm(8.3, 8.75, p),
      cutters = sm(8.35, 8.85, p);
    const sink = sm(9.4, 9.82, p); // CAD block slides into the mesh body
    const fire1 = sm(9.8, 9.93, p); // subtract: hollow front -> board-shaped cavity
    const smalls = sm(10.3, 10.8, p),
      posts = sm(10.45, 10.9, p);
    const fire2 = sm(11.25, 11.4, p); // posts, pins, wire, mic: -> final printed shells
    const screen = sm(12.2, 12.8, p); // real board drops in, bezel goes on
    const bezelOut = sm(14.15, 14.6, p);
    const gen = sm(14.25, 14.95, p); // pouch revealed bottom-up
    const clips = sm(15.42, 15.58, p); // raw Tripo mesh -> with CAD clips
    const land = sm(16.2, 16.85, p); // pouch snaps on

    const c = solo
      ? { t: new THREE.Vector3(0, -29, 42), az: -24, el: 16, d: 275 }
      : camAt(p);
    const az = THREE.MathUtils.degToRad(c.az + angle * 0.48);
    const el = THREE.MathUtils.degToRad(c.el + 5);
    const d = c.d * Math.max(0.87, (0.9 * H) / W);
    camera.position.set(
      c.t.x + d * Math.cos(el) * Math.sin(az),
      c.t.y + d * Math.sin(el),
      c.t.z + d * Math.cos(el) * Math.cos(az),
    );
    camera.lookAt(c.t);
    // ---- mesh body
    const ghost = 1 - cad;
    const s = lerp(1 / 2.4, 1, grow);
    N.source.g.scale.setScalar(s);
    N.source.g.position.y = -120 * (1 - s) + 260 * (1 - ease(heroOut));
    setOp(N.source, heroOut * (1 - scoop));
    setOp(N.hFront, scoop * (1 - fire1) * ghost);
    setOp(N.hBack, scoop * (1 - fire2) * ghost);
    setOp(N.pFront, fire1 * (1 - fire2));
    setOp(N.fFront, Math.max(heroOp, fire2));
    setOp(N.fBack, Math.max(heroOp, fire2));
    frontG.position.z = 85 * spread;
    backG.position.z = -85 * spread;
    N.ruler.set(240 * s, sm(0.5, 0.9, p) * (1 - sm(2.2, 2.5, p)));

    // ---- the cut and its orange faces
    cutPlane.constant = lerp(160, 0, slice);
    const cutting = slice > 0.002;
    capA.set(cutting && heroOut * (1 - scoop) > 0.5);
    capB.set(cutting && scoop * (1 - fire1) > 0.5);
    capA.cap.position.x = capB.cap.position.x = cutPlane.constant;
    N.eggBelly._fly = N.eggHead._fly = eggs;
    const eggOp = eggs * (1 - sm(4.45, 4.62, p));
    toolState(
      N.eggBelly,
      eggOp,
      new THREE.Vector3(-420, 40, 120),
      pulse(p, 4.45, 0.06),
    );
    toolState(
      N.eggHead,
      eggOp,
      new THREE.Vector3(420, 120, 120),
      pulse(p, 4.45, 0.06),
    );

    // ---- CAD stage: sketch -> dimensions -> extrude -> room -> slide in -> subtract
    N.cadG.position.z = 130 * (1 - ease(sink));
    const skFade = 1 - sm(9.1, 9.45, p);
    const showLine = (l, t) => {
      l.visible = t > 0.001 && skFade > 0.01;
      l.geometry.setDrawRange(0, Math.ceil(l.userData.n * t) * l.userData.per);
      l.material.opacity = skFade;
    };

    showLine(N.skOutline, sm(6.25, 6.6, p));
    N.skHoles.forEach((l, i) =>
      showLine(l, sm(6.5 + i * 0.04, 6.62 + i * 0.04, p)),
    );
    showLine(N.skScreen, sm(6.62, 6.82, p));
    const dimOp = sm(6.55, 6.85, p) * (1 - extrude);
    N.dims.forEach((dd, i) => {
      const o = dimOp * (i < 2 ? 1 - room : 1);
      dd.g.visible = o > 0.01;
      dd.lines.material.opacity = o;
      dd.lab.material.opacity = (i < 2 ? 1 - room : 1) * dimOp;
    });
    N.dims[0].g.visible = N.dims[1].g.visible = dimOp > 0.01; // keep the dimension lines, swap the numbers
    N.dims[0].lines.material.opacity = N.dims[1].lines.material.opacity = dimOp;
    [N.dimR, N.dimScr].forEach((l) => {
      l.material.opacity = dimOp * (1 - extrude);
      l.visible = dimOp > 0.01;
    });
    N.dimDepth.material.opacity = sm(7.45, 7.75, p) * (1 - room);
    N.dimDepth.visible = N.dimDepth.material.opacity > 0.01;
    const ex = ease(extrude);
    N.block.g.visible = extrude > 0.001 && fire1 < 0.999;
    N.block.g.scale.set(1 + 0.012 * room, 1 + 0.007 * room, Math.max(0.01, ex));
    N.block.mesh.material.opacity = 0.85 * (1 - fire1);
    N.block.edges.material.opacity = 1 - fire1;
    N.block.mesh.material.emissive.set('#3aa0ff');
    N.block.mesh.material.emissiveIntensity = 2.2 * pulse(p, 9.8, 0.06);
    const flash1 = pulse(p, 9.8, 0.06),
      gone1 = 1 - sm(9.83, 9.95, p);
    N.pocket._fly = N.hole._fly = N.seat._fly = cutters;
    toolState(N.pocket, cutters * gone1, new THREE.Vector3(0, 0, 160), flash1);
    toolState(N.hole, cutters * gone1, new THREE.Vector3(0, 0, 200), flash1);
    toolState(N.seat, cutters * gone1, new THREE.Vector3(0, 0, 120), flash1);
    N.nest._fly = 1;
    toolState(N.nest, (nest > 0 ? 1 : 0) * gone1, new THREE.Vector3(), flash1);
    N.nest.g.scale.z = Math.max(0.02, ease(nest)); // the board's shape, grown 0.3 mm, run straight back

    // ---- posts, pins, wire, mic
    const flash2 = pulse(p, 11.25, 0.06),
      gone2 = 1 - sm(11.28, 11.42, p);
    N.small.forEach((t, i) => {
      t._fly = smalls;
      toolState(
        t,
        smalls * gone2,
        new THREE.Vector3(0, 0, i < 4 ? -260 : 300),
        flash2,
      );
    });
    N.posts.forEach((t) => {
      t._fly = 1;
      toolState(t, (posts > 0 ? 1 : 0) * gone2, new THREE.Vector3(), flash2);
      t.g.scale.z = Math.max(0.02, ease(posts));
    });
    N.pins.forEach((q, i) => {
      const t = Math.max(
        ease(sm(11.45 + i * 0.06, 11.85 + i * 0.06, p)),
        heroOp,
      );
      q.g.position.copy(q.home).add(new THREE.Vector3(0, 0, -240 * (1 - t)));
      setOp(q, Math.max(heroOp, p > 11.4 ? clamp(t * 3) : 0));
    });

    // ---- the real board and the bezel
    const bIn = Math.max(ease(screen), heroOp);
    N.boardG.position.set(0, 0, -260 * (1 - bIn));
    N.boardG.rotation.y = 0;
    const bOp = Math.max(heroOp, clamp(screen * 3));
    [N.bPcb, N.bLcd, N.bAct, N.bBack].forEach((e) => {
      e.g.position.set(0, 0, 0);
      setOp(e, bOp);
    });
    N.bezel.g.position.set(
      0,
      160 * ease(bezelOut),
      300 * (1 - ease(screen)) + 120 * ease(bezelOut),
    );
    setOp(N.bezel, clamp(screen * 3) * (1 - bezelOut));

    // ---- pouch
    pouchG.position.z = 85 * (1 - ease(land)) * (p > 1 ? 1 : 0);
    revealPlane.constant = lerp(-95, 32, gen); // keeps y < constant
    setOp(N.pouchRaw, sm(14.2, 14.3, p) * (1 - clips));
    setOp(N.pouch, Math.max(heroOp, clips));
    N.scan.visible = gen > 0.01 && gen < 0.99;
    N.scan.position.y = revealPlane.constant;
    N.ring.material.opacity = 0.9 * pulse(p, 16.85, 0.12) * sm(16.6, 16.85, p);
    N.ring.scale.setScalar(0.7 + 0.8 * sm(16.8, 17.1, p));

    ground.visible = !solo && cad < 0.01;
    N.bAct.g.children[0].material.emissiveIntensity = lit ? 1.45 : 0;
    if (solo) {
      N.fFront.obj.visible = N.fBack.obj.visible = N.pouch.obj.visible = false;
      N.pins.forEach((q) => (q.obj.visible = false));
    }
    renderer.render(scene, camera);
  }
}
