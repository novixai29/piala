(() => {
  const load = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.body.append(script);
  });
  async function start() {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      try {
        const response = await fetch('api/catalog', {cache: 'no-store', signal: controller.signal});
        if (response.status === 404) {
          const saved = localStorage.getItem('piala-demo-catalog');
          if (saved) {
            const catalog = JSON.parse(saved);
            if (Array.isArray(catalog.categories) && Array.isArray(catalog.products)) window.PIALA_CATALOG = catalog;
          }
          window.PIALA_PREVIEW = true;
        }
        if (!response.ok && response.status !== 404) window.PIALA_DATA_ERROR = true;
        if (response.ok) {
          const catalog = await response.json();
          if (Array.isArray(catalog.categories) && Array.isArray(catalog.products)) {
            window.PIALA_CATALOG = catalog;
            window.PIALA_LIVE_CATALOG = true;
          }
        }
      } finally { clearTimeout(timeout); }
    } catch { /* Static preview and local development use the bundled menu. */ }
    await load('cart.js');
    await load('menu.js');
  }
  start().catch(() => { /* Existing HTML menu remains visible as a fallback. */ });
})();

