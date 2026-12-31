// Arma la app: junta todo el código, los estilos y las letras en la carpeta dist/ (sin nada de internet).
//   node build.mjs            → dist/
//   node build.mjs --single   → además dist/alebria.html (un solo archivo)
//   node build.mjs --serve    → servidor local para probar
import { build, context } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url)), web = join(root, 'web'), out = join(root, 'dist'), dev = process.argv.includes('--serve') || process.argv.includes('--dev');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });

// Letras (todas con licencia libre SIL OFL), solo el alfabeto latino.
const FONTS = [['Chango', 'chango', 400], ['Outfit', 'outfit', 500], ['Outfit', 'outfit', 600], ['Outfit', 'outfit', 700], ['Outfit', 'outfit', 800], ['Grenze Gotisch', 'grenze-gotisch', 700], ['Bungee', 'bungee', 400], ['Bowlby One', 'bowlby-one', 400], ['Sansita Swashed', 'sansita-swashed', 800], ['Shrikhand', 'shrikhand', 400], ['Titan One', 'titan-one', 400], ['Dela Gothic One', 'dela-gothic-one', 400], ['Londrina Solid', 'londrina-solid', 900]];
const fontCss = FONTS.map(([fam, pkg, w]) => { const b = readFileSync(join(root, 'node_modules/@fontsource', pkg, 'files', `${pkg}-latin-${w}-normal.woff2`)); return `@font-face{font-family:"${fam}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b.toString('base64')}) format("woff2")}`; }).join('\n');

// El código que calcula sonidos corre aparte: se incluye como texto.
const worker = { name: 'worker', setup(b) { b.onResolve({ filter: /^worker:/ }, (a) => ({ path: join(a.resolveDir, a.path.slice(7)), namespace: 'worker' })); b.onLoad({ filter: /.*/, namespace: 'worker' }, async (a) => { const r = await build({ entryPoints: [a.path], bundle: true, write: false, minify: true, format: 'iife', target: 'safari16' }); return { contents: r.outputFiles[0].text, loader: 'text' }; }); } };
const opts = { entryPoints: [join(web, 'src/main.js')], bundle: true, outfile: join(out, 'app.js'), format: 'iife', target: ['safari16', 'chrome110'], minify: !dev, sourcemap: dev ? 'inline' : false, legalComments: 'none', plugins: [worker], logLevel: 'info', define: { 'process.env.NODE_ENV': '"production"', __DEV__: String(dev) } };
writeFileSync(join(out, 'style.css'), fontCss + '\n' + readFileSync(join(web, 'style.css'), 'utf8'));
writeFileSync(join(out, 'index.html'), readFileSync(join(web, 'index.html'), 'utf8'));
if (process.argv.includes('--serve')) { const c = await context(opts); await c.watch(); const s = await c.serve({ servedir: out, port: 8080 }); console.log('http://localhost:' + s.port); } else {
  await build(opts); const js = readFileSync(join(out, 'app.js'), 'utf8'), css = readFileSync(join(out, 'style.css'), 'utf8');
  if (process.argv.includes('--single')) writeFileSync(join(out, 'alebria.html'), readFileSync(join(out, 'index.html'), 'utf8').replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace('<script src="app.js"></script>', () => `<script>${js.replace(/<\/script/g, '<\\/script')}</script>`));
  console.log('listo', (statSync(join(out, 'app.js')).size / 1024).toFixed(0) + ' KB de código,', (css.length / 1024).toFixed(0) + ' KB de estilos y letras,', createHash('sha1').update(js).digest('hex').slice(0, 8));
}
