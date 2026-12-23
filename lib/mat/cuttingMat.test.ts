// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { output } from '../../scripts/phone/make-mats.mjs';

describe('the cutting mats', () => {
  it('are the same drawing on the phone home as on the 3D home (else: node scripts/phone/make-mats.mjs)', async () => {
    expect(readFileSync('public/home-flat/cutting-mat.js', 'utf8') === await output()).toBe(true);
  });
});
