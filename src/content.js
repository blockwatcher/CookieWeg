import AutoConsent from '@duckduckgo/autoconsent';

// Nach einem Neuladen der Erweiterung hängen alte Skripte noch in offenen Tabs: Fehler dort ignorieren.
const UNNOETIG = new Set(['report', 'cmpDetected']); // sehr häufig, wertet der Hintergrund nicht aus
const senden = async (msg) => {
  if (UNNOETIG.has(msg.type)) return;
  try {
    await chrome.runtime.sendMessage(msg);
  } catch {}
};

const consent = new AutoConsent(senden);
chrome.runtime.onMessage.addListener((msg) => {
  consent.receiveMessageCallback(msg);
});
