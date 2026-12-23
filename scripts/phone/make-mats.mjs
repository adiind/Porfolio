// The phone home's cutting mats are drawn by the 3D home's own code: this writes public/home-flat/cutting-mat.js from
// lib/mat/cuttingMat.ts. Run it again whenever that file changes (lib/mat/cuttingMat.test.ts fails until then).
//   node scripts/phone/make-mats.mjs
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
export async function output() {
  const out = await build({ entryPoints: [at('lib/mat/cuttingMat.ts')], bundle: true, write: false, format: 'iife', globalName: 'CuttingMat', minify: true, target: 'es2020', legalComments: 'none' });
  return `/* Written by scripts/phone/make-mats.mjs from lib/mat/cuttingMat.ts. Do not edit by hand. */\n${out.outputFiles[0].text}`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(at('public/home-flat/cutting-mat.js'), await output()); console.log('wrote public/home-flat/cutting-mat.js'); }
