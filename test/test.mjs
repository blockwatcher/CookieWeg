import assert from 'node:assert/strict';
import { starte } from './browser.mjs';

const { ctx, sw } = await starte();
const knopf = (text, wert, extra = '') =>
  `<button ${extra} onclick="document.title='${wert}';this.closest('.b').remove()">${text}</button>`;
const banner = (inhalt, text = 'Wir verwenden Cookies, um Inhalte zu personalisieren und Zugriffe zu analysieren. Weitere Informationen in der Datenschutzerklärung.') =>
  `<div class="b" style="position:fixed;bottom:0;left:0;right:0;padding:30px;background:#eee;z-index:99"><p>${text}</p>${inhalt}</div>`;
const SEITEN = {
  'ablehnen.test': banner(knopf('Alle akzeptieren', 'akzeptiert') + knopf('Alle ablehnen', 'abgelehnt')),
  'nur-ok.test': banner(knopf('Alle Cookies akzeptieren', 'akzeptiert')),
  'ohne.test': '<h1>Nur Text</h1><button onclick="document.title=\'geklickt\'">Ablehnen</button>',
  'fremd.test': banner(knopf('Nö danke', 'gelernt', 'id="nein"') + knopf('Klaro', 'akzeptiert'), 'Kekse?'),
  'shadow.test': `<x-b></x-b><script>const r=document.querySelector('x-b').attachShadow({mode:'open'});r.innerHTML=${JSON.stringify(
    banner(knopf('Nö danke', 'gelernt') + knopf('Klaro', 'akzeptiert'), 'Kekse?'))}</script>`,
  'frame.test': '<script>onmessage=()=>{document.title="gelernt"}</script><iframe src="https://inhalt.test/" width="900" height="400"></iframe>',
  'inhalt.test': `<div class="b"><button onclick="top.postMessage('x','*');this.closest('.b').remove()">Nö danke</button></div>`,
};
await ctx.route(/\.test\//, (r) => {
  const host = new URL(r.request().url()).hostname;
  return r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><title>start</title><body>${SEITEN[host.replace('www.', '')]}` });
});

const oeffne = async (host) => {
  const p = await ctx.newPage();
  await p.goto(`https://${host}/`);
  return p;
};
const wirdTitel = (p, t) => p.waitForFunction((x) => document.title === x, t, { timeout: 15000 });
const setze = (werte) => sw.evaluate((w) => chrome.storage.local.set(w), werte);
const lerne = async (p) => {
  await p.bringToFront();
  await sw.evaluate(async (host) => {
    const tab = (await chrome.tabs.query({})).find((t) => t.url?.includes(host));
    await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['anlernen.js'] });
  }, new URL(p.url()).hostname);
};
const lerntUndWiederholt = async (host) => {
  const p = await oeffne(host);
  await lerne(p);
  await p.getByText('Nö danke').click();
  await wirdTitel(p, 'gelernt');
  await p.waitForTimeout(500);
  await p.reload();
  await wirdTitel(p, 'gelernt');
};
// Zeit, in der nichts passieren darf
const bleibt = async (host, titel = 'start') => {
  const p = await oeffne(host);
  await p.waitForTimeout(9000);
  assert.equal(await p.title(), titel);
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

await Promise.all([
  test('unbekanntes Banner wird abgelehnt', async () => wirdTitel(await oeffne('ablehnen.test'), 'abgelehnt')),
  test('nur Akzeptieren: wird nicht angeklickt', () => bleibt('nur-ok.test')),
  test('Seite ohne Banner bleibt unberührt', () => bleibt('ohne.test')),
]);
await test('Knopf anlernen', () => lerntUndWiederholt('fremd.test'));
await test('Knopf im Shadow DOM anlernen', () => lerntUndWiederholt('shadow.test'));
await test('Knopf im iframe anlernen', async () => {
  const p = await oeffne('frame.test');
  await lerne(p);
  await p.frameLocator('iframe').getByText('Nö danke').click();
  await wirdTitel(p, 'gelernt');
  await p.waitForTimeout(500);
  await p.reload();
  await wirdTitel(p, 'gelernt');
});
await test('Ausnahme gilt auch für www', async () => {
  await setze({ ausnahmen: ['ablehnen.test'] });
  await bleibt('www.ablehnen.test');
});
await test('Notfalls akzeptieren', async () => {
  await setze({ ausnahmen: [], notfallsAkzeptieren: true });
  await wirdTitel(await oeffne('nur-ok.test'), 'akzeptiert');
});
await test('Menü: Seite aus- und einschalten, Hauptschalter', async () => {
  const ziel = await oeffne('ablehnen.test');
  await wirdTitel(ziel, 'abgelehnt');
  const id = new URL(sw.url()).host;
  const menue = await ctx.newPage();
  // Das Menü läuft hier als Tab, deshalb die aktive Seite vorgeben
  await menue.addInitScript(() => {
    const alle = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = async () => (await alle({})).filter((t) => t.url?.includes('//ablehnen.test')).slice(-1);
  });
  await menue.goto(`chrome-extension://${id}/popup.html`);
  await menue.getByText('Banner erledigt.').waitFor({ timeout: 5000 });
  if (process.env.BILD) await menue.screenshot({ path: process.env.BILD, clip: { x: 0, y: 0, width: 300, height: 340 } });
  await menue.locator('#hier').uncheck();
  await menue.getByText('Hier ausgeschaltet.').waitFor({ timeout: 5000 });
  assert.deepEqual(await sw.evaluate(async () => (await chrome.storage.local.get('ausnahmen')).ausnahmen), ['ablehnen.test']);
  await menue.locator('#hier').check();
  await menue.getByText('Banner erledigt.').waitFor({ timeout: 5000 });
  await menue.locator('#aktiv').uncheck();
  await menue.waitForFunction(() => document.getElementById('hier').disabled);
  await bleibt('ablehnen.test');
});

await ctx.close();
console.log(fehler ? `${fehler} Test(s) fehlgeschlagen` : 'Alle Tests bestanden');
process.exit(fehler ? 1 : 0);
