(() => {
  'use strict';
  const button = document.getElementById('pwaInstall');
  let promptEvent = null;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    if (button) button.style.display = 'inline-flex';
  });
  if (button) button.addEventListener('click', async () => {
    if (!promptEvent) return;
    const event = promptEvent;
    promptEvent = null;
    button.style.display = 'none';
    try { await event.prompt(); await event.userChoice; }
    catch (error) { console.warn('PWA install prompt', error); }
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    if (button) button.style.display = 'none';
  });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(error => {
        console.warn('Offline cache registration unavailable:', error);
      });
    });
  }
})();
