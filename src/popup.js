import { ausnahmeFuer, einstellungen, hostVon } from './gemeinsam.js';

const $ = (id) => document.getElementById(id);
const TEXTE = {
  leer: 'Kein Banner gefunden.',
  erkannt: 'Banner erkannt, wird bearbeitet …',
  erledigt: 'Banner erledigt.',
  ausgeblendet: 'Banner ausgeblendet (Ablehnen war nicht möglich).',
  fehler: 'Banner erkannt, Ablehnen hat nicht geklappt.',
};

async function start() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const seite = hostVon(tab?.url);
  const geaendert = () => ($('neuladen').hidden = !seite);

  async function zeige() {
    const e = await einstellungen();
    const an = e.aktiv && !ausnahmeFuer(seite, e.ausnahmen);
    const info = (await chrome.storage.session.get(`tab${tab?.id}`))[`tab${tab?.id}`];
    $('aktiv').checked = e.aktiv;
    $('notfalls').checked = e.notfallsAkzeptieren;
    $('hier').checked = an;
    $('hier').disabled = !e.aktiv;
    $('vergessen').hidden = !e.angelernt.some((a) => a.seite === seite);
    $('anlernen').disabled = !an;
    if (!seite) {
      $('status').textContent = 'Auf dieser Seite nicht verfügbar.';
      for (const id of ['hierZeile', 'anlernen', 'anlernHinweis']) $(id).hidden = true;
      return;
    }
    $('seite').textContent = seite;
    $('status').textContent = an ? TEXTE[info?.status ?? 'leer'] : 'Hier ausgeschaltet.';
    $('status').title = info?.cmp ?? '';
  }

  $('aktiv').onchange = async (ev) => {
    await chrome.storage.local.set({ aktiv: ev.target.checked });
    geaendert();
    zeige();
  };
  $('notfalls').onchange = async (ev) => {
    await chrome.storage.local.set({ notfallsAkzeptieren: ev.target.checked });
    geaendert();
  };
  $('hier').onchange = async (ev) => {
    const { ausnahmen } = await einstellungen();
    const rest = ausnahmen.filter((a) => !ausnahmeFuer(seite, [a]));
    await chrome.storage.local.set({ ausnahmen: ev.target.checked ? rest : [...rest, seite] });
    geaendert();
    zeige();
  };
  $('anlernen').onclick = async () => {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['anlernen.js'] });
      window.close();
    } catch {
      $('status').textContent = 'Der Browser erlaubt auf dieser Seite keinen Zugriff.';
    }
  };
  $('vergessen').onclick = async () => {
    const { angelernt } = await einstellungen();
    await chrome.storage.local.set({ angelernt: angelernt.filter((a) => a.seite !== seite) });
    zeige();
  };
  $('reload').onclick = async () => {
    await chrome.tabs.reload(tab.id);
    window.close();
  };
  chrome.storage.session.onChanged.addListener(zeige);
  await zeige();
}
start();
