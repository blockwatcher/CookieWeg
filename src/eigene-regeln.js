// Eigene Regeln für Banner, die autoconsent nicht kennt.
// selektor: CSS-Selektor des Ablehnen-Knopfs. Liegt er im Shadow DOM: Liste von außen nach innen.
export const EIGENE_REGELN = [
  { host: 'ikea.com', selektor: ['ikea-cookie-consent', '#consent-banner-reject-optional'] },
];
