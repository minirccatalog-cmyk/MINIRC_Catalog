import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {orderRpc,orderStatus,orderArchive} from '../backend/orders.js';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../backend/migration_004_orders.sql',import.meta.url),'utf8'));
sqlite.exec(`CREATE TABLE catalog_state(id,active_version);
INSERT INTO catalog_state VALUES(1,1);
CREATE TABLE products(id,version,sku,name_th,name_en,price_minor,availability,status);
INSERT INTO products VALUES('p',1,'SKU','สินค้า','Product',45000,'in_stock','published');`);
const DB={prepare(sql){
 function statement(args){return {first:async()=>sqlite.prepare(sql).get(...args),all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:sqlite.prepare(sql).run(...args)})}}
 return {...statement([]),bind:(...args)=>statement(args)};
},batch:async statements=>Promise.all(statements.map(statement=>statement.run()))};
const env={DB},id='a'.repeat(32),token='b'.repeat(64),hash=createHash('sha256').update(token).digest('hex');
const rpc=(name,data)=>orderRpc('adminOrder'+name,[data],env);
const lookup=async key=>(await (await orderStatus(new Request('https://example.test/api/orders/status',{method:'POST',body:JSON.stringify({id,token:key})}),env)).json()).order;
assert.equal(await lookup(token),null);
const request={id,hash,createdAt:Date.now(),items:[{id:'p',quantity:2}]};
assert.equal((await rpc('Preview',request))[0].price,45000);
let order=await rpc('Accept',request);
assert.equal(order.total,90000);
assert.equal((await rpc('Accept',request)).version,1);
assert.equal(await lookup('c'.repeat(64)),null);
const recovery=(await rpc('Share',{id})).token;
assert.equal((await lookup(recovery)).id,id);
await rpc('Revoke',{id});
assert.equal(await lookup(recovery),null);
order.items[0].packed=2;
// Reject invalid tracking during packed state
await assert.rejects(()=>rpc('Save',{...order,status:'packed',paid:true,tracking:'BAD123'}),/เลขพัสดุไปรษณีย์ไทยไม่ถูกต้อง/);
// Reject shipped without tracking
const packedNoTrack=await rpc('Save',{...order,status:'packed',paid:true,charges:[{label:'ค่าส่ง',detail:'ไปรษณีย์ไทย',amount:5000}]});
assert.equal(packedNoTrack.total,95000);
await assert.rejects(()=>rpc('Save',{...packedNoTrack,status:'shipped'}),/กรุณาจัดเตรียมสินค้าให้เรียบร้อย/);
// Save spaced sticker number while packed, normalize spaces, and expose via status lookup
order=await rpc('Save',{...packedNoTrack,status:'packed',tracking:'EL 9056 5021 0 TH'});
assert.equal(order.tracking,'EL905650210TH');
assert.equal((await lookup(token)).tracking,'EL905650210TH');
// Confirm shipped reusing saved tracking without re-typing
order=await rpc('Save',{...order,status:'shipped'});
assert.equal((await lookup(token)).tracking,'EL905650210TH');
const dashboard=await rpc('List',{search:'el905650210th',status:'shipped',paid:'1',sort:'high',page:99});
assert.equal(dashboard.total,1);
assert.equal(dashboard.page,1);
assert.equal(dashboard.orders[0].total,95000);
assert.equal(dashboard.counts.shipped,1);
assert.equal((await rpc('List',{search:'sku',status:'packed'})).total,0);
assert.equal((await rpc('List',{search:'สินค้า',sort:'low'})).total,1);

assert.equal((await orderArchive('orders-export',{},env)).orders.length,1);
sqlite.prepare('UPDATE orders SET shipped_at=?').run(Date.now()-15*86400000);
await orderArchive('orders-ack',{orders:[{id,version:order.version-1}]},env);
assert.equal(sqlite.prepare('SELECT count(*) n FROM orders').get().n,1);
await orderArchive('orders-ack',{orders:[{id,version:order.version}]},env);
assert.equal(sqlite.prepare('SELECT count(*) n FROM orders').get().n,0);

// Oversized status lookup must be rejected with 413 and nosniff header
const bigReq=new Request('https://example.test/api/orders/status',{method:'POST',body:JSON.stringify({id,token,pad:'x'.repeat(1200)})});
const bigRes=await orderStatus(bigReq,env);
assert.equal(bigRes.status,413);
assert.equal(bigRes.headers.get('X-Content-Type-Options'),'nosniff');

// Cancelled archived orders must also be purged after 14 days
const cid='c'.repeat(32);
await rpc('Accept',{id:cid,hash,createdAt:Date.now(),items:[{id:'p',quantity:1}]});
let cancelled=await rpc('Get',{id:cid});
cancelled=await rpc('Save',{...cancelled,status:'cancelled',paid:false});
sqlite.prepare('UPDATE orders SET updated_at=? WHERE id=?').run(Date.now()-15*86400000,cid);
await orderArchive('orders-ack',{orders:[{id:cid,version:cancelled.version}]},env);
assert.equal(sqlite.prepare('SELECT count(*) n FROM orders WHERE id=?').get(cid).n,0);

console.log('PASS: orders, tracking recovery, charges, shipment, 413 size limit, and shipped/cancelled archive retention');
