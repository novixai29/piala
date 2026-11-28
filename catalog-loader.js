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
        const response = await fetch(window.PIALA_API_URL+'?action=catalog', {cache: 'no-store', signal: controller.signal});
        if (!response.ok) throw Error('Catalog unavailable');
        const catalog = await response.json();
        if (!Array.isArray(catalog.categories) || !Array.isArray(catalog.products)) throw Error('Invalid catalog');
        window.PIALA_CATALOG = catalog;
      } finally { clearTimeout(timeout); }
    } catch {
      document.getElementById('catalog-loading').textContent = 'تعذر تحديث القائمة الآن. حاول تحديث الصفحة أو اسأل الكاشير.';
      return;
    }
    await load('cart.js');
    await load('menu.js');
  }
  start().catch(() => { document.getElementById('catalog-loading').textContent = 'تعذر عرض القائمة. حاول تحديث الصفحة أو اسأل الكاشير.'; });
})();

