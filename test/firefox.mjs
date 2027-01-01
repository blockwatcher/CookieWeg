// Testet dist-firefox/ in einem echten Firefox, gesteuert über WebDriver BiDi.
// FIREFOX=pfad/zu/firefox.exe wählt eine bestimmte Version.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { SEITEN } from './seiten.mjs';

const exe = [process.env.FIREFOX, 'C:/Program Files/Mozilla Firefox/firefox.exe', '/usr/bin/firefox', '/Applications/Firefox.app/Contents/MacOS/firefox']
  .find((p) => p && existsSync(p));
if (!exe) throw new Error('Kein Firefox gefunden: FIREFOX=pfad/zu/firefox setzen');

// Lokaler Proxy liefert die Testseiten für alle .test-Hosts aus
const server = createServer((req, res) => {
  const host = req.headers.host.replace('www.', '');
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(`<!doctype html><title>start</title><body>${(SEITEN[host] ?? '').replaceAll('https://', 'http://')}`);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const { id } = JSON.parse(await readFile('dist-firefox/manifest.json', 'utf8')).browser_specific_settings.gecko;
const UUID = 'c00c1e00-0000-4000-8000-000000000001'; // feste Adresse für die Seiten der Erweiterung
const profil = await mkdtemp(join(tmpdir(), 'cookieweg-'));
const prefs = {
  'network.proxy.type': 1,
  'network.proxy.http': '127.0.0.1',
  'network.proxy.http_port': server.address().port,
  'dom.security.https_first': false,
  'extensions.webextensions.uuids': JSON.stringify({ [id]: UUID }),
};
await writeFile(join(profil, 'user.js'), Object.entries(prefs).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n'));

const firefox = spawn(exe, ['--headless', '--no-remote', '--wait-for-browser', '--profile', profil, '--remote-debugging-port', '0'], {
  env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' }, // sonst sind moz-extension-Seiten gesperrt
});
const beendet = new Promise((r) => firefox.once('exit', r));
const adresse = await new Promise((ok, nein) => {
  let text = '';
  setTimeout(() => nein(new Error(`Firefox startet nicht: ${text}`)), 30000).unref();
  firefox.stderr.on('data', (d) => {
    text += d;
    const m = text.match(/WebDriver BiDi listening on (ws:\S+)/);
    if (m) ok(m[1]);
  });
});
const ws = new WebSocket(`${adresse}/session`);
await new Promise((ok, nein) => ((ws.onopen = ok), (ws.onerror = nein)));
let nr = 0;
const offen = new Map();
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  const p = offen.get(m.id);
  if (!p) return;
  offen.delete(m.id);
  m.type === 'error' ? p.nein(new Error(`${m.error}: ${m.message}`)) : p.ok(m.result);
};
const bidi = (method, params) =>
  new Promise((ok, nein) => {
    offen.set(++nr, { ok, nein });
    ws.send(JSON.stringify({ id: nr, method, params }));
  });

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const js = async (context, fn, ...args) => {
  const r = await bidi('script.evaluate', {
    expression: `(async () => JSON.stringify(await (${fn})(...${JSON.stringify(args)})) ?? 'null')()`,
    target: { context },
    awaitPromise: true,
  });
  if (r.type === 'exception') throw new Error(r.exceptionDetails.text);
  return JSON.parse(r.result.value);
};
const bis = async (was, fn, ms = 15000) => {
  const ende = Date.now() + ms;
  let letzter;
  while (Date.now() < ende) {
    letzter = await fn().catch((e) => e.message);
    if (letzter === true) return;
    await warte(100);
  }
  throw new Error(`Zeit abgelaufen: ${was} (zuletzt: ${letzter})`);
};
const oeffne = async (url) => {
  const { context } = await bidi('browsingContext.create', { type: 'tab' });
  await bidi('browsingContext.navigate', { context, url, wait: 'complete' });
  return context;
};
const seite = (host) => oeffne(`http://${host}/`);
const titel = (c) => js(c, () => document.title);
const wirdTitel = (c, t) => bis(`Titel „${t}“`, async () => (await titel(c)) === t || titel(c));
const bleibt = async (host) => {
  const c = await seite(host);
  await warte(9000);
  assert.equal(await titel(c), 'start');
};

let fehler = 0;
const test = async (name, fn) => {
  try {
    await fn();
    console.log('ok    ', name);
  } catch (e) {
    fehler++;
    console.log('FEHLER', name, '\n      ', e.message.split('\n')[0]);
  }
};

try {
  const { capabilities } = await bidi('session.new', { capabilities: {} });
  console.log(`Firefox ${capabilities.browserVersion}`);
  await bidi('webExtension.install', { extensionData: { type: 'path', path: resolve('dist-firefox') } });
  const menueUrl = `moz-extension://${UUID}/popup.html`;
  const ext = await oeffne(menueUrl); // Seite der Erweiterung, um deren APIs aufzurufen
  const setze = (werte) => js(ext, (w) => chrome.storage.local.set(w), werte);

  const lerntUndWiederholt = async (host) => {
    const c = await seite(host);
    await bidi('browsingContext.activate', { context: c });
    await js(ext, async (h) => {
      const tab = (await chrome.tabs.query({})).find((t) => t.url?.includes(h));
      await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['anlernen.js'] });
    }, `//${host}`);
    // Echter Mausklick, denn anlernen.js ignoriert künstliche
    const { contexts } = await bidi('browsingContext.getTree', { root: c });
    const ziel = contexts[0].children[0]?.context ?? c;
    const [x, y] = await js(ziel, () => {
      const wurzel = document.querySelector('x-b')?.shadowRoot ?? document;
      const r = [...wurzel.querySelectorAll('button')].find((b) => b.textContent === 'Nö danke').getBoundingClientRect();
      return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)];
    });
    await bidi('input.performActions', {
      context: ziel,
      actions: [{ type: 'pointer', id: 'maus', actions: [{ type: 'pointerMove', x, y }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }],
    });
    await wirdTitel(c, 'gelernt');
    await warte(500);
    await bidi('browsingContext.reload', { context: c, wait: 'complete' });
    await wirdTitel(c, 'gelernt');
  };

  await Promise.all([
    test('unbekanntes Banner wird abgelehnt', async () => wirdTitel(await seite('ablehnen.test'), 'abgelehnt')),
    test('nur Akzeptieren: wird nicht angeklickt', () => bleibt('nur-ok.test')),
    test('Seite ohne Banner bleibt unberührt', () => bleibt('ohne.test')),
  ]);
  await test('Snippet läuft in der Seite (MAIN)', async () => {
    const c = await seite('ohne.test');
    await js(c, () => void (window.nurSeite = 'ja'));
    const wert = await js(ext, async () => {
      const tab = (await chrome.tabs.query({})).filter((t) => t.url?.includes('//ohne.test')).at(-1);
      const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [0] }, world: 'MAIN', func: () => window.nurSeite });
      return r.result;
    });
    assert.equal(wert, 'ja');
  });
  await test('Knopf anlernen', () => lerntUndWiederholt('fremd.test'));
  await test('Knopf im Shadow DOM anlernen', () => lerntUndWiederholt('shadow.test'));
  await test('Knopf im iframe anlernen', () => lerntUndWiederholt('frame.test'));
  await test('Ausnahme gilt auch für www', async () => {
    await setze({ ausnahmen: ['ablehnen.test'] });
    await bleibt('www.ablehnen.test');
  });
  await test('Notfalls akzeptieren', async () => {
    await setze({ ausnahmen: [], notfallsAkzeptieren: true });
    await wirdTitel(await seite('nur-ok.test'), 'akzeptiert');
  });
  await test('Menü: Status, Seite aus- und einschalten', async () => {
    const ziel = await seite('ablehnen.test');
    await wirdTitel(ziel, 'abgelehnt');
    const menue = await oeffne(menueUrl);
    // Das Menü läuft hier als Tab, deshalb die aktive Seite vorgeben und popup.js damit neu starten
    await js(menue, async () => {
      const alle = chrome.tabs.query.bind(chrome.tabs);
      chrome.tabs.query = async () => (await alle({})).filter((t) => t.url?.includes('//ablehnen.test')).slice(-1);
      const skript = document.createElement('script');
      skript.src = 'popup.js';
      document.body.append(skript);
    });
    const status = (t) => bis(`Status „${t}“`, async () => {
      const s = await js(menue, () => document.getElementById('status').textContent);
      return s === t || s;
    }, 5000);
    const klick = (wahl) => js(menue, (w) => document.querySelector(w).click(), wahl);
    await status('Banner erledigt.');
    await klick('#hier');
    await status('Hier ausgeschaltet.');
    await klick('#hier');
    await status('Banner erledigt.');
  });
} finally {
  await bidi('browser.close', {}).catch(() => firefox.kill());
  await beendet;
  server.close();
  await rm(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
}
console.log(fehler ? `${fehler} Test(s) fehlgeschlagen` : 'Alle Tests bestanden');
process.exit(fehler ? 1 : 0);
