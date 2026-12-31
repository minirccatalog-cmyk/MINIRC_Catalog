import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc={en:'Motor',th:'Motor'};
const body=n=>({revision:1,categories:[{id:'motor',name:loc}],total:36,brands:['RC'],facets:[],products:Array.from({length:12},(_,i)=>{const sku='SKU-'+((n-1)*12+i);return {id:sku,sku,name:{th:sku,en:sku},description:loc,price:450,currency:'THB',category:'motor',brand:'RC',availability:'in_stock',specs:[],images:[{url:'/hero-banner.jpg'}]}})});
try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:844},locale:'en-US',hasTouch:width<720});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/catalog-snapshot.json',r=>r.fulfill({status:404}));
 await p.route('**/api/catalog?*',r=>r.fulfill({json:body(Number(new URL(r.request().url()).searchParams.get('page')))}));
  await p.route('**/api/board',r=>r.fulfill({json:{site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc,heroSubtitle:loc},posts:[{id:'post1',kind:'announcement',title:loc,body:loc,status:'published',imageUrl:'/hero-banner.jpg'}]}}));
  await p.goto('http://127.0.0.1:4178/');
  const back=()=>p.evaluate(()=>history.back());
  const hidden=selector=>p.locator(selector).waitFor({state:'hidden'});
  await p.locator('.board-expand-btn').first().click();await p.locator('.board-modal[open]').waitFor();
  await p.locator('.board-modal-raw').click();await p.locator('.board-lightbox').waitFor();
  await back();await hidden('.board-lightbox');assert.equal(await p.locator('.board-modal[open]').count(),1);
  await back();await hidden('.board-modal');
  await p.locator('.resource-nav button').first().click();await p.locator('.download-card').first().waitFor();
  if(width<720) await p.locator('.mobile-menu').click(); else await p.locator('.top-nav button').nth(1).click();
  await p.locator('.category-combos').click();await p.locator('.combo-card').first().waitFor();
  if(width>=720){await back();await p.locator('.card').first().waitFor();}
  await back();await p.locator('.download-card').first().waitFor();
  await back();await p.locator('.hero-btn-primary').waitFor();
  await p.locator('.hero-btn-primary').click();await p.locator('.card').first().waitFor();
  if(width<720){await p.locator('.mobile-menu').click();await p.locator('.sidebar.is-open').waitFor();await back();await hidden('.sidebar.is-open')}
  await p.locator('.card').first().click();await p.locator('.detail-dialog[open]').waitFor();
  await p.getByRole('button',{name:'Full screen',exact:true}).click();await p.locator('.gallery.is-full').waitFor();
  await back();await hidden('.gallery.is-full');assert.equal(await p.locator('.detail-dialog[open]').count(),1);
  await p.locator('.capture-btn').click();await p.locator('.share-card-dialog[open]').waitFor();
  await back();await hidden('.share-card-dialog');assert.equal(await p.locator('.detail-dialog[open]').count(),1);
  await back();await hidden('.detail-dialog[open]');
  await p.getByRole('button',{name:'Next page',exact:true}).first().click();await p.waitForFunction(()=>document.querySelector('.card .sku')?.textContent==='SKU-12');
  await back();await p.waitForFunction(()=>document.querySelector('.card .sku')?.textContent==='SKU-0');
  await back();await p.locator('.hero-btn-primary').waitFor();
  await p.evaluate(()=>history.forward());await p.locator('.card .sku').first().waitFor();
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS: mobile and desktop browser Back/Forward through board images, resources, drawer, detail, gallery, share card, pagination and home.');
}finally{await browser.close()}
