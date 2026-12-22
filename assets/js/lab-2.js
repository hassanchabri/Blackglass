/* Temporary preview diagnostics: show JavaScript failures instead of a silent blank screen. */
(() => {
  function showPreviewError(message) {
    const app = document.getElementById('app');
    if (!app) return;
    const panel = document.createElement('div');
    panel.style.cssText = 'margin:24px auto;padding:18px;max-width:760px;background:#241b1b;color:#ffe5e0;border:1px solid #a64b43;border-radius:12px;font:14px/1.5 system-ui;overflow-wrap:anywhere';
    panel.innerHTML = '<h2 style="margin:0 0 8px;font-size:18px">BLACKGLASS preview error</h2><p style="margin:0 0 8px">The preview encountered a JavaScript error. Share this message with support:</p>';
    const detail = document.createElement('pre');
    detail.style.cssText = 'white-space:pre-wrap;margin:0;color:#fff';
    detail.textContent = String(message || 'Unknown JavaScript error');
    panel.appendChild(detail);
    app.replaceChildren(panel);
  }
  window.addEventListener('error', event => {
    showPreviewError(event.message || (event.target && event.target.src) || 'A script or resource failed to load.');
  });
  window.addEventListener('unhandledrejection', event => {
    const reason = event.reason;
    showPreviewError(reason && (reason.stack || reason.message) || reason || 'Unhandled promise rejection');
  });
})();
