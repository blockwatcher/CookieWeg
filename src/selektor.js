const ATTRIBUTE = ['data-testid', 'data-test', 'data-action', 'data-role', 'name', 'aria-label'];
// Zufällig erzeugte Namen ändern sich beim nächsten Besuch und taugen nicht als Merkmal.
const stabil = (wert) => wert && wert.length < 60 && !/\d{3,}|[0-9a-f]{8,}/i.test(wert);

function inWurzel(el, wurzel) {
  const eindeutig = (s) => wurzel.querySelectorAll(s).length === 1;
  const teile = [];
  for (let k = el; k; k = k.parentElement) {
    const tag = CSS.escape(k.localName);
    const merkmale = [];
    if (stabil(k.id)) merkmale.push(`#${CSS.escape(k.id)}`);
    for (const a of ATTRIBUTE) {
      const wert = k.getAttribute(a);
      if (stabil(wert)) merkmale.push(`${tag}[${a}="${CSS.escape(wert)}"]`);
    }
    for (const m of merkmale) {
      const s = [m, ...teile].join(' > ');
      if (eindeutig(s)) return s;
    }
    const gleiche = [...(k.parentNode?.children ?? [])].filter((n) => n.localName === k.localName);
    teile.unshift(gleiche.length > 1 ? `${tag}:nth-of-type(${gleiche.indexOf(k) + 1})` : tag);
  }
  return teile.join(' > ');
}

// Liefert eine Selektor-Kette: ein Eintrag je Shadow-Root von außen nach innen (Format von autoconsent).
export function selektorFuer(el) {
  const kette = [];
  for (let k = el; k; ) {
    const wurzel = k.getRootNode();
    kette.unshift(inWurzel(k, wurzel));
    k = wurzel instanceof ShadowRoot ? wurzel.host : null;
  }
  return kette;
}
