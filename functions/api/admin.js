import {json,digest,equal,pinHash,authenticated,cookie,sessionCookie,rejectOrigin,checkCatalog} from '../../lib/shared.js';
const random = () => [...crypto.getRandomValues(new Uint8Array(32))].map(b=>b.toString(16).padStart(2,'0')).join('');
const pinValid = pin => typeof pin==='string' && /^\d{6,12}$/.test(pin);
const failure = (message,status=400) => json({error:message},status);
async function issue(db) {
  const token=random();
  await db.prepare('INSERT INTO sessions (token_hash,expires) VALUES (?,?)').bind(await digest(token),Date.now()+12*3600000).run();
  return json({ok:true},200,{'set-cookie':sessionCookie(token,12*3600)});
}
export async function onRequestGet({request,env}) {
  if (!env.DB) return failure('اربط قاعدة D1 باسم DB في Cloudflare Pages',503);
  const admin = await env.DB.prepare('SELECT 1 AS ready FROM admin WHERE id=1').first();
  return json({ready:!!admin,authenticated:await authenticated(request,env.DB)});
}
export async function onRequestPost({request,env}) {
  if (!env.DB) return failure('قاعدة البيانات غير مربوطة',503);
  if (rejectOrigin(request)) return failure('مصدر الطلب غير مقبول',403);
  if (Number(request.headers.get('content-length')||0)>650000) return failure('الملف كبير جداً',413);
  let body;
  try { body=await request.json(); } catch { return failure('طلب غير صالح'); }
  if (!body || typeof body.action!=='string') return failure('طلب غير صالح');
  const db=env.DB, admin=await db.prepare('SELECT salt,hash FROM admin WHERE id=1').first();
  const ip=request.headers.get('CF-Connecting-IP')||'unknown', ipHash=await digest(ip);
  if (body.action==='setup') {
    if (admin) return failure('تم إعداد الإدارة بالفعل',409);
    if (!env.ADMIN_SETUP_TOKEN || !equal(await digest(String(body.setupToken||'')),await digest(env.ADMIN_SETUP_TOKEN)) || !pinValid(body.pin)) return failure('رمز التهيئة أو رمز الدخول غير صالح',403);
    const salt=random(),hash=await pinHash(body.pin,salt);
    const result=await db.prepare('INSERT OR IGNORE INTO admin (id,salt,hash) VALUES (1,?,?)').bind(salt,hash).run();
    if (!result.meta.changes) return failure('تم إعداد الإدارة بالفعل',409);
    return issue(db);
  }
  if (body.action==='login') {
    if (!admin) return failure('جهّز صفحة الإدارة أولاً',409);
    const limit=await db.prepare('SELECT attempts,locked_until FROM login_limits WHERE ip_hash=?').bind(ipHash).first();
    if (limit?.locked_until>Date.now()) return failure('محاولات كثيرة. انتظر 30 ثانية ثم حاول مجدداً',429);
    const hash=await pinHash(String(body.pin||''),admin.salt);
    if (!equal(hash,admin.hash)) {
      const attempts=(limit?.attempts||0)+1;
      await db.prepare('INSERT INTO login_limits (ip_hash,attempts,locked_until) VALUES (?,?,?) ON CONFLICT(ip_hash) DO UPDATE SET attempts=excluded.attempts,locked_until=excluded.locked_until').bind(ipHash,attempts>=5?0:attempts,attempts>=5?Date.now()+30000:0).run();
      return failure('رمز الدخول غير صحيح',401);
    }
    await db.prepare('DELETE FROM login_limits WHERE ip_hash=?').bind(ipHash).run();
    return issue(db);
  }
  if (!await authenticated(request,db)) return failure('انتهت جلسة الإدارة. ادخل الرمز من جديد',401);
  if (body.action==='logout') {
    const token=cookie(request);
    if (token) await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await digest(token)).run();
    return json({ok:true},200,{'set-cookie':sessionCookie('',0)});
  }
  if (body.action==='changePin') {
    if (!pinValid(body.newPin) || !equal(await pinHash(String(body.oldPin||''),admin.salt),admin.hash)) return failure('الرمز الحالي أو الجديد غير صالح',403);
    const salt=random(),hash=await pinHash(body.newPin,salt);
    await db.prepare('UPDATE admin SET salt=?,hash=? WHERE id=1').bind(salt,hash).run();
    await db.prepare('DELETE FROM sessions').run();
    return issue(db);
  }
  if (body.action==='save') {
    if (JSON.stringify(body.catalog||{}).length>240000) return failure('القائمة كبيرة جداً',413);
    const error=checkCatalog(body.catalog);
    if (error) return failure(error);
    if (!Number.isInteger(body.version)) return failure('نسخة القائمة مفقودة');
    const result=await db.prepare('UPDATE catalog SET data=?,version=version+1 WHERE id=1 AND version=?').bind(JSON.stringify({categories:body.catalog.categories,products:body.catalog.products}),body.version).run();
    if (!result.meta.changes) return failure('تغيّرت القائمة في جهاز آخر. أعد التحميل قبل الحفظ',409);
    return json({ok:true,version:body.version+1});
  }
  if (body.action==='upload') {
    if (typeof body.data!=='string'||!/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(body.data)) return failure('الصورة يجب أن تكون WebP');
    const raw=atob(body.data.slice(body.data.indexOf(',')+1));
    if (raw.length>350000 || raw.length<100 || raw.slice(0,4)!=='RIFF' || raw.slice(8,12)!=='WEBP') return failure('الصورة غير صالحة أو أكبر من 350 كيلوبايت',413);
    const id=crypto.randomUUID(), bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
    await db.prepare('INSERT INTO images (id,mime,body) VALUES (?,?,?)').bind(id,'image/webp',bytes.buffer).run();
    return json({url:'/api/image/'+id});
  }
  return failure('عملية غير معروفة',404);
}

