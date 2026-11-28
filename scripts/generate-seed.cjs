const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),sandbox={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'products.js'),'utf8'),sandbox);
const data=JSON.stringify(sandbox.window.PIALA_CATALOG).replace(/'/g,"''");
const sql=`CREATE TABLE IF NOT EXISTS catalog (id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS admin (id INTEGER PRIMARY KEY CHECK(id=1),salt TEXT NOT NULL,hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS login_limits (ip_hash TEXT PRIMARY KEY,attempts INTEGER NOT NULL,locked_until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY,mime TEXT NOT NULL,body BLOB NOT NULL);
INSERT OR IGNORE INTO catalog (id,data,version) VALUES (1,'${data}',1);
`;
fs.mkdirSync(path.join(root,'migrations'),{recursive:true});
fs.writeFileSync(path.join(root,'migrations','0001_catalog.sql'),sql);
console.log('Seeded migration from',sandbox.window.PIALA_CATALOG.products.length,'products');

