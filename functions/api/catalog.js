import {json} from '../../lib/shared.js';
export async function onRequestGet({env}) {
  if (!env.DB) return json({error:'قاعدة البيانات غير مربوطة'},503);
  const row = await env.DB.prepare('SELECT data,version FROM catalog WHERE id=1').first();
  if (!row) return json({error:'شغّل ترحيل قاعدة البيانات'},503);
  return json({...JSON.parse(row.data),version:row.version});
}

