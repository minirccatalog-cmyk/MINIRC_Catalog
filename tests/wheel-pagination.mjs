import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc=x=>({th:x,en:x});
const products=Array.from({length:500},(_,i)=>({id:'p'+i,sku:'SKU-'+i,name:loc('Motor '+i),description:loc('Description'),category:'motor',brand:'RC',price:i+1,currency:'THB',availability:'in_stock',specs:[],images:[]}));
const snapshot={schemaVersion:1,revision:123,total:products.length,products,categories:[{id:'motor',name:loc('Motor')}],brands:['RC'],categoryBrands:{motor:['RC']}};
try{
 for(const width of [390,1440]){
  const mobile=width<720,p=await browser.newPage({viewport:{width,height:900},locale:'en-US',hasTouch:mobile,isMobile:mobile});
  const size=mobile?36:35,total=Math.ceil(500/size);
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
  const b=await track.boundingBox(),cell=await wheel.locator('.wheel-number').first().evaluate(el=>el.offsetWidth);
  if(mobile){
   const c=await p.context().newCDPSession(p),x=b.x+b.width*.78,y=b.y+b.height/2;
   await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let i=1;i<=8;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-cell*2*i/8,y}]});await p.waitForTimeout(25)}
   assert.equal(await p.locator('.card .sku').first().textContent(),'SKU-0');
   await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await p.waitForFunction(()=>document.querySelector('.card .sku')?.textContent!=='SKU-0');
  }else{
   const x=b.x+b.width*.78,y=b.y+b.height/2;
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-cell*2,y,{steps:10});
   await p.waitForTimeout(350);
   assert.equal(await p.locator('.card .sku').first().textContent(),'SKU-0');
   await p.mouse.up();await pageIs(3);
  }
  await wheel.getByRole('button',{name:'First page',exact:true}).click();await pageIs(1);
  await wheel.getByRole('button',{name:'Last page',exact:true}).click();await pageIs(total);
  await wheel.getByRole('button',{name:'Go to page',exact:true}).click();
  await wheel.getByRole('textbox').fill('4');await wheel.getByRole('button',{name:'Go',exact:true}).click();await pageIs(4);
  await track.scrollIntoViewIfNeeded();await track.focus();await p.keyboard.press('ArrowRight');await pageIs(5);
  assert.equal(calls,0);assert.equal(snapshots,1);
  console.log('PASS wheel',width,'drag/swipe, first/last, jump, keyboard, one snapshot, 0 extra API');
  await p.close();
 }
}finally{await browser.close()}
