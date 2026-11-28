import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const pin='123456789012',salt='test-salt';
const admin={id:1,salt,pin_hash:crypto.pbkdf2Sync(pin,salt,120000,32,'sha256').toString('hex')};
const catalog={id:1,version:1,data:{categories:[{id:'coffee',name:'قهوة',art:'assets/logo.svg'}],products:[{
  id:'americano',categoryId:'coffee',name:'أمريكانو',description:'',basePrice:5000,available:true,
  images:[],origins:[],optionGroups:[],requiresOrigin:false,sortOrder:0
}]}};
const sessions=new Map(),limits=new Map();
let handler;
globalThis.Deno={env:{get:key=>({SUPABASE_URL:'https://example.supabase.co',SUPABASE_SECRET_KEYS:'{"default":"sb_secret_test"}'})[key]},serve:fn=>handler=fn};
globalThis.fetch=async(url,options={})=>{
  const u=new URL(url),table=u.pathname.split('/').pop(),method=options.method||'GET',body=options.body?JSON.parse(options.body):null;
  const out=(data,status=200)=>new Response(status===204?null:JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
  if(!options.headers?.apikey||options.headers.apikey!=='sb_secret_test')return out({error:'bad key'},401);
  if(table==='piala_catalog'){
    if(method==='GET')return out([catalog]);
    if(method==='PATCH'){
      if(Number(u.searchParams.get('version')?.replace('eq.',''))!==catalog.version)return out([]);
      Object.assign(catalog,body);return out([catalog]);
    }
  }
  if(table==='piala_admin_auth'){
    if(method==='GET')return out([admin]);
    if(method==='PATCH'){Object.assign(admin,body);return out([]);}
  }
  if(table==='piala_sessions'){
    const key=u.searchParams.get('token_hash')?.replace('eq.','');
    if(method==='GET')return out(sessions.has(key)?[sessions.get(key)]:[]);
    if(method==='POST'){sessions.set(body.token_hash,body);return out(null,201);}
    if(method==='DELETE'){if(key&&key!=='not.is.null')sessions.delete(key);else sessions.clear();return out(null,204);}
  }
  if(table==='piala_login_limits'){
    const key=u.searchParams.get('id')?.replace('eq.','');
    if(method==='GET')return out(limits.has(key)?[limits.get(key)]:[]);
    if(method==='POST'){limits.set(body.id,body);return out(null,201);}
    if(method==='DELETE'){limits.delete(key);return out(null,204);}
  }
  return out({error:'unmocked '+table},404);
};
await import('../supabase/functions/piala-api/index.ts');
const url='https://example.supabase.co/functions/v1/piala-api',origin='https://novixai29.github.io';
const call=(action,body,token)=>handler(new Request(url+'?action='+action,{
  method:body?'POST':'GET',headers:{origin,...(body?{'content-type':'application/json'}:{}),...(token?{authorization:'Bearer '+token}:{})},
  ...(body?{body:JSON.stringify(body)}:{})
}));
assert.equal((await call('status')).status,200);
assert.equal((await call('login',{action:'login',pin:'000000000000'})).status,401);
let r=await call('login',{action:'login',pin});assert.equal(r.status,200);
const token=(await r.json()).token;assert.equal(token.length,64);
let data=await (await call('catalog')).json();assert.equal(data.products[0].available,true);
data.products[0].available=false;
r=await call('save',{action:'save',version:1,catalog:data},token);assert.equal(r.status,200);
assert.equal((await (await call('catalog')).json()).products[0].available,false);
assert.equal((await call('save',{action:'save',version:1,catalog:data},token)).status,409);
r=await call('changePin',{action:'changePin',oldPin:pin,newPin:'999999999999'},token);assert.equal(r.status,200);
assert.equal((await call('save',{action:'save',version:2,catalog:data},token)).status,401);
console.log('PASS: Edge login, shared availability, stale edit conflict, PIN rotation and session invalidation');

