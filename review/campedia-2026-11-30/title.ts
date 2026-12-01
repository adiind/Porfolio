// Cuts the lettering out of the real poster, one piece per letter, so the title can assemble.
type Piece = { el: HTMLCanvasElement; x: number; y: number; w: number; h: number; word: number };

const AREA = { x: 140, y: 185, w: 830, h: 195 };

export function cutTitle(poster: HTMLImageElement, host: HTMLElement) {
  const { w, h } = AREA;
  const source = document.createElement('canvas');
  source.width = w; source.height = h;
  const context = source.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(poster, AREA.x, AREA.y, w, h, 0, 0, w, h);
  const pixels = context.getImageData(0, 0, w, h).data;
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const low = Math.min(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]);
    ink[i] = Math.round(Math.min(1, Math.max(0, (232 - low) / 170)) * 255);
  }
  const label = new Int32Array(w * h);
  const found: { id: number; x0: number; x1: number; y0: number; y1: number; area: number }[] = [];
  for (let start = 0; start < w * h; start++) {
    if (label[start] || ink[start] < 128) continue;
    const box = { id: found.length + 1, x0: w, x1: 0, y0: h, y1: 0, area: 0 };
    const stack = [start];
    label[start] = box.id;
    while (stack.length) {
      const at = stack.pop()!, x = at % w, y = (at / w) | 0;
      box.area++;
      box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x);
      box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
      for (const next of [x > 0 ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w]) {
        if (next >= 0 && next < w * h && !label[next] && ink[next] >= 128) { label[next] = box.id; stack.push(next); }
      }
    }
    found.push(box);
  }
  const letters = found.filter((b) => b.area > 250).sort((a, b) => a.x0 - b.x0);

  // Soft edge pixels belong to the nearest letter.
  for (let pass = 0; pass < 2; pass++) {
    const grown = label.slice();
    for (let i = w; i < w * h - w; i++) {
      if (!label[i] && ink[i]) grown[i] = label[i - 1] || label[i + 1] || label[i - w] || label[i + w];
    }
    label.set(grown);
  }

  // Word breaks are the two widest gaps: MUSEUM | of | YOU.
  const gaps = letters.slice(1).map((b, i) => ({ at: i + 1, gap: b.x0 - letters[i].x1 })).sort((a, b) => b.gap - a.gap);
  // The poster's lettering is M-U-S-E-U-M, o-f, Y-O-U; the widest-gap guess can land inside MUSEUM, so trust the known shape.
  const breaks = letters.length === 11 ? [6, 8] : gaps.slice(0, 2).map((g) => g.at).sort((a, b) => a - b);

  const pieces: Piece[] = letters.map((box, index) => {
    const x0 = Math.max(0, box.x0 - 2), y0 = Math.max(0, box.y0 - 2);
    const bw = Math.min(w, box.x1 + 3) - x0, bh = Math.min(h, box.y1 + 3) - y0;
    const el = document.createElement('canvas');
    el.className = 'letter';
    el.width = bw; el.height = bh;
    const out = el.getContext('2d')!;
    const data = out.createImageData(bw, bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const from = (y0 + y) * w + x0 + x, to = (y * bw + x) * 4;
      if (label[from] !== box.id) continue;
      const red = pixels[from * 4] - pixels[from * 4 + 2] > 60;
      data.data.set(red ? [177, 13, 61, ink[from]] : [20, 16, 24, ink[from]], to);
    }
    out.putImageData(data, 0, 0);
    host.append(el);
    return { el, x: x0, y: y0, w: bw, h: bh, word: index < breaks[0] ? 0 : index < breaks[1] ? 1 : 2 };
  });

  let placed: { left: number; top: number; scale: number }[] = [];
  function layout() {
    const width = host.clientWidth;
    const narrow = width < 680;
    const words = [0, 1, 2].map((word) => {
      const own = pieces.filter((p) => p.word === word);
      return { x0: Math.min(...own.map((p) => p.x)), x1: Math.max(...own.map((p) => p.x + p.w)) };
    });
    const top = Math.min(...pieces.map((p) => p.y));
    const bottom = Math.max(...pieces.map((p) => p.y + p.h));
    const first = words[0].x1 - words[0].x0, rest = words[2].x1 - words[1].x0;
    const full = words[2].x1 - words[0].x0;
    const scale = narrow ? (width * 0.9) / Math.max(first, rest) : Math.min(width * 0.7, 1000, innerHeight * 1.35) / full;
    placed = pieces.map((p) => {
      const line = narrow && p.word > 0 ? 1 : 0;
      const originX = !narrow ? (width - full * scale) / 2 - words[0].x0 * scale
        : line ? (width - rest * scale) / 2 - words[1].x0 * scale
        : (width - first * scale) / 2 - words[0].x0 * scale;
      return { left: originX + p.x * scale, top: (p.y - top) * scale + line * (bottom - top) * scale * 0.82, scale };
    });
    pieces.forEach((p, i) => {
      Object.assign(p.el.style, { left: `${placed[i].left}px`, top: `${placed[i].top}px`, width: `${p.w * scale}px`, height: `${p.h * scale}px` });
    });
    host.style.height = `${Math.max(...placed.map((p, i) => p.top + pieces[i].h * scale))}px`;
  }

  /** time: seconds into the opening. Letters fly in from all round and lock together. */
  function paint(time: number) {
    pieces.forEach(({ el }, index) => {
      const phase = 1 - (1 - Math.min(1, Math.max(0, (time - 0.9 - index * 0.085) / 0.95))) ** 3;
      const off = 1 - phase;
      const angle = index * 2.4;
      el.style.visibility = phase > 0 ? 'visible' : 'hidden';
      el.style.transform = `perspective(600px) translate3d(${Math.cos(angle) * off * 260}px,${(Math.sin(angle) * 210 + 120) * off}px,${off * 180}px) rotate(${Math.sin(angle) * off * 70}deg) rotateY(${off * (index % 2 ? 160 : -160)}deg)`;
    });
  }

  layout();
  return { layout, paint, count: pieces.length };
}
