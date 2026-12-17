import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {classifyCells,decideBatchWasm,decideJS,mergeCells,valueHash} from '../backend/rust-merge/field-merge.js';
const data=await readFile(new URL('../backend/rust-merge/field_merge.wasm',import.meta.url));
const {instance:wasm}=await WebAssembly.instantiate(data,{});
const now=Date.parse('2026-12-17T12:00:00Z'), t1=now-10000,t2=now-5000;
const meta=async(v,t)=>({changedAt:t,hash:await valueHash(v)});
const cells=[
 {key:'p1:Price',base:450,d1:490,sheet:450},
 {key:'p1:Description_TH',base:'เดิม',d1:'เดิม',sheet:'ใหม่'},
 {key:'p2:Price',base:100,d1:110,sheet:105,d1Meta:await meta(110,t2),sheetMeta:await meta(105,t1)},
 {key:'p3:Price',base:100,d1:110,sheet:120,d1Meta:await meta(110,t1),sheetMeta:await meta(120,t2)},
 {key:'p4:Price',base:100,d1:110,sheet:120,d1Meta:await meta(110,t1),sheetMeta:await meta(999,t2)},
 {key:'p5:Price',base:100,d1:110,sheet:120,d1Meta:await meta(110,t1),sheetMeta:await meta(120,t1)},
 {key:'p6:Name_EN',base:'A',d1:'B',sheet:'B'},
 {key:'p7:SKU',base:'SKU-1',d1:'SKU-1',sheet:'SKU-1'},
 {key:'p8:Price',base:100,d1:0,sheet:100},
 {key:'p9:Price',base:100,d1:110,sheet:120,d1Meta:await meta(110,t1)},
 {key:'p10:Price',base:100,d1:110,sheet:120,d1Meta:await meta(110,t1),sheetMeta:await meta(120,now+300000)},
 {key:'p11:Description_TH',base:'',d1:'ข้อความ',sheet:'ข้อความอื่น'}
];
const ref=await mergeCells(cells,{now}),result=await mergeCells(cells,{now,wasm});
assert.deepEqual(result,ref);
assert.deepEqual(result.map(x=>x.decision),['d1','sheet','d1','sheet','conflict','conflict','identical','unchanged','d1','conflict','conflict','conflict']);
assert.deepEqual(result.slice(0,4).map(x=>x.value),[490,'ใหม่',110,120]);assert.equal(result[8].value,0);
await assert.rejects(()=>classifyCells([cells[0],cells[0]],now),/duplicate/);
const input=Array.from({length:100000},(_,i)=>({flags:i%32,d1Ms:t1,sheetMs:i%2?t2:t1}));
const expect=Uint8Array.from(input,x=>decideJS(x.flags,x.d1Ms,x.sheetMs));assert.deepEqual(decideBatchWasm(wasm,input),expect);
let start=performance.now();for(let i=0;i<5;i++)Uint8Array.from(input,x=>decideJS(x.flags,x.d1Ms,x.sheetMs));const js=(performance.now()-start)/5;
start=performance.now();for(let i=0;i<5;i++)decideBatchWasm(wasm,input);const rust=(performance.now()-start)/5;
console.log('PASS: independent same-row cells, newer D1, newer Sheet, invalid hash, equal timestamp, identical value, zero, missing/invalid timestamp, duplicate key, 100000-case JS/WASM parity.');
console.log(JSON.stringify({wasmBytes:data.length,batchCells:input.length,jsMs:Math.round(js*100)/100,wasmMs:Math.round(rust*100)/100,scope:'decision only; no network, database or SHA-256 timing'}));
