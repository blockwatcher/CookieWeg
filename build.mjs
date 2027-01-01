// Baut die fertige Erweiterung: dist/ (Chrome, Edge, Brave), dist-firefox/ und dist-safari/
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const ac = 'node_modules/@duckduckgo/autoconsent';
const json = async (datei) => JSON.parse(await readFile(datei, 'utf8'));

// Firefox kennt keine Service Worker für Erweiterungen, in Safari sind Hintergrundskripte zuverlässiger.
const skripte = { background: { scripts: ['background.js'] }, minimum_chrome_version: undefined };
const ZIELE = [
  { ordner: 'dist', target: 'chrome120', manifest: {} },
  {
    ordner: 'dist-firefox',
    target: 'firefox140',
    manifest: {
      ...skripte,
      browser_specific_settings: {
        gecko: {
          id: 'cookieweg@blockwatcher.github.io', // nach der ersten Veröffentlichung nicht mehr ändern
          strict_min_version: '140.0',
          data_collection_permissions: { required: ['none'] },
        },
      },
    },
  },
  {
    ordner: 'dist-safari',
    target: 'safari18.4',
    manifest: { ...skripte, browser_specific_settings: { safari: { strict_min_version: '18.4' } } },
  },
];

const { version } = await json('package.json');
const basis = await json('src/manifest.json');
for (const { ordner, target, manifest } of ZIELE) {
  await rm(ordner, { recursive: true, force: true });
  await mkdir(ordner, { recursive: true });
  await build({
    entryPoints: ['src/background.js', 'src/content.js', 'src/anlernen.js', 'src/popup.js'],
    bundle: true,
    format: 'iife',
    target,
    outdir: ordner,
  });
  for (const datei of ['popup.html', 'popup.css', 'icons']) {
    await cp(`src/${datei}`, `${ordner}/${datei}`, { recursive: true });
  }
  await cp(`${ac}/rules/compact-rules.json`, `${ordner}/regeln.json`);
  await cp(`${ac}/LICENSE`, `${ordner}/LICENSE-autoconsent.txt`);
  await writeFile(`${ordner}/manifest.json`, JSON.stringify({ ...basis, ...manifest, version }, null, 2));
}

const regeln = await json('dist/regeln.json');
const ordner = ZIELE.map((z) => `${z.ordner}/`).join(', ');
console.log(`Fertig: ${ordner} (autoconsent ${(await json(`${ac}/package.json`)).version}, ${regeln.r.length} Regeln)`);
