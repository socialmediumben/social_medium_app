(() => {
  const VERSION = '1.0.0';
  const markReady = () => {
    if (document.documentElement) {
      document.documentElement.dataset.smGvHelper = VERSION;
      window.dispatchEvent(new CustomEvent('sm_gv_helper_ready', { detail: { version: VERSION } }));
    }
  };
  markReady();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', markReady, { once: true });
  }
})();
