import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc={th:'Motor',en:'Motor'};
const p0={id:'a',sku:'SKU-A',name:{th:'Motor A',en:'Motor A'},description:loc,category:'motor',brand:'RC',price:100,currency:'THB',availability:'in_stock',specs:[],images:[],videoUrl:'https://www.youtube.com/watch?v=MuczkfeLz4Y'};
const p1={...p0,id:'b',sku:'SKU-B',name:{th:'Motor B',en:'Motor B'},videoUrl:''};
const result=(params)=>{const products=[p0,p1].filter(p=>(params.get('video')!=='1'||p.videoUrl)&&(!params.get('q')||p.sku.toLowerCase().includes(params.get('q').toLowerCase())));return {revision:1,total:products.length,categories:[{id:'motor',name:loc}],brands:['RC'],facets:[],products}};
try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:844},locale:'en-US',hasTouch:width<720});
  const fallback=width===390;
  await page.route('**/api/catalog?*',r=>fallback?r.fulfill({status:503}):r.fulfill({json:result(new URL(r.request().url()).searchParams)}));
  await page.route('**/api/board',r=>r.fulfill({json:{site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc,heroSubtitle:loc},posts:[]}}));
  await page.route('https://script.google.com/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:result(new URL(r.request().url()).searchParams)}));
  await page.goto('http://127.0.0.1:4178/');
  await page.locator('.hero-btn-primary').click();
  await page.locator('.card').nth(1).waitFor();
  assert.equal(await page.locator('.product-video-tag').count(),1);
  if(width<720)await page.locator('.mobile-filter').click();
  await page.getByLabel('Products with video only').check();
  await page.waitForFunction(()=>document.querySelectorAll('.card').length===1);
  assert.equal(await page.locator('.card .product-video-tag').count(),1);
  if(width<720){await page.evaluate(()=>history.back());await page.locator('.sidebar.is-open').waitFor({state:'hidden'});}
  // Back from the filter drawer may restore previous filters, so use a visible card with the video.
  await page.locator('.card').filter({has:page.locator('.product-video-tag')}).click();
  await page.locator('.detail-video .board-yt-facade').waitFor();
  await page.close();
 }
 console.log('PASS: mobile Sheet fallback and desktop D1 video badge, filter and playback facade.');
}finally{await browser.close();}
