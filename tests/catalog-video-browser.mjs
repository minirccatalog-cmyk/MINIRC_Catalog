import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc={th:'Motor',en:'Motor'},images=['red','blue'].map(color=>({url:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="700" height="500"><rect width="700" height="500" fill="'+color+'"/></svg>')}));
const p0={id:'a',sku:'SKU-A',name:{th:'Motor A',en:'Motor A'},description:loc,category:'motor',brand:'RC',price:100,currency:'THB',availability:'in_stock',specs:[],images,videoUrl:'https://www.youtube.com/watch?v=MuczkfeLz4Y'};
const p1={...p0,id:'b',sku:'SKU-B',name:{th:'Motor B',en:'Motor B'},videoUrl:''};
const result=params=>{const products=[p0,p1].filter(p=>(params.get('video')!=='1'||p.videoUrl)&&(!params.get('q')||p.sku.toLowerCase().includes(params.get('q').toLowerCase())));return {revision:1,total:products.length,categories:[{id:'motor',name:loc}],brands:['RC'],facets:[],products}};
async function swipe(page){const b=await page.locator('.gallery-track').boundingBox(), c=await page.context().newCDPSession(page);const x=b.x+b.width*.85,y=b.y+b.height*.30;await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=12;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-b.width*.65*i/12,y}]});await page.waitForTimeout(15)}await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach()}
try{for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:844},locale:'en-US',hasTouch:width<720,isMobile:width<720});const errs=[];page.on('pageerror',e=>errs.push(e.message));const fallback=width===390;
 await page.route('**/catalog-snapshot.json',r=>r.fulfill({status:404}));
 await page.route('**/api/catalog?*',r=>fallback?r.fulfill({status:503}):r.fulfill({json:result(new URL(r.request().url()).searchParams)}));
 await page.route('**/api/board',r=>r.fulfill({json:{site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc,heroSubtitle:loc},posts:[]}}));
 await page.route('https://script.google.com/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:result(new URL(r.request().url()).searchParams)}));
 await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Mock video</title><p>video fixture</p>'}));
 await page.goto('http://127.0.0.1:4178/');await page.locator('.hero-btn-primary').click();await page.locator('.card').nth(1).waitFor();
 assert.equal(await page.locator('.card .media .product-video-tag').count(),1);
 await page.locator('.card').filter({has:page.locator('.product-video-tag')}).click();
 await page.locator('.gallery-video-play').waitFor();
 assert.equal(await page.locator('.photo-count').textContent(),'1 / 3');assert.equal(await page.locator('.gallery-thumbs button').count(),3);
 assert.equal(await page.locator('.gallery-thumbs button').first().getAttribute('aria-current'),'true');
 assert.equal(await page.locator('.gallery iframe').count(),0);
 if(width<720)await swipe(page);else await page.getByRole('button',{name:'Next photo'}).click();
 await page.waitForFunction(()=>document.querySelector('.photo-count')?.textContent==='2 / 3');await page.waitForTimeout(400);
 await page.getByRole('button',{name:'Video',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.photo-count')?.textContent==='1 / 3');await page.waitForTimeout(450);
 await page.getByRole('button',{name:'Play video Motor A'}).click();await page.locator('.gallery-video-player iframe').waitFor();
 await page.getByRole('button',{name:'Next photo'}).click();await page.waitForFunction(()=>document.querySelector('.photo-count')?.textContent==='2 / 3');assert.equal(await page.locator('.gallery iframe').count(),0);
 await page.getByRole('button',{name:'Video',exact:true}).click();await page.waitForTimeout(450);assert.equal(await page.locator('.gallery iframe').count(),0);
 await page.getByRole('button',{name:'Full screen',exact:true}).click();await page.locator('.gallery.is-full').waitFor();
 await page.evaluate(()=>history.back());await page.locator('.gallery:not(.is-full)').waitFor();
 await page.getByRole('button',{name:'Close',exact:true}).click();await page.locator('.detail-dialog').waitFor({state:'hidden'});
 await page.locator('.card').nth(1).click();await page.locator('.gallery').waitFor();assert.equal(await page.locator('.gallery-video-slide').count(),0);assert.equal(await page.locator('.photo-count').textContent(),'1 / 2');await page.getByRole('button',{name:'Close',exact:true}).click();
 if(width<720)await page.locator('.mobile-filter').click();await page.getByLabel('Products with video only').check();await page.waitForFunction(()=>document.querySelectorAll('.card').length===1);assert.equal(await page.locator('.card .media .product-video-tag').count(),1);assert.deepEqual(errs,[]);
 await page.close();
}console.log('PASS: video-first gallery, image swipe, playback teardown, no autoplay on return, fullscreen back, normal photo gallery and filter on desktop D1/mobile Sheet.');}finally{await browser.close();}
