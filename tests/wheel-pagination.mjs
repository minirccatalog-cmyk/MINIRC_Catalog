import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc=x=>({th:x,en:x});
const products=Array.from({length:1994},(_,i)=>({id:'p'+i,sku:'SKU-'+i,name:loc('Motor '+i),description:loc('Description'),category:'motor',brand:'RC',price:i+1,currency:'THB',availability:'in_stock',specs:[],images:[]}));
const snapshot={schemaVersion:1,revision:123,total:products.length,products,categories:[{id:'motor',name:loc('Motor')}],brands:['RC'],categoryBrands:{motor:['RC']}};
try{
 for(const width of [320,390,1440]){
  const mobile=width<720,p=await browser.newPage({viewport:{width,height:900},locale:'en-US',hasTouch:mobile,isMobile:mobile});
  const size=mobile?36:35,total=Math.ceil(products.length/size);
  let calls=0,snapshots=0;
  await p.addInitScript(()=>{localStorage.setItem('minirc-theme','obsidian');localStorage.setItem('minirc-lang','en')});
  await p.route('**/api/snapshot/catalog.json',r=>{snapshots++;return r.fulfill({json:snapshot})});
  await p.route('**/api/catalog?*',r=>{calls++;return r.fulfill({status:503})});
  await p.route('**/api/search-index',r=>{calls++;return r.fulfill({status:503})});
  await p.route('**/api/snapshot/board.json',r=>r.fulfill({json:{site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('Test')},posts:[]}}));
  await p.goto('http://127.0.0.1:4178/');await p.locator('.hero-btn-primary').click();
  if(!mobile){
   await p.waitForFunction(()=>document.querySelectorAll('.card').length===35);
   assert.equal(await p.locator('.wheel-pagination').count(),0);
   await p.getByRole('button',{name:'Next page',exact:true}).first().click();
   await p.waitForFunction(()=>document.querySelector('.card .sku')?.textContent==='SKU-35');
   assert.equal(calls,0);assert.equal(snapshots,1);
   console.log('PASS desktop original pagination, 0 extra API');await p.close();continue;
  }
  const wheel=p.locator('.wheel-pagination'),track=wheel.locator('.wheel-track');
  const pageIs=async n=>{await p.waitForFunction(x=>document.querySelector('.card .sku')?.textContent==='SKU-'+x,(n-1)*size);assert.equal(await wheel.locator('[aria-current=page]').textContent(),String(n))};
  await pageIs(1);
  const contact=p.locator('.contact-menu'),summary=contact.locator('summary');
  await summary.tap();assert.equal(await contact.evaluate(e=>e.open),true);
  await p.evaluate(()=>window.scrollBy(0,200));await p.waitForFunction(()=>!document.querySelector('.contact-menu').open);
  await summary.tap();assert.equal(await contact.evaluate(e=>e.open),true);
  await p.locator('.title-row h1').tap();assert.equal(await contact.evaluate(e=>e.open),false);
  await track.scrollIntoViewIfNeeded();await p.waitForTimeout(150);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  const near=()=>wheel.locator('.wheel-number[data-near]');
  const neighbors=async()=>near().evaluate(el=>[el.previousElementSibling?.textContent,el.textContent,el.nextElementSibling?.textContent]);
  assert.deepEqual(await neighbors(),[String(total),'1','2']);
  const c=await p.context().newCDPSession(p);
  async function swipe(direction){
   await track.scrollIntoViewIfNeeded();await p.waitForTimeout(100);
   const b=await track.boundingBox(),cell=await wheel.locator('.wheel-number').first().evaluate(el=>el.offsetWidth);
   const x=b.x+b.width*(direction===1?.79:.21),y=b.y+b.height/2;
   await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let i=1;i<=8;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-direction*cell*1.8*i/8,y}]});await p.waitForTimeout(35)}
   await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await p.waitForTimeout(750);
  }
  const initialUrl=p.url();
  await swipe(-1);await pageIs(1);
  assert.equal(p.url(),initialUrl);
  const picked=Number(await near().textContent());assert.ok(picked>1,'wrapped backwards from page 1');
  const nearBounds=await near().boundingBox(),trackBounds=await track.boundingBox();
  assert.ok(Math.abs(nearBounds.x+nearBounds.width/2-trackBounds.x-trackBounds.width/2)<3);
  await near().tap();await pageIs(picked);
  await wheel.getByRole('button',{name:'First page',exact:true}).click();await pageIs(1);
  await track.scrollIntoViewIfNeeded();await track.focus();await p.keyboard.press('ArrowRight');
  await p.waitForFunction(()=>document.querySelector('.wheel-number[data-near]')?.textContent==='2');
  await p.waitForTimeout(350);await pageIs(1);
  // Tap a neighboring number rather than the center: that exact number is committed.
  await near().evaluate(e=>e.scrollIntoView({block:'nearest',inline:'nearest'}));
  const third=await near().evaluate(e=>{const r=e.nextElementSibling.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}});
  await p.touchscreen.tap(third.x,third.y);await pageIs(3);
  await wheel.getByRole('button',{name:'Last page',exact:true}).click();await pageIs(total);
  assert.deepEqual(await neighbors(),[String(total-1),String(total),'1']);
  await swipe(1);await pageIs(total);const wrapped=Number(await near().textContent());assert.ok(wrapped<total);
  await near().tap();await pageIs(wrapped);
  await wheel.getByRole('button',{name:'Go to page',exact:true}).click();
  await wheel.getByRole('textbox').fill('4');await wheel.getByRole('button',{name:'Go',exact:true}).click();await pageIs(4);
  await track.scrollIntoViewIfNeeded();await track.focus();await p.keyboard.press('ArrowRight');
  await p.waitForFunction(()=>document.querySelector('.wheel-number[data-near]')?.textContent==='5');await p.waitForTimeout(300);await pageIs(4);
  await p.keyboard.press('Enter');await pageIs(5);
  assert.equal(calls,0);assert.equal(snapshots,1);
  console.log('PASS wheel',width,'swipe without selection, both wraps, exact number tap, jump, keyboard confirm, 0 extra API');
  await p.close();
 }
}finally{await browser.close()}
