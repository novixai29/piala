const encoder = new TextEncoder();
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: {'content-type':'application/json; charset=utf-8','cache-control':'no-store', ...headers}
});
const digest = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))].map(b => b.toString(16).padStart(2,'0')).join('');
const equal = (a,b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};
async function pinHash(pin,salt) {
  const key = await crypto.subtle.importKey('raw',encoder.encode(pin),'PBKDF2',false,['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),iterations:120000,hash:'SHA-256'},key,256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2,'0')).join('');
}
const cookie = request => request.headers.get('cookie')?.match(/(?:^|;\s*)piala_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
async function authenticated(request,db) {
  const token = cookie(request);
  if (!token) return false;
  const row = await db.prepare('SELECT expires FROM sessions WHERE token_hash=?').bind(await digest(token)).first();
  return !!row && row.expires > Date.now();
}
const sessionCookie = (token,maxAge) => 'piala_admin='+token+'; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age='+maxAge;
const rejectOrigin = request => request.headers.get('origin') !== new URL(request.url).origin;
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
const price = value => value === null || (Number.isSafeInteger(value) && value >= 0 && value <= 100000000);
const imagePath = x => /^\/api\/image\/[a-f0-9-]{36}$/.test(x) ||
  /^assets\/products\/[\w./-]+$/.test(x) ||
  /^https:\/\/vcrktalydkjvkitbsuur\.supabase\.co\/storage\/v1\/object\/public\/piala-products\/[a-f0-9-]{36}\.webp$/.test(x);
function checkCatalog(c) {
  if (!c || !Array.isArray(c.categories) || !Array.isArray(c.products) || c.categories.length > 60 || c.products.length > 500) return 'بيانات القائمة غير صالحة';
  const ids = new Set();
  for (const item of c.categories) {
    if (!validId(item.id) || ids.has(item.id) || !String(item.name||'').trim() || item.name.length > 100) return 'راجع الأقسام ومعرّفاتها';
    ids.add(item.id);
  }
  const products = new Set();
  for (const p of c.products) {
    if (!validId(p.id) || products.has(p.id) || !ids.has(p.categoryId) || !String(p.name||'').trim() || p.name.length > 140 || String(p.description||'').length > 1000 || !price(p.basePrice) || typeof p.available !== 'boolean') return 'راجع المنتج '+(p.name||p.id||'');
    products.add(p.id);
    if (!Array.isArray(p.images) || p.images.length > 5 || p.images.some(x => !imagePath(x))) return 'رابط صورة غير صالح';
    if (!Array.isArray(p.origins) || p.origins.length > 40 || !Array.isArray(p.optionGroups) || p.optionGroups.length > 20) return 'راجع تفاصيل المنتج';
    const originIds = new Set();
    for (const o of p.origins) {
      if (!validId(o.id) || originIds.has(o.id) || !String(o.name||'').trim() || o.name.length > 100 || !price(o.price) || typeof o.available !== 'boolean' || !Array.isArray(o.images) || o.images.some(x=>!imagePath(x))) return 'راجع المحاصيل والأسعار';
      originIds.add(o.id);
    }
    const groupIds = new Set();
    for (const g of p.optionGroups) {
      if (!validId(g.id) || groupIds.has(g.id) || !String(g.name||'').trim() || !Array.isArray(g.options) || g.options.length > 30 || !Number.isInteger(g.min) || !Number.isInteger(g.max) || g.min<0 || g.max<g.min || g.max>g.options.length) return 'راجع مجموعات الخيارات';
      groupIds.add(g.id);
      const optionIds = new Set();
      for (const o of g.options) {
        if (!validId(o.id) || optionIds.has(o.id) || !String(o.name||'').trim() || !price(o.price) || o.price===null || typeof o.available !== 'boolean') return 'راجع الخيارات وأسعارها';
        optionIds.add(o.id);
      }
    }
  }
  return '';
}
export {json,digest,equal,pinHash,authenticated,cookie,sessionCookie,rejectOrigin,checkCatalog};

