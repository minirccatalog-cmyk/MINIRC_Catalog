import assert from 'node:assert/strict';
import {chromium,webkit,devices} from '@playwright/test';
const loc=x=>({th:x,en:x});
const products=Array.from({length:160},(_,i)=>({id:'p'+i,sku:'SKU-'+i,name:loc('Motor '+i),description:loc('Motor'),category:'motor',brand:i%2?'RC':'AIR',price:i+1,currency:'THB',availability:'in_stock',specs:[{label:loc('KV'),value:loc('980')}],images:[{url:'/demo/rc-packshots.webp'},{url:'/hero-banner.jpg'}]}));
const snapshot={schemaVersion:1,revision:1,total:products.length,categories:[{id:'motor',name:loc('Motor')}],brands:['AIR','RC'],categoryBrands:{motor:['AIR','RC']},products};
const post=(id,extra={})=>({id,kind:'announcement',title:loc('Post '+id),body:loc('Details '+id),status:'published',pinned:true,...extra});
const board={site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('Test')},posts:[post('one'),post('two'),post('draft',{status:'draft'}),post('expired',{expiresAt:'2000-01-01'}),post('ordinary',{pinned:false})]};
const key='minirc-shop-session-v1';
for(const engine of ['chromium','webkit']){
 const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}:{headless:true});
 try{
  const p=await browser.newPage({...devices[engine==='webkit'?'iPhone 13':'Pixel 7'],viewport:{width:390,height:844},locale:'en-US'});let catalogCalls=0,boardCalls=0,api=0;
  p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
  await p.route('**/api/snapshot/catalog.json',r=>{catalogCalls++;return r.fulfill({json:snapshot})});
  await p.route('**/api/snapshot/board.json',r=>{boardCalls++;return r.fulfill({json:board})});
  await p.route('**/api/catalog?*',r=>{api++;return r.fulfill({status:503})});
  await p.goto('http://127.0.0.1:4178/');
  const popup=p.locator('.pinned-announcement[open]');
  await popup.waitFor();assert.equal(await popup.locator('.pinned-dots button').count(),2);
  assert.equal(await popup.locator('h2').textContent(),'Post one');
  await p.waitForFunction(()=>document.querySelector('.pinned-announcement h2')?.textContent==='Post two',{},{timeout:5000});
  await p.waitForFunction(()=>document.querySelector('.pinned-announcement h2')?.textContent==='Post one',{},{timeout:5000});
  await popup.getByRole('button',{name:'Pause autoplay'}).click();await p.waitForTimeout(2200);assert.equal(await popup.locator('h2').textContent(),'Post one');
  await popup.getByRole('button',{name:'Next announcement'}).click();assert.equal(await popup.locator('h2').textContent(),'Post two');
  const b=await popup.locator('.pinned-slide-area').boundingBox();await p.mouse.move(b.x+b.width*.8,b.y+b.height/2);await p.mouse.down();await p.mouse.move(b.x+b.width*.2,b.y+b.height/2,{steps:5});await p.mouse.up();await p.waitForFunction(()=>document.querySelector('.pinned-announcement h2')?.textContent==='Post one');
  await popup.getByRole('button',{name:'Close announcements'}).click();
  await p.locator('.hero-btn-primary').click();await p.locator('.catalog-motion .card').first().waitFor();await p.waitForFunction(()=>scrollY===0);
  await p.locator('.mobile-filter').click();await p.locator('.sidebar [role=combobox]').first().click();await p.locator('.sidebar [role=option]').filter({hasText:/^RC$/}).click();await p.locator('.apply').click();
  await p.locator('.sort [role=combobox]').click();await p.locator('.sort [role=option]').filter({hasText:'Price: high to low'}).click();
  await p.waitForFunction(()=>document.querySelector('.catalog-motion .card .sku')?.textContent==='SKU-159');
  // Choose page two using the current themed pagination, preserving user changes.
  const wheel=p.locator('.wheel-number').filter({hasText:/^2$/});
  if(await wheel.count()){await p.locator('.wheel-number[data-near]').waitFor();const near=p.locator('.wheel-number').filter({hasText:/^2$/});const boxes=await near.evaluateAll(ns=>ns.map((n,i)=>({i,x:n.getBoundingClientRect().x,w:n.getBoundingClientRect().width})));const visible=boxes.find(x=>x.x>=0&&x.x+x.w<=390);assert.ok(visible);await near.nth(visible.i).click()}
  else await p.getByRole('button',{name:'Next page',exact:true}).first().click();
  await p.waitForFunction(()=>document.querySelector('.catalog-motion .card .sku')?.textContent==='SKU-87');
  await p.evaluate(()=>scrollTo(0,700));await p.waitForTimeout(250);
  const sku=await p.locator('.catalog-motion .card').nth(7).locator('.sku').textContent();await p.locator('.catalog-motion .card').nth(7).click();
  await p.locator('.detail-dialog[open]').waitFor();await p.locator('.gallery-thumbs button').nth(1).click();await p.waitForFunction(()=>document.querySelector('.photo-count')?.textContent==='2 / 2');
  await p.waitForFunction(k=>JSON.parse(sessionStorage.getItem(k)||"null")?.galleryIndex===1,key);const before=await p.evaluate(()=>scrollY);await p.reload();
  await p.locator('.detail-dialog[open]').waitFor();await p.waitForFunction(()=>document.querySelector('.photo-count')?.textContent==='2 / 2');
  assert.match(await p.locator('.detail-info .sku').textContent(),new RegExp(sku));assert.equal(await popup.count(),0);
  await p.locator('.detail-close').click();await p.waitForFunction(()=>!document.querySelector('.detail-dialog').open);
  await p.waitForFunction(()=>document.querySelector('.catalog-motion .card .sku')?.textContent==='SKU-87');
  assert.ok(Math.abs(await p.evaluate(()=>scrollY)-before)<90,'scroll restored');
  const session=await p.evaluate(k=>sessionStorage.getItem(k),key);assert.ok(session.length<5000);assert.equal(JSON.parse(session).filters.brand,'RC');assert.equal(JSON.parse(session).page,2);
  await p.locator('.top-nav button').first().click();await popup.waitFor();await popup.getByRole('button',{name:'Read details'}).click();
  await p.locator('.board-modal[open]').waitFor();const postName=await p.locator('.board-modal h2').textContent();await p.reload();
  await p.locator('.board-modal[open]').waitFor();assert.equal(await p.locator('.board-modal h2').textContent(),postName);assert.equal(await popup.count(),0);
  await p.locator('.board-modal-close').click();await p.waitForFunction(()=>!document.querySelector('.board-modal[open]'));
  await p.addInitScript(k=>{const v=JSON.parse(sessionStorage.getItem(k)||'null');if(v){v.at=Date.now()-25*3600000;sessionStorage.setItem(k,JSON.stringify(v))}},key);
  await p.reload();await popup.waitFor();assert.equal(await p.locator('.hero-banner').count(),1);await popup.getByRole('button',{name:'Close announcements'}).click();await p.locator('.hero-btn-primary').click();await p.waitForFunction(()=>document.querySelector('.catalog-motion .card .sku')?.textContent==='SKU-0');assert.equal(api,0);
  console.log('PASS',engine,'pinned carousel, pause/swipe, session '+session.length+' bytes, filter/page/scroll/product/gallery/post restore, expiry; snapshot fetches',catalogCalls,boardCalls);await p.close();
 }finally{await browser.close()}
}
