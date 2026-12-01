// Writes Self's phone scroll: the inside of the Self vault as the phone and no-3D home show it.
//
//   node scripts/phone/make-self.mjs
//
// It is the 3D home's own vault, not a copy typed again: the markup from lib/mat/self/vaultMarkup.ts (with Self's logo
// drawn in, in self-scroll.json) and the styles of lib/mat/self/vault.css (self-vault.css). public/home-flat/self-cards.js loads both when Self is opened and
// public/home-flat/self-cards.css lays them out in one column. Run it again whenever the vault's words, pictures or
// styles change (lib/mat/self/selfPhone.test.ts says when).
import { buildSync } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const built = buildSync({ entryPoints: ['lib/mat/self/vaultMarkup.ts'], bundle: true, format: 'esm', write: false, platform: 'neutral' });
const { vaultMarkup } = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
const out = path.resolve('public/home-flat');
const NOTE = 'Written by scripts/phone/make-self.mjs from lib/mat/self/. Do not edit by hand.';
writeFileSync(path.join(out, 'self-scroll.json'), `${JSON.stringify({ note: NOTE, html: vaultMarkup(readFileSync('public/images/self-logo.svg', 'utf8')) }, null, 1)}\n`);
writeFileSync(path.join(out, 'self-vault.css'), `/* ${NOTE} */\n${readFileSync('lib/mat/self/vault.css', 'utf8')}`);
console.log('wrote self-scroll.json and self-vault.css');
