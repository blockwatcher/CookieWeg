import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Nimmt CHROMIUM aus der Umgebung oder das neueste von Playwright installierte Chromium.
function findeChromium() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const basis = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright');
  const versionen = readdirSync(basis).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
  for (const v of versionen)
    for (const u of ['chrome-win64', 'chrome-win']) {
      const exe = join(basis, v, u, 'chrome.exe');
      if (existsSync(exe)) return exe;
    }
  throw new Error('Kein Chromium gefunden: npx playwright install chromium');
}

export async function starte() {
  const ext = resolve('dist');
  const ctx = await chromium.launchPersistentContext('', {
    executablePath: findeChromium(),
    headless: false,
    locale: 'de-DE',
    viewport: { width: 1280, height: 800 },
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker', { timeout: 15000 }));
  return { ctx, sw };
}
