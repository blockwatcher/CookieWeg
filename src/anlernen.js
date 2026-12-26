// Wird vom Menü in alle Frames geladen: merkt sich den nächsten Knopf, den du anklickst.
import { selektorFuer } from './selektor.js';

const KLICKBAR = 'button, a, [role="button"], input[type="button"], input[type="submit"]';

function knopfAus(event) {
  const pfad = event.composedPath().filter((n) => n instanceof Element);
  return pfad.find((n) => n.matches(KLICKBAR)) ?? pfad[0];
}

if (!window.__cookieWegAnlernen) {
  window.__cookieWegAnlernen = true;
  let markiert;
  let vorher;

  const markiere = (el) => {
    if (markiert === el) return;
    if (markiert) markiert.style.outline = vorher;
    markiert = el;
    if (el) {
      vorher = el.style.outline;
      el.style.outline = '3px solid #15803d';
    }
  };
  const drueber = (e) => markiere(knopfAus(e));
  const klick = (e) => {
    if (!e.isTrusted) return;
    const el = knopfAus(e);
    markiere(null);
    if (!el) return;
    // Der Klick geht normal an die Seite weiter und schließt das Banner gleich mit.
    chrome.runtime.sendMessage({ type: 'knopfAngelernt', selektor: selektorFuer(el) });
    ende();
  };
  const taste = (e) => {
    if (e.key === 'Escape') chrome.runtime.sendMessage({ type: 'anlernenAbbruch' });
  };
  const nachricht = (msg) => {
    if (msg.type === 'anlernenEnde') ende();
  };
  function ende() {
    markiere(null);
    window.removeEventListener('mouseover', drueber, true);
    window.removeEventListener('click', klick, true);
    window.removeEventListener('keydown', taste, true);
    chrome.runtime.onMessage.removeListener(nachricht);
    window.__cookieWegAnlernen = false;
  }

  window.addEventListener('mouseover', drueber, true);
  window.addEventListener('click', klick, true);
  window.addEventListener('keydown', taste, true);
  chrome.runtime.onMessage.addListener(nachricht);
}
