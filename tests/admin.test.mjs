import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {onRequestGet,onRequestPost} from '../functions/api/admin.js';
import {onRequestGet as catalogGet} from '../functions/api/catalog.js';
import {onRequestGet as imageGet} from '../functions/api/image/[id].js';
import {checkCatalog} from '../lib/shared.js';
const db=new DatabaseSync(':memory:');
db.exec(fs.readFileSync(new URL('../migrations/0001_catalog.sql',import.meta.url),'utf8'));
const env={DB:{prepare(sql){let args=[];return{bind(...values){args=values.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v);return this},first(){return db.prepare(sql).get(...args)},run(){const info=db.prepare(sql).run(...args);return {meta:{changes:info.changes}}}}}},ADMIN_SETUP_TOKEN:'a-long-private-setup-secret'};
const url='https://piala.example/api/admin',origin='https://piala.example';
let session='';
async function post(action,extra={},cookie=session,source=origin){
  const request=new Request(url,{method:'POST',headers:{origin:source,contentType:'application/json',cookie},body:JSON.stringify({action,...extra})});
  return onRequestPost({request,env});
}
assert.equal((await onRequestGet({request:new Request(url),env})).status,200);
let r=await post('setup',{setupToken:'wrong',pin:'123456'});assert.equal(r.status,403);
r=await post('setup',{setupToken:env.ADMIN_SETUP_TOKEN,pin:'123456'});assert.equal(r.status,200);
session=r.headers.get('set-cookie').split(';')[0];
assert.equal((await post('setup',{setupToken:env.ADMIN_SETUP_TOKEN,pin:'123456'})).status,409);
assert.equal((await post('save',{catalog:{},version:1},session,'https://evil.example')).status,403);
let data=await (await catalogGet({env})).json();assert.equal(data.products.length,30);
const version=data.version;data.products.find(p=>p.id==='americano').origins[0].price=5500;
r=await post('save',{catalog:data,version});assert.equal(r.status,200);
assert.equal((await post('save',{catalog:data,version})).status,409);
data=await (await catalogGet({env})).json();assert.equal(data.products.find(p=>p.id==='americano').origins[0].price,5500);
data.products[0].images=['https://evil.example/track'];assert.ok(checkCatalog(data));data.products[0].images=[];
const webp=Buffer.alloc(120);webp.write('RIFF',0);webp.write('WEBP',8);
r=await post('upload',{data:'data:image/webp;base64,'+webp.toString('base64')});assert.equal(r.status,200);
const imageUrl=(await r.json()).url,photo=await imageGet({params:{id:imageUrl.split('/').pop()},env});
assert.equal(photo.status,200);assert.equal(photo.headers.get('content-type'),'image/webp');assert.equal((await photo.arrayBuffer()).byteLength,120);
r=await post('changePin',{oldPin:'123456',newPin:'654321'});assert.equal(r.status,200);
assert.equal((await post('save',{catalog:data,version:data.version},session)).status,401);
session=r.headers.get('set-cookie').split(';')[0];
assert.equal((await post('logout')).status,200);
assert.equal((await post('login',{pin:'654321'},'')).status,200);
console.log('PASS: setup secret, PIN authentication, origin guard, catalog persistence, concurrent edit conflict, image URL validation, PIN rotation and logout');

