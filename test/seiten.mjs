// Testseiten für Chromium und Firefox, nach Hostnamen
const knopf = (text, wert, extra = '') =>
  `<button ${extra} onclick="document.title='${wert}';this.closest('.b').remove()">${text}</button>`;
const banner = (inhalt, text = 'Wir verwenden Cookies, um Inhalte zu personalisieren und Zugriffe zu analysieren. Weitere Informationen in der Datenschutzerklärung.') =>
  `<div class="b" style="position:fixed;bottom:0;left:0;right:0;padding:30px;background:#eee;z-index:99"><p>${text}</p>${inhalt}</div>`;
export const SEITEN = {
  'ablehnen.test': banner(knopf('Alle akzeptieren', 'akzeptiert') + knopf('Alle ablehnen', 'abgelehnt')),
  'nur-ok.test': banner(knopf('Alle Cookies akzeptieren', 'akzeptiert')),
  'ohne.test': '<h1>Nur Text</h1><button onclick="document.title=\'geklickt\'">Ablehnen</button>',
  'fremd.test': banner(knopf('Nö danke', 'gelernt', 'id="nein"') + knopf('Klaro', 'akzeptiert'), 'Kekse?'),
  'shadow.test': `<x-b></x-b><script>const r=document.querySelector('x-b').attachShadow({mode:'open'});r.innerHTML=${JSON.stringify(
    banner(knopf('Nö danke', 'gelernt') + knopf('Klaro', 'akzeptiert'), 'Kekse?'))}</script>`,
  'frame.test': '<script>onmessage=()=>{document.title="gelernt"}</script><iframe src="https://inhalt.test/" width="900" height="400"></iframe>',
  'inhalt.test': `<div class="b"><button onclick="top.postMessage('x','*');this.closest('.b').remove()">Nö danke</button></div>`,
};
