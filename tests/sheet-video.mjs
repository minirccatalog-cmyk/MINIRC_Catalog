import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const items=[
 {Product_ID:'a',SKU:'SKU-A',Name_TH:'Motor A',Name_EN:'Motor A',Category_ID:'c',Status:'published',Availability:'in_stock',Video_URL:'https://www.youtube.com/watch?v=test'},
 {Product_ID:'b',SKU:'SKU-B',Name_TH:'Motor B',Name_EN:'Motor B',Category_ID:'c',Status:'published',Availability:'in_stock',Video_URL:''},
 {Product_ID:'c',SKU:'SKU-C',Name_TH:'Motor C',Name_EN:'Motor C',Category_ID:'c',Status:'draft',Video_URL:'https://www.youtube.com/watch?v=hidden'}
];
const data={Categories:[{Category_ID:'c',Name_TH:'Motor',Name_EN:'Motor',Status:'published'}],Products:items,Brands:[],Specifications:[],Product_Images:[]};
const cache=new Map();
const ctx=vm.createContext({values_:name=>data[name],fingerprint_:s=>createHash('sha256').update(JSON.stringify(s)).digest('hex'),bridgeResponse_:x=>x,CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},PROPS:()=>({getProperty:()=>0})});
vm.runInContext(readFileSync('apps-script/PublicCatalog.gs','utf8'),ctx);
const get=parameter=>ctx.publicCatalogResponse_({parameter});
assert.equal(get({}).total,2);
assert.equal(get({video:'1'}).total,1);
assert.equal(get({video:'1',q:'SKU-A'}).products[0].videoUrl,items[0].Video_URL);
assert.equal(get({video:'1',q:'SKU-B'}).total,0);
assert.equal(get({}).total,2);
assert.equal(get({snapshot:'1'}).products.length,2);assert.equal(get({snapshot:'1'}).products.some(p=>p.id==='c'),false);
console.log('PASS: Sheet fallback video filter, search, published status and response.');
