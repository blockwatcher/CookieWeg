import { evalSnippets, filterCompactRules } from '@duckduckgo/autoconsent';
import { EIGENE_REGELN } from './eigene-regeln.js';
import { ausnahmeFuer, einstellungen, hostVon } from './gemeinsam.js';

let regeln; // bleibt im Speicher, solange der Hintergrund läuft
const ladeRegeln = () => (regeln ??= fetch(chrome.runtime.getURL('regeln.json')).then((r) => r.json()));
ladeRegeln(); // gleich beim Start, damit die erste Seite nicht wartet

const maskiert = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Macht aus Host und Knopf eine autoconsent-Regel.
const alsRegel = ({ host, selektor }) => ({
  name: `eigene Regel: ${host}`,
  runContext: { main: true, frame: true, urlPattern: `^https?://(www\\.)?${maskiert(host)}(:\\d+)?/` },
  prehideSelectors: [],
  detectCmp: [{ exists: selektor }],
  detectPopup: [{ visible: selektor }],
  optIn: [],
  optOut: [{ waitForThenClick: selektor }],
});

async function initAntwort(sender) {
  const e = await einstellungen();
  const url = sender.url ?? `${sender.origin}/`;
  const seite = hostVon(sender.tab.url ?? url);
  const enabled = e.aktiv && !ausnahmeFuer(seite, e.ausnahmen);
  return {
    type: 'initResp',
    rules: {
      autoconsent: enabled ? [...e.angelernt, ...EIGENE_REGELN].filter((a) => a.host === hostVon(url)).map(alsRegel) : [],
      compact: enabled ? filterCompactRules(await ladeRegeln(), { url, mainFrame: sender.frameId === 0 }) : undefined,
    },
    config: {
      enabled,
      autoAction: 'optOut',
      enablePopupMutationObserver: true,
      detectMultipleCmps: true,
      // Unbekannte Banner am Text erkennen. tier1: ablehnen, reine Hinweise mit "OK" schließen.
      // tier2: zusätzlich akzeptieren, wenn es keine andere Wahl gibt.
      enableHeuristicDetection: true,
      enableHeuristicHitTest: true,
      heuristicMode: e.notfallsAkzeptieren ? 'tier2' : 'tier1',
      logs: { errors: false },
    },
  };
}

// Status pro Tab, nur für die Anzeige im Menü. Nacheinander schreiben, damit Frames sich nicht überholen.
let schlange = Promise.resolve();
function setzeStatus(tabId, status, cmp = '') {
  schlange = schlange
    .then(async () => {
      const key = `tab${tabId}`;
      const alt = (await chrome.storage.session.get(key))[key];
      // Ein weiteres erkanntes Banner überschreibt kein Ergebnis, ein neues Ergebnis schon.
      if (status === 'erkannt' && alt && alt.status !== 'leer') return;
      await chrome.storage.session.set({ [key]: { status, cmp } });
      const text = { erledigt: '✓', ausgeblendet: '✓', fehler: '!' }[status] ?? '';
      await chrome.action.setBadgeBackgroundColor({ tabId, color: status === 'fehler' ? '#b45309' : '#15803d' });
      await chrome.action.setBadgeText({ tabId, text });
    })
    .catch(() => {}); // Tab wurde inzwischen geschlossen
}

async function merkeKnopf(msg, sender) {
  const { angelernt } = await einstellungen();
  const neu = { seite: hostVon(sender.tab.url), host: hostVon(sender.url), selektor: msg.selektor };
  const rest = angelernt.filter((a) => !(a.seite === neu.seite && a.host === neu.host));
  await chrome.storage.local.set({ angelernt: [...rest, neu] });
  setzeStatus(sender.tab.id, 'erledigt', 'angelernt');
}

async function verarbeite(msg, sender) {
  const tabId = sender.tab.id;
  // documentId trifft genau das fragende Dokument, auch wenn der Tab inzwischen weiter ist.
  // Firefox kennt documentId erst ab Version 153, davor bleibt nur der Frame.
  const { documentId, frameId } = sender;
  const antworte = (antwort) => chrome.tabs.sendMessage(tabId, antwort, documentId ? { documentId } : { frameId });

  switch (msg.type) {
    case 'init':
      if (sender.frameId === 0) setzeStatus(tabId, 'leer');
      return antworte(await initAntwort(sender));
    case 'eval': {
      // Nur fest eingebaute Snippets von autoconsent ausführen, nie Code aus der Nachricht.
      const func = Object.hasOwn(evalSnippets, msg.snippetId) && evalSnippets[msg.snippetId];
      if (!func) return;
      const [r] = await chrome.scripting.executeScript({
        target: { tabId, ...(documentId ? { documentIds: [documentId] } : { frameIds: [frameId] }) },
        world: 'MAIN',
        func,
      });
      return antworte({ type: 'evalResp', id: msg.id, result: r?.result });
    }
    case 'popupFound':
      return setzeStatus(tabId, 'erkannt', msg.cmp);
    case 'optOutResult':
      if (!msg.result) setzeStatus(tabId, 'fehler', msg.cmp);
      return;
    case 'autoconsentDone':
      return setzeStatus(tabId, msg.isCosmetic ? 'ausgeblendet' : 'erledigt', msg.cmp);
    case 'knopfAngelernt':
      await merkeKnopf(msg, sender);
      return chrome.tabs.sendMessage(tabId, { type: 'anlernenEnde' });
    case 'anlernenAbbruch':
      return chrome.tabs.sendMessage(tabId, { type: 'anlernenEnde' });
  }
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (sender.tab) verarbeite(msg, sender).catch(() => {}); // Dokument oder Tab existiert nicht mehr
});
chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(`tab${tabId}`));
