import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const base='https://ik.imagekit.io/minirccatalog';
const sheetUrl=base+'/tr:w-200,q-70,f-auto/products/sheet.webp';
const external='https://www.minircflying.com/images/plane%20photo.jpg';
const product=(id,cover)=>({Product_ID:id,SKU:id,Name_TH:id,Name_EN:id,Category_ID:'motor',Brand_ID:'',Status:'published',Availability:'in_stock',Price:100,...cover});
const products=[product('sheet',{Cover_URL:sheetUrl}),product('external',{Cover_URL:external}),product('d1',{Cover_Key:'/products/d1.webp'}),product('relative',{Cover_Key:'products/relative.webp'}),product('empty',{})];
const fixture={total:products.length,counts:{all:products.length,published:products.length,draft:0,hidden:0},products,categories:[{Category_ID:'motor',Name_TH:'Motor',Name_EN:'Motor',Status:'published'}],brands:[],categoryCounts:{motor:products.length},brandCounts:{},source:'sheet',status:{source:'sheet',configured:true,revision:1}};
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="orange"/></svg>';
try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/admin/',async route=>{
   const response=await route.fetch(),html=await response.text(),hook='if(demoMode)return mock(name,...args);';
   assert.ok(html.includes(hook));
   const replacement='if(demoMode){if(name==="adminList")return '+JSON.stringify(fixture)+';if(name==="adminGetProduct")return {product:'+JSON.stringify(products[0])+',expected:"fixture",specifications:[],images:[{Image_ID:"image-a",Product_ID:"sheet",Object_Key:"products/sheet.webp",Is_Cover:true},{Image_ID:"image-b",Product_ID:"sheet",Object_Key:'+JSON.stringify(external)+',Is_Cover:false}]};return mock(name,...args)}';
   await route.fulfill({response,body:html.replace(hook,replacement)});
  });
  for(const pattern of ['https://ik.imagekit.io/**','https://www.minircflying.com/images/**'])await p.route(pattern,r=>r.fulfill({contentType:'image/svg+xml',body:svg}));
  await p.goto('http://127.0.0.1:4178/admin/');
  await p.locator('.product-row').first().waitFor();
  for(const [id,url] of [['sheet',sheetUrl],['external',external],['d1',base+'/tr:w-160,q-75,f-auto/products/d1.webp'],['relative',base+'/tr:w-160,q-75,f-auto/products/relative.webp']]){
   const img=p.locator('[data-product-id="'+id+'"] .thumb img');await img.scrollIntoViewIfNeeded();
   assert.equal(await img.getAttribute('src'),url);
   await img.evaluate(i=>i.decode());
   assert.ok(await img.evaluate(i=>i.naturalWidth>0));
  }
  assert.equal(await p.locator('[data-product-id="empty"] .thumb').innerText(),'RC');
  await p.locator('[data-product-id="sheet"] .item-main').click();
  const images=p.locator('#images img');await images.nth(1).waitFor();
  assert.equal(await images.first().getAttribute('src'),base+'/tr:w-400,q-75,f-auto/products/sheet.webp');
  assert.equal(await images.nth(1).getAttribute('src'),external);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 console.log('PASS: Sheet Cover_URL, D1 Cover_Key, external and relative keys, missing image placeholder and detail gallery on mobile/desktop; mocked data only.');
}finally{await browser.close()}
