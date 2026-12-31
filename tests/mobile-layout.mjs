import assert from 'node:assert/strict';
import {chromium,devices} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc=x=>({th:x,en:x});
const products=Array.from({length:40},(_,i)=>({id:'p'+i,sku:'SKU-'+i,name:loc('Motor '+i),description:loc('Motor'),category:'motor',brand:'RC',price:100,currency:'THB',availability:'in_stock',specs:[],images:[]}));
const catalog={schemaVersion:1,revision:1,total:products.length,categories:[{id:'motor',name:loc('Motor')}],brands:['RC'],categoryBrands:{motor:['RC']},products};
const board={site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('Test')},posts:[],shopInfo:{contact:{lineId:'@test-shop',lineUrl:'https://line.me/R/ti/p/@test-shop',facebookName:'MiniRc-Kai Sonthaya Thongdee',facebookUrl:'https://www.facebook.com/testshop',phonePrimary:'089-1234567',phoneBackup:'081-4452649'},hours:{weekdays:loc('10:00–18:00'),saturday:loc('11:00–14:00'),sunday:loc('Closed'),note:loc('Test note')},location:{shopName:'Test Shop',address:loc('Test Address'),mapUrl:'https://maps.google.com/?q=Test',directionsUrl:'https://maps.google.com/?q=Test',mapEmbed:'https://maps.google.com/?q=Test&output=embed',note:loc('Test map note')},downloads:[],combos:[]}};
try{
 for(const width of [320,360,390,412,1440]){
  const mobile=width<=720;
  const p=await browser.newPage({...mobile?devices['Pixel 7']:{},viewport:{width,height:850},locale:'th-TH'});
  await p.route('**/api/snapshot/catalog.json',r=>r.fulfill({json:catalog}));
  await p.route('**/api/snapshot/board.json',r=>r.fulfill({json:board}));
  await p.route('**/api/board',r=>r.fulfill({json:board}));
  await p.goto('http://127.0.0.1:4178/');
  await p.locator('.footer-contact .shop-fb small').filter({hasText:board.shopInfo.contact.facebookName}).waitFor();
  await p.locator('.hero-btn-primary').click();await p.locator('.card').first().waitFor();
  const menu=p.locator('.utility-menu'),trigger=menu.locator('summary');
  const assertFits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1&&Math.abs(innerWidth-document.documentElement.clientWidth)<=1),'overflow at '+width);
  await p.waitForFunction(()=>window.scrollY===0);await p.waitForTimeout(400);await assertFits();
  await trigger.click();assert.equal(await menu.evaluate(e=>e.open),true);
  if(mobile){for(const n of [2,3,4]){await menu.locator('.utility-cols-options button').getByText(String(n),{exact:true}).tap();assert.equal(await menu.evaluate(e=>e.open),true);await assertFits()}}
  const title=p.locator('.title-row h1');
  if(mobile)await p.touchscreen.tap(15,Math.round((await title.boundingBox()).y+10));else await title.click();
  assert.equal(await menu.evaluate(e=>e.open),false,'outside closes');
  await trigger.click();
  await p.evaluate(()=>window.scrollBy(0,200));
  await p.waitForFunction(()=>!document.querySelector('.utility-menu').open);
  await p.waitForTimeout(200);await trigger.click();await p.keyboard.press('Escape');assert.equal(await menu.evaluate(e=>e.open),false);
  await trigger.click();await menu.locator('.utility-popover > button').last().click();await assertFits();
  await p.close();
 }
 console.log('PASS: mobile viewport width with long Facebook name; all grid choices, outside tap, scroll and Escape dismissal, both themes.');
}finally{await browser.close()}
