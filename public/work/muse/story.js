const $ = (s) => document.querySelector(s);
const card = $('article'),
  action = $('#action'),
  photos = $('#photos');
const parts = '/images/flipbook/muse/parts/';
const stops = [
  [0, $('h1').textContent, $('p').textContent],
  [
    0,
    'A screen on my desk',
    'I got Meta’s Muse Gadget SDK running on a 2.8-inch touchscreen. My first idea was a tiny computer with eyes. But Muse already had a face.',
  ],
  [
    0,
    'Where does the screen go?',
    'I asked for four AI concepts. I picked Hoodling, then tried something different. What if the mascot carried the screen in its belly?',
    '“can you just generate this as an image with the screen in the middle”',
    ['concept-hoodling', 'concept-pebble', 'concept-pixel', 'concept-ribbon'],
  ],
  [
    2,
    'The shape I liked',
    'I gave Codex a 10 cm mascot mesh. The board alone was almost 9 cm tall. We scaled the character up to 24 cm.',
    '“Blender (headless Python) for mesh work, Fusion 360 via MCP for parametric parts.”',
  ],
  [
    3,
    'Solid all the way through',
    'Slice through the sculpt and the problem is obvious. The orange is solid material. Where would the board and wires go?',
  ],
  [
    5,
    'Room inside',
    'I asked Codex to hollow out the head and belly in Blender. That left space for the electronics without changing the silhouette.',
  ],
  [
    7,
    'A drawing I could trust',
    'I sent Codex to the manufacturer’s drawing for the dimensions. The board is 50 × 86 mm. The mounting holes are 42 × 78 mm apart.',
  ],
  [
    8,
    'A copy of the board',
    'I had Codex turn the drawing into a 10.6 mm thick block. Add 0.3 mm of clearance on each side and it becomes a cutting tool.',
    '“Measure first, then build. Never invent numbers.”',
  ],
  [
    10,
    'The cut',
    'Subtracting a copy of the board left a pocket and a ledge for it to sit on. I used Fusion for the separate frame around the glass.',
  ],
  [
    12,
    'My screwdriver wouldn’t fit',
    'Both halves failed the mesh checks. I caught something else. My screwdriver couldn’t reach the screws. We replaced the screws with four removable pins.',
  ],
  [
    13,
    'A body I can reopen',
    'I printed the two halves. Now I could pull the body apart, get to the screen mounts and keep working on the electronics.',
  ],
  [
    17,
    'A pocket for Muse',
    'I wanted the frame to look soft. Tripo made a pouch from four views. When the agent stretched it to fit, I had it restore the shape and change the clips instead.',
  ],
  [
    18,
    'One press to wake up',
    'I wired up a physical button and tested it on my desk. I could wake Muse and press to talk. Try the button here to replay the wake-up.',
  ],
  [
    18,
    'In my hand',
    'The screen still runs Meta’s Muse. What changed for me is that I can reach across my desk and pick it up.',
    null,
    ['muse-real'],
  ],
];
const last = stops.length - 1,
  reduced = matchMedia('(prefers-reduced-motion: reduce)');
let current = -1,
  position = 0,
  render,
  awake = false,
  stride,
  angle = 0;
function go(i) {
  window.scrollTo({
    top: Math.max(0, Math.min(last, i)) * stride,
    behavior: reduced.matches ? 'instant' : 'smooth',
  });
}
const ticks = stops.map(([, title], i) => {
  const b = document.createElement('button');
  b.title = title;
  b.setAttribute('aria-label', title);
  b.onclick = () => go(i);
  $('#track').append(b);
  return b;
});
function update() {
  position = Math.min(last, Math.max(0, scrollY / stride));
  const i = Math.round(position);
  if (i !== current) {
    current = i;
    angle = 0;
    awake = false;
    const [, title, text, quote, images] = stops[i];
    card.classList.toggle('hero', i === 0);
    $('h1').textContent = title;
    $('p').textContent = text;
    $('blockquote').textContent = quote || '';
    $('blockquote').hidden = !quote;
    action.hidden = ![0, 7, 12, last].includes(i);
    action.textContent =
      i === 0
        ? 'Build Muse →'
        : i === 7
          ? 'Cut the pocket →'
          : i === 12
            ? 'Wake Muse'
            : 'Start again ↺';
    window.__portfolioAnalytics?.track('muse_step_viewed', { step: i + 1, steps: stops.length, title });
    $('#prev').disabled = !i;
    $('#next').disabled = i === last;
    ticks.forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
    photos.replaceChildren();
    images?.forEach((name, j) => {
      const img = new Image();
      img.src = parts + name + '.webp';
      img.alt =
        name === 'muse-real'
          ? 'The finished print in my hand'
          : 'AI concept, ' + name.split('-')[1];
      img.style.cssText =
        '--x:' +
        (j % 2 ? 70 : 30) +
        '%;--y:' +
        (j < 2 ? 30 : 70) +
        '%;--a:' +
        [-7, 5, 3, -4][j] +
        'deg';
      photos.append(img);
    });
    $('canvas').style.visibility = images ? 'hidden' : '';
    $('#fallback').hidden = !!images;
  }
  const f = reduced.matches ? i : position,
    k = Math.floor(f);
  // The concept sheet covers the transition from the board to the bare sculpt.
  let p = stops[k][0] + ((stops[k + 1]?.[0] ?? 18) - stops[k][0]) * (f - k);
  if (i === 3 && k === 2) p = 1 + (f - 2.5) * 2;
  if (k === 7) p = 8 + Math.sqrt(f - k) * 2;
  render?.(p, i === 1, angle, i !== 12 || awake);
}
function size() {
  stride = Math.round(innerHeight * 0.67);
  document.body.style.height = innerHeight + stride * last + 'px';
  if (current >= 0) scrollTo(0, position * stride);
  update();
}
size();
window.__portfolioAnalytics?.trackEngagement('project', 'muse', { section: 'app_muse' });
addEventListener('resize', size);
addEventListener('scroll', update, { passive: true });
$('#next').onclick = () => go(current + 1);
$('#prev').onclick = () => go(current - 1);
action.onclick = () => {
  if (current === 12 && !awake) {
    awake = true;
    action.textContent = 'See the print →';
    update();
  } else go(current === last ? 0 : current + 1);
};
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('.back').click();
  const jump = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowUp: -1,
    ArrowDown: 1,
    PageUp: -1,
    PageDown: 1,
  }[e.key];
  if (jump) {
    e.preventDefault();
    go(current + jump);
  }
});
const stage = $('#stage');
let start;
stage.onpointerdown = (e) => {
  stage.setPointerCapture(e.pointerId);
  start = e.clientX - angle;
};
stage.onpointermove = (e) => {
  if (stage.hasPointerCapture(e.pointerId)) {
    angle = e.clientX - start;
    update();
  }
};
import('./model.js')
  .then((m) =>
    m.init((draw) => {
      render = draw;
      update();
    }, fail),
  )
  .catch(fail);
function fail(error) {
  removeEventListener('scroll', update);
  removeEventListener('resize', size);
  console.warn(error);
  stage.classList.add('failed');
  $('canvas').removeAttribute('style');
  stage.onpointermove = null;
  stage.onpointerdown = null;
  photos.replaceChildren();
  $('#fallback').hidden = false;
  action.hidden = true;
  $('#fallback').src = parts + 'muse-real.webp';
  $('nav').hidden = true;
  card.innerHTML =
    '<h1>Muse</h1><p>This browser couldn’t open the 3D model.</p><p><a href="/book/muse">Read the book →</a></p>';
  document.body.style.height = '100vh';
}
