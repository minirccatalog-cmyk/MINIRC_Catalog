import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc={th:'MINI RC',en:'MINI RC'};
const base=process.env.MINIRC_QA_URL||'http://127.0.0.1:4178/';
try{
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:840},locale:'en-US'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/api/board',r=>r.fulfill({json:{site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc,heroSubtitle:loc},posts:[]}}));
  await p.route('**/catalog-snapshot.json',r=>r.fulfill({status:404}));
 await p.route('**/api/catalog?*',r=>r.fulfill({json:{revision:1,categories:[],products:[],total:0,brands:[],facets:[]}}));
  await p.route('**/hero-banner*.jpg',async r=>{await new Promise(x=>setTimeout(x,1300));await r.continue()});
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.locator('.hero-picture-pending').waitFor({state:'attached'});
  await p.locator('.hero-loading-placeholder.motion-shimmer').waitFor({state:'visible'});
  assert.equal(await p.locator('.hero-art-wrap').getAttribute('aria-busy'),'true');
  assert.equal(await p.locator('.hero-picture-pending').evaluate(e=>getComputedStyle(e).opacity),'0');
  await p.screenshot({path:'test-results/hero-skeleton-'+width+'.png'});
  await p.locator('.hero-picture.hero-reveal').waitFor();
  assert.equal(await p.locator('.hero-loading-placeholder').count(),0);
  assert.equal(await p.locator('.hero-art-wrap').getAttribute('aria-busy'),'false');
  assert.ok(await p.locator('.hero-art').evaluate(img=>img.complete&&img.naturalWidth>0));
  // The banner is now below a multi-screen 3D section: global scroll must not fade it.
  await p.locator('.hero-banner').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await p.waitForFunction(()=>window.scrollY>220&&getComputedStyle(document.querySelector('.hero-picture')).opacity==='1');
  const art=await p.locator('.hero-art-wrap').evaluate(e=>({opacity:getComputedStyle(e).opacity,transform:getComputedStyle(e).transform,mask:getComputedStyle(e.querySelector('.hero-art')).maskImage}));
  assert.deepEqual(art,{opacity:'1',transform:'none',mask:'none'});
  await p.screenshot({path:'test-results/hero-full-opacity-'+width+'.png'});
  assert.deepEqual(errors,[]);
  await p.close();
 }
 console.log('PASS: hero skeleton remains visible while actual image is delayed on desktop and mobile; reveals only after image load and stays fully opaque below the 3D tour.');
}finally{await browser.close()}
