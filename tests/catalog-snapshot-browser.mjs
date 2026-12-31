import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc=x=>({th:x,en:x});
const products=Array.from({length:100},(_,i)=>({id:'p'+String(i).padStart(3,'0'),sku:'SKU-'+i,name:loc('Motor '+i),description:loc('Description'),category:i<70?'motor':'servo',brand:i%2?'RC':'AIR',price:i+1,currency:'THB',availability:i%3?'in_stock':'out_of_stock',videoUrl:i%2?'https://www.youtube.com/watch?v=test':'',specs:[{label:loc('KV'),value:loc('980')}],images:[]}));
const snapshot={schemaVersion:1,verifiedAt:new Date().toISOString(),revision:123,total:products.length,products,categories:[{id:'plane',name:loc('Plane')},{id:'motor',name:loc('Motor'),parent:'plane'},{id:'servo',name:loc('Servo'),parent:'plane'}],brands:['AIR','RC'],categoryBrands:{motor:['AIR','RC'],servo:['AIR','RC']}};
try {
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900},locale:'en-US'}),expected=width>=901?35:36;
  let requests=0,snapshots=0;
  await p.route('**/api/snapshot/catalog.json',r=>{snapshots++;return r.fulfill({json:snapshot})});
  await p.route('**/api/catalog?*',r=>{requests++;return r.fulfill({status:503})});
  await p.route('**/api/search-index',r=>{requests++;return r.fulfill({status:503})});
  await p.route('**/api/board',r=>r.fulfill({json:{site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('Test')},posts:[]}}));
  await p.goto('http://127.0.0.1:4178/');await p.locator('.hero-btn-primary').click();
  await p.waitForFunction(n=>document.querySelectorAll('.card').length===n,expected);
  await p.getByRole('button',{name:'Next page',exact:true}).first().click();
  await p.waitForFunction(n=>document.querySelector('.card .sku')?.textContent==='SKU-'+n,expected);
  if(width<720)await p.locator('.mobile-filter').click();
  await p.getByLabel('Products with video only').check();
  if(width<720)await p.keyboard.press('Escape');
  await p.waitForFunction(n=>document.querySelectorAll('.card').length===n,expected);
  assert.equal(await p.locator('.card .media .product-video-tag').count(),expected);
  await p.locator('.search-wrap input').first().fill('SKU-99');
  await p.waitForFunction(()=>document.querySelectorAll('.card').length===1&&document.querySelector('.card .sku')?.textContent==='SKU-99');
  assert.equal(requests,0);assert.equal(snapshots,1);
  await p.close();
 }
 console.log('PASS: 36 mobile / 35 desktop, local pagination/video filter, one snapshot fetch, zero catalog/search API requests.');
}finally{await browser.close()}
