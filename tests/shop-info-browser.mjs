import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc=s=>({th:s,en:s}), line='https://line.me/R/ti/p/@test-shop', phone='tel:+66891234567';
const product={id:'a',sku:'SKU-A',name:loc('Motor A'),description:loc('Motor'),category:'motor',brand:'RC',price:100,currency:'THB',availability:'in_stock',specs:[],images:[]};
const catalog={revision:1,total:1,categories:[{id:'motor',name:loc('Motor')}],brands:['RC'],facets:[],products:[product]};
const url='http://127.0.0.1:5178';
try {
 for(const width of [390,1440]){
  const fallback=width===390, page=await browser.newPage({viewport:{width,height:900},locale:'en-US'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const shopInfo={contact:{lineId:'@test-shop',lineUrl:line,facebookName:'Test Shop',facebookUrl:'https://www.facebook.com/testshop',phonePrimary:'089-1234567',phoneBackup:''},hours:{weekdays:loc('10:00–18:00'),saturday:loc('11:00–14:00'),sunday:loc('Closed'),note:loc('Test note')},location:{shopName:'Test Shop',address:loc('Test Address'),mapUrl:'https://maps.google.com/?q=Test',directionsUrl:'https://maps.google.com/?q=Test',mapEmbed:'https://maps.google.com/?q=Test&output=embed',note:loc('Test map note')},downloads:[],combos:[]};
  const board={site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('Test')},posts:[],shopInfo};
  await page.route('**/api/board',r=>fallback?r.fulfill({status:503}):r.fulfill({json:board}));
  await page.route('**/catalog-snapshot.json',r=>r.fulfill({status:404}));
 await page.route('**/api/catalog?*',r=>fallback?r.fulfill({status:503}):r.fulfill({json:catalog}));
  await page.route('https://script.google.com/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:new URL(r.request().url()).searchParams.get('action')==='board'?board:catalog}));
  await page.goto('http://127.0.0.1:4178/');
  await page.locator('.hero-btn-line[href="'+line+'"]').waitFor();
  assert.match(await page.locator('.hero-bar-hours').innerText(),/10:00–18:00/);
  assert.match(await page.locator('.footer-hours-list').innerText(),/10:00–18:00/);
  assert.equal(await page.locator('.hero-btn-fb').getAttribute('href'),shopInfo.contact.facebookUrl);
  const check=async scope=>{assert.equal(await page.locator(scope+' .shop-line').getAttribute('href'),line);assert.equal(await page.locator(scope+' a[href="'+phone+'"]').count(),1);assert.equal(await page.locator(scope+' .shop-phone-alt').count(),0)};
  await check('.footer-contact');
  await page.locator('.hero-btn-primary').click();await page.locator('.card').first().waitFor();
  await page.locator('.contact-menu summary').click();await check('.contact-popover');await page.keyboard.press('Escape');
  await page.locator('.card').first().click();await check('.detail-contact');await page.locator('.detail-close').click();
  await page.locator('.footer-resources button').first().click();assert.equal(await page.locator('.download-card').count(),0);
  if(width<720)await page.locator('.mobile-menu').click();else await page.locator('.top-nav button').nth(1).click();
  await page.locator('.category-combos').click();assert.equal(await page.locator('.combo-card').count(),0);
  assert.match(await page.locator('.footer-credit').innerText(),/Designed & Developed by PHANToM/);
  assert.deepEqual(errors,[]);await page.close();
 }
 const admin=await browser.newPage({viewport:{width:1440,height:900}});
 await admin.goto(url+'/admin/');await admin.locator('.nav-item[data-view="shopInfo"]').click();
 await admin.locator('#siSaveBtn:enabled').waitFor();
 await admin.locator('#siAddComboBtn').click();await admin.locator('#siAddComboBtn').click();
 await admin.locator('#siCombosList .si-item-card').first().locator('button.quiet').first().click();
 await admin.locator('#siAddComboBtn').click();
 const ids=await admin.locator('#siCombosList .si-item-card .si-grid input:nth-of-type(1)').evaluateAll(inputs=>inputs.map(i=>i.value).filter(v=>v.startsWith('combo-')));
 assert.equal(ids.length,2);assert.equal(new Set(ids).size,2);
 await admin.locator('#siSaveBtn').click();await admin.locator('#shopInfoNotice.err').waitFor();
 for(const card of await admin.locator('#siCombosList .si-item-card').all()){
  await card.locator('.si-grid input').first().fill('Test Combo');
 }
 await admin.locator('#siSaveBtn').click();await admin.locator('#shopInfoNotice:not(.err)').waitFor();
 await admin.close();
 console.log('PASS: dynamic storefront contact and hours, intentionally empty resources on D1 and Sheet fixtures; admin unique combo IDs and validation (local demo only).');
}finally{await browser.close()}
