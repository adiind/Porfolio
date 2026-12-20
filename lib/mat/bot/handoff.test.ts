// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { outputs } from '../../../scripts/bot/make-first-frame.mjs';

describe('the move into the Bot page', () => {
  it('is the same code in the Bot page and the phone home as in handoff.ts (else: node scripts/bot/make-first-frame.mjs --code)', async () => {
    const want = await outputs();
    expect(readFileSync('public/work/bot/index.html', 'utf8') === want.page).toBe(true);
    expect(readFileSync('public/home-flat/bot-handoff.js', 'utf8') === want.phone).toBe(true);
  });
});
