/**
 * What is inside the Self vault: his role at the top, Agent Vault on the left, Privacy Agent on the right.
 * selfPlay.ts calls createInside(root) once, play() when the camera is inside, reset() on leaving.
 *
 * The site's own language only (no new type, colour or component):
 * - type: 'FB Bricolage' 800 for headings (as "Hi, I'm Adi."), 'FB Geist' 500-600 for everything else;
 * - paper #fbf6ea with its cut edge #e3d9c0 and the navy shadow (lib/mat/wordPieces.ts); the role strip at the top is
 *   the home's Self strip ("... at" + the real Self logo on cream) carrying the facts card's line (2026, AI Product
 *   Manager intern, Self);
 * - Self's own card colours from lib/mat/selfCards.ts + public/home-flat/self-cards.css: art panel #d9f6e8, the dark
 *   "role" card #084c38 with white words and #a5f4d4 kicker, green #065c46 for words on paper, #008d68 for marks;
 * - the white way-on pill with the arrow (fb-pill fb-pill--open, components/flipbook/flipbook.css), as the live
 *   "Visit Agent Vault" pill is; words from public/data/self-story.json and Adi's own words (2026-12-01).
 * - the four payment cards (Adi: "give each agent different color card") are drawn the way agentvault.io draws its
 *   own agent cards, one colour each (agentvault.io, read 2026-12-01); that look is print on an object only.
 * - Agent Vault facts only from agentvault.io and its docs: stand-in details, the kill switch, "Require confirmation
 *   above" a set amount, the per-transaction cap, all by the site's own names. No amounts anywhere (none invented),
 *   no enclave (the company's own pages disagree), no site numbers.
 *
 * Motion: the settled layout is the CSS resting state. play() runs transform and clip animations from an offset back
 * to rest (Web Animations, no opacity), reset() cancels them. Nothing loops. Reduced motion: the settled state only.
 */
import './vault.css';

export interface Inside { play(): void; reset(): void }

// (one static address each: Vite resolves these at build time)
const PICTURES = {
  claude: '/images/mat/self/clawd.png',
  grok: '/images/mat/self/grok.png',
  dots: '/images/mat/self/dots.webp',
  muse: '/images/mat/self/muse.webp',
  deleteme: '/images/mat/self/deleteme-white.png',
};

/**
 * The four agents in the line: each company's own picture (THIRD_PARTY_NOTICES.md), never redrawn. Muse is Meta's
 * Jolly, only made smaller (300 px tall).
 * Claude's is the 4x copy of Anthropic's own crop, drawn pixel-sharp.
 */
const AGENTS = [
  { name: 'Claude', src: PICTURES.claude, h: 0.27, aspect: 580 / 388, pixel: true },
  { name: 'Grok Bot', src: PICTURES.grok, h: 0.38, aspect: 226 / 198, pixel: false },
  { name: 'Muse', src: PICTURES.muse, h: 0.47, aspect: 269 / 300, pixel: false },
  { name: 'dots', src: PICTURES.dots, h: 0.43, aspect: 1, pixel: false },
];
/**
 * Each agent's own card, drawn the way agentvault.io draws its agent cards (agentvault.io, read 2026-12-01):
 * ISO card shape, a radial light at 78% across from a bright ground to a deep colour, the V mark and "Agent Vault",
 * the agent's name in capitals, a thin outline chip, a mock token where the number would be, VISA. Three colours are
 * the site's own (procurement orange, research plum, shopping violet); the blue is the site's own aura blue, deepened
 * by us (#0d1b4f). The first three tokens are the site's own samples; the fourth is ours, in its token grammar.
 */
const CARDS = [
  { ground: '#c2410c', deep: '#4a1604', token: 'av_card_1_number_u7x2k' },
  { ground: '#4775ef', deep: '#0d1b4f', token: 'av_card_2_number_k9d4v' },
  { ground: '#b0338f', deep: '#3d0a34', token: 'av_card_3_number_p5r1m' },
  { ground: '#7a4fe0', deep: '#180c4a', token: 'av_card_4_number_h6t3w' },
];
const CARD_TURN = [-4, 3, -3, 4];
const DEAL_ORDER = [0, 3, 1, 2];
const DETAILS = ['Name', 'Home address', 'Phone number', 'Email'];
const BAR = [0.62, 0.92, 0.7, 0.82];
/** Agent Vault's V mark (from agentvault.io), in white for the cards. */
const V_MARK = '<svg class="sv-pay-v" viewBox="0 0 33 22" aria-hidden="true"><path fill="#fff" d="M5.77832 0C6.13608 0 6.46706 0.190916 6.64551 0.500977L12.8555 11.2969C13.2105 11.9141 13.2104 12.6737 12.8555 13.291L10.6377 17.1475H21.5166L19.2988 13.291C18.9439 12.6737 18.9438 11.9141 19.2988 11.2969L25.5088 0.500977C25.6872 0.190922 26.0182 0 26.376 0H32.1543L19.7871 21.499C19.6086 21.8088 19.2785 22 18.9209 22H13.2334C12.8757 22 12.5446 21.8091 12.3662 21.499L0 0H5.77832Z"/></svg>';
const CHIP = '<svg class="sv-pay-chip" viewBox="0 0 34 26" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.3" aria-hidden="true"><rect x="1" y="1" width="32" height="24" rx="5"/><path d="M1 13h10M23 13h10M11 1v24M23 1v24"/></svg>';

/** His part, his verbs kept: Agent Vault from public/data/self-story.json; Privacy Agent in his words (2026-12-01). */
const PART_VAULT: Array<[string, string]> = [
  ['Tested', 'Agent Vault'],
  ['Helped shape', 'Its pitch'],
  ['Built', 'AI workflows'],
  ['Defined', 'Behavior and evaluations'],
];
const PART_PRIVACY: Array<[string, string]> = [
  ['Prototyped', '<span>Evals · Human-in-the-loop</span><span>Dashboard · Specs</span>'],
  ['Made', 'The self-improving agentic flow'],
  ['Aided', 'Its data architecture'],
];

/**
 * The tools of the whole Self role, in his order and spelling (Adi, 2026-12-01: "add in icons for all of them"), each
 * with its own official icon from public/images/mat/self/tools (THIRD_PARTY_NOTICES.md), used as the file is: never recoloured or redrawn.
 * `try` is the order of files to use on the dark vault: each company's own white version wherever it publishes one
 * (PostHog's rule: always white on dark), its colour mark otherwise (Claude's spark, Slack's hash: no white version).
 * `h` evens out their optical size (wide marks a little lower). A tool whose icon is missing shows its name only.
 */
const TOOLS: Array<{ name: string; try: string[]; h: number }> = [
  { name: 'Figma', try: ['figma-white.svg'], h: 24 },
  { name: 'Linear', try: ['linear-white.svg'], h: 22 },
  { name: 'Claude Code', try: ['claude-code.svg'], h: 23 },
  { name: 'OpenRouter', try: ['openrouter-white.svg'], h: 18 },
  { name: 'GitHub', try: ['github-white.svg'], h: 22 },
  { name: 'Slack', try: ['slack.svg'], h: 22 },
  { name: 'PostHog', try: ['posthog-white.svg'], h: 17 },
];
// (a runtime address, not a Vite import, so a missing file only drops its icon; built by joining strings because Vite
// rewrites a literal folder address and drops its last slash)
const toolFile = (file: string) => `/images/mat/self/tools/${file}`;

const ARROW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>';
const CHECK = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#008d68" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5"/></svg>';

function payCard(i: number): string {
  const { ground, deep, token } = CARDS[i];
  return `<div class="sv-pay" style="--ground:${ground};--deep:${deep}"><span class="sv-pay-top">${V_MARK}<span class="sv-pay-word">Agent Vault</span></span>${CHIP}<span class="sv-pay-name">${AGENTS[i].name}</span><span class="sv-pay-foot"><span class="sv-pay-num">${token}</span><span>VISA</span></span></div>`;
}

function part(rows: Array<[string, string]>): string {
  return `<div class="sv-part"><p class="sv-part-k"><span class="sv-part-role">AI product manager</span><span>My part</span></p>
    <dl class="sv-did">${rows.map(([verb, what]) => `<div><dt>${verb}</dt><dd>${what}</dd></div>`).join('')}</dl></div>`;
}

const GLIDE = 'cubic-bezier(.16,1,.3,1)';

export function createInside(root: HTMLElement): Inside {
  root.innerHTML = `
  <p class="sv-role"><span class="sv-role-when">2026</span><span>AI Product Manager intern at</span><span class="sv-self sv-self-ink" role="img" aria-label="Self"></span></p>
  <div class="sv-vault">
    <section class="sv-half" aria-labelledby="sv-av">
      <p class="sv-kicker">Agents that can pay</p>
      <div class="sv-head"><h2 class="sv-title" id="sv-av">Agent Vault</h2><a class="sv-pill" href="https://agentvault.io/" target="_blank" rel="noopener noreferrer">Visit Agent Vault ${ARROW}</a></div>
      <div class="sv-paper">
        <div class="sv-panel sv-agents" role="img" aria-label="Four AI agents in a line, Claude, Grok Bot, Muse and dots, each handed its own Agent Vault card with stand-in details.">
          ${AGENTS.map((a, i) => `<div class="sv-agent" style="--i:${i};--h:${a.h};--a:${a.aspect}"><span class="sv-name">${a.name}</span><div class="sv-art"><img src="${a.src}" alt="" draggable="false"${a.pixel ? ' class="sv-pixel"' : ''}></div></div>`).join('')}
          ${AGENTS.map((_, i) => `<div class="sv-deal" style="--i:${i};--r:${CARD_TURN[i]}deg">${payCard(i)}</div>`).join('')}
        </div>
        <p class="sv-line">An AI agent logs in and checks out on your behalf, using stand-in details. You stay in control:</p>
        <p class="sv-extra sv-controls"><span class="sv-switch" aria-hidden="true"><i></i></span><b>Kill switch</b><span class="sv-tab">Require confirmation above a set amount</span><span class="sv-tab sv-tab-tall">Per-transaction cap</span></p>
        ${part(PART_VAULT)}
      </div>
    </section>
    <section class="sv-half" aria-labelledby="sv-pa">
      <p class="sv-kicker sv-lockup"><span class="sv-self sv-self-white" role="img" aria-label="Self"></span><span class="sv-x" aria-hidden="true">×</span><img class="sv-deleteme" src="${PICTURES.deleteme}" alt="DeleteMe"></p>
      <div class="sv-head"><h2 class="sv-title" id="sv-pa">Privacy Agent</h2></div>
      <div class="sv-paper">
        <div class="sv-panel sv-privacy" role="img" aria-label="Your name, home address, phone number and email, found online, then deleted.">
          <div class="sv-slip">
            <p class="sv-slip-head">Found online</p>
            <ul class="sv-rows">${DETAILS.map((d, i) => `<li><span class="sv-row-k">${d}</span><span class="sv-row-v"><i style="--w:${BAR[i]}"></i></span><span class="sv-row-done">${CHECK}Deleted</span></li>`).join('')}</ul>
          </div>
        </div>
        <p class="sv-line">It finds your details on the internet and deletes them.</p>
        <p class="sv-extra sv-led">What this work led to: <a class="sv-link" href="https://self.xyz/cpa" target="_blank" rel="noopener noreferrer">Crypto Privacy Agent ${ARROW}</a>, announced by Self and DeleteMe on 27 Nov 2026.</p>
        ${part(PART_PRIVACY)}
      </div>
    </section>
    <ul class="sv-tools" aria-label="Tools"><li class="sv-tools-k" aria-hidden="true">Tools</li>${TOOLS.map((t) => `<li><img class="sv-tool-icon" alt="" data-wait="true" draggable="false" style="--ih:${t.h}px"><span>${t.name}</span></li>`).join('')}</ul>
  </div>`;

  // Self's real logo, inline: as drawn on cream at the top (its own black and mint), and white with its mint dot on the
  // dark vault beside DeleteMe
  fetch('/images/self-logo.svg').then((r) => r.text()).then((svg) => {
    const mark = (white: boolean, id: string) => (white ? svg.replace(/fill="#000"/g, 'fill="#fff"') : svg)
      .replace(/id="a"/g, `id="${id}"`).replace(/url\(#a\)/g, `url(#${id})`)
      .replace('<svg ', '<svg viewBox="0 0 192 72" aria-hidden="true" focusable="false" ');
    root.querySelector('.sv-self-ink')!.innerHTML = mark(false, 'sv-self-ink');
    root.querySelector('.sv-self-white')!.innerHTML = mark(true, 'sv-self-white');
  }).catch(() => { root.querySelectorAll('.sv-self').forEach((el) => { el.textContent = 'Self'; }); });

  // each tool's own icon: the first file in its list that exists; none, and the slot goes (its name stays)
  root.querySelectorAll<HTMLImageElement>('.sv-tool-icon').forEach((icon, i) => {
    const files = [...TOOLS[i].try];
    const next = () => {
      const file = files.shift();
      if (!file) { icon.remove(); return; }
      const probe = new Image();
      probe.onload = () => { icon.src = probe.src; delete icon.dataset.wait; };
      probe.onerror = next;
      probe.src = toolFile(file);
    };
    next();
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let running: Animation[] = [];
  const run = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => { running.push(el.animate(frames, { fill: 'backwards', ...options })); };

  // while the vault is shut (#self-vault sits at opacity 0 over the mat) its links must not take the keyboard's focus
  root.inert = true;
  const stop = () => { running.forEach((a) => a.cancel()); running = []; };
  function reset() { stop(); root.inert = true; }

  function play() {
    stop();
    root.inert = false;
    if (reduced.matches) return;
    // the two halves rise into place together, the right a beat behind (his role at the top stays put: read first)
    root.querySelectorAll('.sv-half').forEach((half, i) => run(half, [{ transform: 'translateY(26px)' }, { transform: 'none' }], { duration: 1000, delay: i * 70, easing: GLIDE }));

    // the vault deals: each card comes up from below the tray and lands at its agent's feet, in an arc
    const panel = root.querySelector('.sv-agents') as HTMLElement;
    const pw = panel.clientWidth; const ph = panel.clientHeight;
    root.querySelectorAll<HTMLElement>('.sv-deal').forEach((deal, i) => {
      const card = deal.firstElementChild as HTMLElement;
      const cut = CARDS[i].deep;
      const cx = deal.offsetLeft + deal.offsetWidth / 2; const cy = deal.offsetTop + deal.offsetHeight / 2;
      // start below the tray, under its own agent and a little toward the middle (so it never rises across a neighbour's card)
      const sx = (pw / 2 - cx) * 0.35; const sy = ph + deal.offsetHeight * 0.9 - cy;
      const kx = sx * 0.42; const ky = -ph * 0.36; // the arc's pull: up past the spot, then down onto it
      const spin = (cx < pw / 2 ? -1 : 1) * 16;
      const steps = 24; const path: Keyframe[] = []; const shade: Keyframe[] = [];
      for (let s = 0; s <= steps; s += 1) {
        const u = s / steps; const v = 1 - u;
        const x = v * v * sx + 2 * v * u * kx; const y = v * v * sy + 2 * v * u * ky;
        const lift = Math.sin(Math.PI * Math.min(1, u * 1.15));
        path.push({ offset: u, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(spin * v).toFixed(2)}deg)` });
        shade.push({ offset: u, boxShadow: `-1.5px 2px 0 ${cut},${(-2 - 10 * lift).toFixed(1)}px ${(4 + 16 * lift).toFixed(1)}px ${(6 + 14 * lift).toFixed(1)}px -2px rgba(2,10,44,${(0.42 - 0.14 * lift).toFixed(2)})` });
      }
      // the outer two first, then the inner two, so no card ever crosses one that has already landed
      const timing = { duration: 950, delay: 260 + DEAL_ORDER.indexOf(i) * 110, easing: GLIDE };
      run(deal, path, timing);
      run(card, shade, timing);
    });

    // the privacy agent: each detail it found is wiped away and marked deleted, one after another
    root.querySelectorAll<HTMLElement>('.sv-rows li').forEach((row, i) => {
      const at = 420 + i * 170;
      run(row.querySelector('.sv-row-v i')!, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 520, delay: at, easing: GLIDE });
      run(row.querySelector('.sv-row-done')!, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 520, delay: at + 170, easing: GLIDE });
    });
  }

  return { play, reset };
}
