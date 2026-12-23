export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base })
      .catch((error: unknown) => {
        // PWA support is optional; the web app must remain usable if registration fails.
        console.warn('BLACKGLASS offline support could not be enabled.', error);
      });
  });
}
