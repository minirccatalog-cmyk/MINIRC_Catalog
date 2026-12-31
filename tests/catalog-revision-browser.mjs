import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},locale:'en-US'});
 const requested=[],fallback=[];
 const loc={th:'Motor',en:'Motor'};
 const body=(n,source)=>({revision:source==='sheet'?2:1,categories:[{id:'motor',name:loc}],total:60,brands:['RC'],facets:[],products:Array.from({length:12},(_,i)=>{const sku='SKU-'+((n-1)*12+i);return {id:sku,sku,name:{th:sku,en:sku},description:loc,price:450,currency:'THB',category:'motor',brand:'RC',availability:'in_stock',specs:[],images:[]}})});
 await p.route('**/catalog-snapshot.json',r=>r.fulfill({status:404}));
 await p.route('**/api/catalog?*',async r=>{
  const n=Number(new URL(r.request().url()).searchParams.get('page'));requested.push(n);
  await new Promise(resolve=>setTimeout(resolve,550));
  if(n===4)await r.fulfill({status:503,json:{error:'quota'}});else await r.fulfill({json:body(n,'d1')});
 });
 await p.route('**/api/board',r=>r.fulfill({status:503}));
 await p.route('https://script.google.com/**',async r=>{
  const params=new URL(r.request().url()).searchParams;
  await new Promise(resolve=>setTimeout(resolve,650));
  if(params.get('action')==='board'){
   await r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc,heroSubtitle:loc},posts:[{id:'post',kind:'announcement',title:loc,body:loc,status:'published',pinned:false}]}});
   return;
  }
  const n=Number(params.get('page'));fallback.push(n);
  await r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:body(n,'sheet')});
 });
 await p.goto('http://127.0.0.1:4178/');
 await p.locator('.hero-loading-placeholder.motion-shimmer').waitFor();
 await p.locator('.board-skeleton').first().waitFor();
 await p.locator('.hero-btn-primary').click();
 await p.locator('.card .sku').first().waitFor();
 await p.waitForTimeout(1000);
 assert.deepEqual(requested,[1],'no speculative initial page');
 const next=()=>p.getByRole('button',{name:'Next page',exact:true}).first().click();
 await next();await p.locator('.catalog-page-skeleton').waitFor();assert.equal(await p.locator('.card').count(),0);assert.equal(await p.locator('.catalog-page-skeleton .skeleton-card').count(),12);
 await p.waitForFunction(()=>document.querySelector('.card .sku')?.textContent==='SKU-12');
 assert.equal(await p.locator('.motion-next').count(),1);
 // Wait for idle prefetch, which should fetch only page 3.
 await p.waitForTimeout(1500);
 assert.deepEqual(requested,[1,2,3]);
 await next();await p.waitForFunction(()=>document.querySelector('.card .sku')?.textContent==='SKU-24');
 assert.equal(requested.filter(n=>n===3).length,1);
 await next();await p.locator('.catalog-page-skeleton').waitFor();assert.equal(await p.locator('.card').count(),0);await p.waitForFunction(()=>document.querySelector('.card .sku')?.textContent==='SKU-36');
 assert.equal(await p.locator('.fallback-banner,.catalog-progress').count(),0);
 assert.ok(fallback.includes(4));await p.waitForTimeout(1000);
 assert.ok(!requested.includes(5),'no prefetch while sheet fallback is active');
 await p.locator('.sidebar [role=combobox]').first().click();await p.locator('.sidebar [role=option]').filter({hasText:/^RC$/}).click();
 await p.locator('.catalog-skeleton-grid:not(.skeleton-quiet)').waitFor();
 await p.locator('.motion-filter .card').first().waitFor();
 assert.equal(await p.locator('.catalog-progress').count(),0);
 await p.setViewportSize({width:390,height:844});
 await p.locator('.hp-mobile button[aria-label="Next page"]').click();
 await p.locator('.catalog-page-skeleton').waitFor();assert.equal(await p.locator('.card').count(),0);
 await p.waitForFunction(()=>document.querySelector('.card .sku')?.textContent==='SKU-12');
 console.log('PASS: desktop and mobile page skeletons, production pagination, next-page-only idle prefetch, cached navigation, mocked Sheet fallback without speculative reads.');
}finally{await browser.close()}
