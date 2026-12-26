export const STANDARD = {
  aktiv: true,
  notfallsAkzeptieren: false,
  ausnahmen: [], // Hostnamen, auf denen CookieWeg nichts tut
  angelernt: [], // { seite, host, selektor }
};

export const einstellungen = () => chrome.storage.local.get(STANDARD);

export function hostVon(url) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? u.hostname.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
}

// Eine Ausnahme gilt auch für alle Subdomains.
export const ausnahmeFuer = (host, ausnahmen) => ausnahmen.find((a) => host === a || host.endsWith(`.${a}`));
