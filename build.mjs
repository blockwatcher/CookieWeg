// Baut die fertige Erweiterung nach dist/
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const ac = 'node_modules/@duckduckgo/autoconsent';
const json = async (datei) => JSON.parse(await readFile(datei, 'utf8'));

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await build({
  entryPoints: ['src/background.js', 'src/content.js', 'src/anlernen.js', 'src/popup.js'],
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  outdir: 'dist',
});
for (const datei of ['popup.html', 'popup.css', 'icons']) {
  await cp(`src/${datei}`, `dist/${datei}`, { recursive: true });
}
await cp(`${ac}/rules/compact-rules.json`, 'dist/regeln.json');
await cp(`${ac}/LICENSE`, 'dist/LICENSE-autoconsent.txt');

const manifest = await json('src/manifest.json');
manifest.version = (await json('package.json')).version;
await writeFile('dist/manifest.json', JSON.stringify(manifest, null, 2));

const regeln = await json('dist/regeln.json');
console.log(`Fertig: dist/ (autoconsent ${(await json(`${ac}/package.json`)).version}, ${regeln.r.length} Regeln)`);
