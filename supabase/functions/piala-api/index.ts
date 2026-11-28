import {checkCatalog} from './shared.js';

const project = Deno.env.get('SUPABASE_URL')!;
const modern = Deno.env.get('SUPABASE_SECRET_KEYS');
const secret = modern ? JSON.parse(modern).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const legacy = !modern;
const allow = new Set(['https://novixai29.github.io','http://localhost:8000','http://127.0.0.1:8000']);
const enc = new TextEncoder();
const hex = (bytes: Uint8Array) => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const sha = async (s: string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));
const equal = (a: string,b: string) => {
  if(a.length!==b.length)return false;
  let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
  return diff===0;
};
async function pinHash(pin: string,salt: string) {
  const key=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:120000,hash:'SHA-256'},key,256)));
}
const dbHeaders = (extra: Record<string,string>={}) => ({
  apikey:secret,
  ...(legacy?{authorization:'Bearer '+secret}:{}),
  ...extra
});
async function rest(path:string,options:RequestInit={}) {
  const r=await fetch(project+'/rest/v1/'+path,{...options,headers:dbHeaders({
    'content-type':'application/json',
    ...(options.headers as Record<string,string>||{})
  })});
  if(!r.ok)throw Error('Database '+r.status+': '+(await r.text()).slice(0,200));
  const text=await r.text();return text?JSON.parse(text):null;
}
async function one(table:string,filter:string) {
  const rows=await rest(table+'?'+filter+'&select=*');
  return rows?.[0]||null;
}
async function session(req:Request) {
  const match=req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/);
  if(!match)return null;
  const hash=await sha(match[1]);
  const row=await one('piala_sessions','token_hash=eq.'+hash);
  return row?.expires_at>Date.now()?{hash}:null;
}
async function issue() {
  const token=random();
  await rest('piala_sessions',{method:'POST',body:JSON.stringify({token_hash:await sha(token),expires_at:Date.now()+12*3600000})});
  return {ok:true,token};
}
Deno.serve(async req=>{
  const origin=req.headers.get('origin')||'';
  const cors=allow.has(origin)?{
    'access-control-allow-origin':origin,
    'access-control-allow-methods':'GET, POST, OPTIONS',
    'access-control-allow-headers':'authorization, content-type',
    'vary':'Origin'
  }:{'vary':'Origin'};
  const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{
    status,headers:{...cors,'content-type':'application/json; charset=utf-8','cache-control':'no-store'}
  });
  if(req.method==='OPTIONS')return allow.has(origin)?new Response(null,{status:204,headers:cors}):reply({error:'Origin denied'},403);
  if(origin&&!allow.has(origin))return reply({error:'Origin denied'},403);
  const action=new URL(req.url).searchParams.get('action')||'catalog';
  try{
    if(req.method==='GET'&&action==='catalog'){
      const row=await one('piala_catalog','id=eq.1');
      return row?reply({...row.data,version:row.version}):reply({error:'Catalog not initialized'},503);
    }
    if(req.method==='GET'&&action==='status')return reply({ready:!!await one('piala_admin_auth','id=eq.1'),authenticated:!!await session(req)});
    if(req.method!=='POST'||!allow.has(origin))return reply({error:'Method denied'},405);
    if(Number(req.headers.get('content-length')||0)>650000)return reply({error:'الطلب كبير جداً'},413);
    let body:any;try{body=await req.json();}catch{return reply({error:'طلب غير صالح'},400);}
    if(!body||typeof body.action!=='string')return reply({error:'طلب غير صالح'},400);
    if(body.action==='login'){
      const pin=String(body.pin||'');
      if(!/^\d{6,12}$/.test(pin))return reply({error:'الرمز غير صحيح'},401);
      const ip=await sha(req.headers.get('x-forwarded-for')||req.headers.get('cf-connecting-ip')||'unknown');
      const limit=await one('piala_login_limits','id=eq.'+ip);
      if(limit?.locked_until>Date.now())return reply({error:'محاولات كثيرة. انتظر 30 ثانية ثم حاول مجدداً'},429);
      const admin=await one('piala_admin_auth','id=eq.1');
      if(!admin)return reply({error:'الإدارة غير جاهزة'},503);
      if(!equal(await pinHash(pin,admin.salt),admin.pin_hash)){
        const attempts=(limit?.attempts||0)+1;
        await rest('piala_login_limits?on_conflict=id',{method:'POST',headers:{prefer:'resolution=merge-duplicates'},body:JSON.stringify({id:ip,attempts:attempts>=5?0:attempts,locked_until:attempts>=5?Date.now()+30000:0})});
        return reply({error:'الرمز غير صحيح'},401);
      }
      await rest('piala_login_limits?id=eq.'+ip,{method:'DELETE'});
      return reply(await issue());
    }
    const auth=await session(req);
    if(!auth)return reply({error:'انتهت جلسة الإدارة. ادخل الرمز من جديد'},401);
    if(body.action==='logout'){
      await rest('piala_sessions?token_hash=eq.'+auth.hash,{method:'DELETE'});
      return reply({ok:true});
    }
    if(body.action==='changePin'){
      const admin=await one('piala_admin_auth','id=eq.1');
      if(!/^\d{6,12}$/.test(String(body.newPin||''))||!equal(await pinHash(String(body.oldPin||''),admin.salt),admin.pin_hash))return reply({error:'الرمز الحالي أو الجديد غير صالح'},403);
      const salt=random(),pin_hash=await pinHash(body.newPin,salt);
      await rest('piala_admin_auth?id=eq.1',{method:'PATCH',body:JSON.stringify({salt,pin_hash})});
      await rest('piala_sessions?token_hash=not.is.null',{method:'DELETE'});
      return reply(await issue());
    }
    if(body.action==='save'){
      if(JSON.stringify(body.catalog||{}).length>240000)return reply({error:'القائمة كبيرة جداً'},413);
      const error=checkCatalog(body.catalog);
      if(error)return reply({error},400);
      if(!Number.isInteger(body.version))return reply({error:'نسخة القائمة غير صالحة'},400);
      const rows=await rest('piala_catalog?id=eq.1&version=eq.'+body.version,{
        method:'PATCH',headers:{prefer:'return=representation'},
        body:JSON.stringify({data:{categories:body.catalog.categories,products:body.catalog.products},version:body.version+1,updated_at:new Date().toISOString()})
      });
      if(!rows?.length)return reply({error:'تغيرت القائمة بجهاز آخر. حدّث صفحة الإدارة قبل الحفظ'},409);
      return reply({ok:true,version:body.version+1});
    }
    if(body.action==='upload'){
      if(typeof body.data!=='string'||!/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(body.data))return reply({error:'الصورة يجب أن تكون WebP'},400);
      let raw:string;try{raw=atob(body.data.slice(body.data.indexOf(',')+1));}catch{return reply({error:'الصورة غير صالحة'},400);}
      if(raw.length<100||raw.length>350000||raw.slice(0,4)!=='RIFF'||raw.slice(8,12)!=='WEBP')return reply({error:'الصورة غير صالحة أو كبيرة جداً'},413);
      const id=crypto.randomUUID(),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
      const upload=await fetch(project+'/storage/v1/object/piala-products/'+id+'.webp',{
        method:'POST',headers:dbHeaders({'content-type':'image/webp','x-upsert':'false'}),body:bytes
      });
      if(!upload.ok)throw Error('Storage '+upload.status+': '+(await upload.text()).slice(0,200));
      return reply({url:project+'/storage/v1/object/public/piala-products/'+id+'.webp'});
    }
    return reply({error:'عملية غير معروفة'},404);
  }catch(e){console.error(e);return reply({error:'تعذر تنفيذ العملية على الخادم'},500);}
});

