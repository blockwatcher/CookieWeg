// Stichprobe auf echten Webseiten: node test/echte-seiten.mjs [url ...]
import { mkdir } from 'node:fs/promises';
import { starte } from './browser.mjs';

const urls = process.argv.slice(2);
if (!urls.length)
  urls.push('https://www.heise.de', 'https://www.spiegel.de', 'https://www.zeit.de', 'https://www.tagesschau.de', 'https://www.bahn.de',
    'https://www.otto.de', 'https://www.mediamarkt.de', 'https://www.ikea.com/de/de/', 'https://www.chefkoch.de', 'https://stackoverflow.com',
    'https://www.google.de', 'https://www.lidl.de');
const { ctx, sw } = await starte();
const bilder = process.env.BILDER;
if (bilder) await mkdir(bilder, { recursive: true });
const einzeln = async (url) => {
  const p = await ctx.newPage();
  try {
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await p.waitForTimeout(11000);
    const host = new URL(p.url()).hostname;
    const s = await sw.evaluate(async (h) => {
      const tab = (await chrome.tabs.query({})).find((t) => t.url?.includes(h));
      return Object.values(await chrome.storage.session.get(`tab${tab?.id}`))[0];
    }, host);
    console.log(host.padEnd(28), s?.status ?? '?', s?.cmp ?? '');
    if (bilder) await p.screenshot({ path: `${bilder}/${host}.jpg`, type: 'jpeg', quality: 50, timeout: 10000 });
  } catch (e) {
    console.log(url.padEnd(28), 'nicht prüfbar:', e.message.split('\n')[0]);
  }
  await p.close();
};
// Vier gleichzeitig
await Promise.all([0, 1, 2, 3].map(async () => { while (urls.length) await einzeln(urls.shift()); }));
await ctx.close();
