import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { vaultMarkup } from './vaultMarkup';

const NOTE = 'Written by scripts/phone/make-self.mjs from lib/mat/self/. Do not edit by hand.';

describe('Self on the phone home page', () => {
  const markup = vaultMarkup(readFileSync('public/images/self-logo.svg', 'utf8'));

  it('shows the same vault as the 3D home (run `node scripts/phone/make-self.mjs` after changing it)', () => {
    expect(JSON.parse(readFileSync('public/home-flat/self-scroll.json', 'utf8'))).toEqual({ note: NOTE, html: markup });
    expect(readFileSync('public/home-flat/self-vault.css', 'utf8')).toBe(`/* ${NOTE} */\n${readFileSync('lib/mat/self/vault.css', 'utf8')}`);
  });

  it('has every picture it shows', () => {
    const pictures = [...markup.matchAll(/src="(\/[^"]+)"/g)].map((m) => m[1]);
    expect(pictures.length).toBeGreaterThanOrEqual(12);
    for (const src of pictures) expect(existsSync(`public${src}`), src).toBe(true);
  });

  it('says his role, both projects, his part in his words, and his tools', () => {
    for (const words of ['AI Product Manager intern at', 'Agent Vault', 'Privacy Agent', 'My part', 'Evals', 'Human-in-the-loop', 'Dashboard', 'Specs', 'self-improving agentic flow', 'data architecture', 'Figma', 'Linear', 'Claude Code', 'OpenRouter', 'GitHub', 'Slack', 'PostHog']) {
      expect(markup, words).toContain(words);
    }
  });
});
