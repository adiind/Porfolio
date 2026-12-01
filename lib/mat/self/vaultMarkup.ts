/**
 * The words and the markup of what is inside the Self vault (see ./vault.ts, which shows it over the 3D mat and moves
 * it). Kept apart from that file, with no styles and no page in it, so the phone and no-3D home can show the very same
 * thing: scripts/phone/make-self.mjs writes this markup to public/home-flat/self-scroll.json (and ./vault.css beside it),
 * and lib/mat/self/selfPhone.test.ts fails when those copies fall behind.
 */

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
 * `file` is the one to use on the dark vault: each company's own white version wherever it publishes one
 * (PostHog's rule: always white on dark), its colour mark otherwise (Claude's spark, Slack's hash: no white version).
 * `h` evens out their optical size (wide marks a little lower). A tool whose icon is missing shows its name only
 * (vault.ts takes the broken picture out).
 */
const TOOLS: Array<{ name: string; file: string; h: number }> = [
  { name: 'Figma', file: 'figma-white.svg', h: 24 },
  { name: 'Linear', file: 'linear-white.svg', h: 22 },
  { name: 'Claude Code', file: 'claude-code.svg', h: 23 },
  { name: 'OpenRouter', file: 'openrouter-white.svg', h: 18 },
  { name: 'GitHub', file: 'github-white.svg', h: 22 },
  { name: 'Slack', file: 'slack.svg', h: 22 },
  { name: 'PostHog', file: 'posthog-white.svg', h: 17 },
];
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

/**
 * Self's real logo for one place in the vault: as drawn on cream at the top (its own black and mint), or white with its
 * mint dot on the dark vault beside DeleteMe. `svg` is public/images/self-logo.svg; `id` keeps its gradient's name apart.
 */
export function selfMark(svg: string, white: boolean, id: string): string {
  return (white ? svg.replace(/fill="#000"/g, 'fill="#fff"') : svg)
    .replace(/id="a"/g, `id="${id}"`).replace(/url\(#a\)/g, `url(#${id})`)
    .replace('<svg ', '<svg viewBox="0 0 192 72" aria-hidden="true" focusable="false" ');
}

/** The whole inside of the vault. With Self's logo file's text the two logos are drawn in; without it their places are left for vault.ts to fill. */
export function vaultMarkup(selfLogoSvg?: string): string {
  const ink = selfLogoSvg ? selfMark(selfLogoSvg, false, 'sv-self-ink') : '';
  const white = selfLogoSvg ? selfMark(selfLogoSvg, true, 'sv-self-white') : '';
  return `
  <p class="sv-role"><span class="sv-role-when">2026</span><span>AI Product Manager intern at</span><span class="sv-self sv-self-ink" role="img" aria-label="Self">${ink}</span></p>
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
      <p class="sv-kicker sv-lockup"><span class="sv-self sv-self-white" role="img" aria-label="Self">${white}</span><span class="sv-x" aria-hidden="true">×</span><img class="sv-deleteme" src="${PICTURES.deleteme}" alt="DeleteMe"></p>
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
    <ul class="sv-tools" aria-label="Tools"><li class="sv-tools-k" aria-hidden="true">Tools</li>${TOOLS.map((t) => `<li><img class="sv-tool-icon" src="${toolFile(t.file)}" alt="" draggable="false" style="--ih:${t.h}px"><span>${t.name}</span></li>`).join('')}</ul>
  </div>`;
}

/** how the cards are dealt (vault.ts) */
export { CARDS, DEAL_ORDER };
