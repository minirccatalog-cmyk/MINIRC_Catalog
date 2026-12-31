import assert from 'node:assert/strict';
import {chromium,webkit,devices} from '@playwright/test';

const loc=x=>({th:x,en:x});
const products=Array.from({length:100},(_,i)=>({id:'p'+i,sku:'SKU-'+i,name:loc('Motor '+i),description:loc('Motor'),category:'motor',brand:'RC',price:100,currency:'THB',availability:'in_stock',specs:[],images:[{url:'/demo/rc-packshots.webp',thumb:'/demo/rc-packshots.webp',alt:loc('Motor')}]}));
const catalog={schemaVersion:1,revision:1,total:products.length,categories:[{id:'motor',name:loc('Motor')}],brands:['RC'],categoryBrands:{motor:['RC']},products};
const board={site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('Test')},posts:[]};

for(const engine of ['chromium','webkit']){
 const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}:{headless:true});
 try{
  const p=await browser.newPage({...devices[engine==='webkit'?'iPhone 13':'Pixel 7'],locale:'en-US'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  if(engine==='chromium'){
   await p.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{get:()=>2}));
   const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  }
  let requests=0,snapshots=0;
  await p.route('**/api/snapshot/catalog.json',r=>{snapshots++;return r.fulfill({json:catalog})});
  await p.route('**/api/snapshot/board.json',r=>r.fulfill({json:board}));
  await p.route('**/api/catalog?*',r=>{requests++;return r.fulfill({status:503})});
  await p.goto('http://127.0.0.1:4178/');
  await p.locator('.hero-btn-primary').tap();await p.waitForFunction(()=>document.querySelectorAll('.catalog-motion .card').length===36);await p.waitForFunction(()=>window.scrollY===0);await p.waitForTimeout(350);
  const menu=p.locator('.utility-menu');
  const open=async()=>{if(!await menu.evaluate(e=>e.open))await menu.locator('summary').tap();await p.waitForFunction(()=>document.querySelector('.utility-menu').open)};
  for(const theme of ['performance','obsidian','liquidglass','industrial']){
   await open();
   // Safari touch taps may blur the summary with no relatedTarget before the button click.
   await menu.locator('summary').evaluate(e=>{e.focus({preventScroll:true});e.dispatchEvent(new FocusEvent('focusout',{bubbles:true,relatedTarget:null}));});
   assert.equal(await menu.evaluate(e=>e.open),true,'null blur must not dismiss');
   await menu.locator('.utility-popover > button').last().tap();
   await p.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
   if(engine==='chromium')assert.equal(await p.locator('.catalog-motion .card').first().evaluate(el=>getComputedStyle(el).animationName),'none');
  }
  await open();await p.evaluate(()=>window.scrollBy(0,250));await p.waitForFunction(()=>!document.querySelector('.utility-menu').open);
  await p.locator('.catalog-motion .card').first().locator('img').waitFor();
  await p.waitForFunction(()=>document.querySelector('.catalog-motion .card img')?.classList.contains('is-loaded'));
  assert.equal(await p.locator('.catalog-motion .media').first().evaluate(el=>getComputedStyle(el).animationName),'none');
  if(engine==='chromium'){
   assert.equal(await p.locator('html').getAttribute('data-render-profile'),'lite');
   assert.equal(await p.locator('.catalog-motion .card').first().evaluate(el=>getComputedStyle(el).animationName),'none');
  }
  await p.getByRole('button',{name:'Next page',exact:true}).first().tap();
  await p.waitForFunction(()=>document.querySelector('.catalog-motion .card .sku')?.textContent==='SKU-36');
  const top=await p.evaluate(()=>{const grid=document.querySelector('.catalog-motion');return {y:scrollY,gridTop:grid.getBoundingClientRect().top,header:document.querySelector('.topbar').getBoundingClientRect().height}});
  assert.ok(top.gridTop>=top.header-5&&top.gridTop<top.header+300,JSON.stringify(top));
  assert.equal(await p.locator('.catalog-motion .card').count(),36);
  assert.equal(requests,0);assert.equal(snapshots,1);
  assert.deepEqual(errors,[]);
  await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.theme==='industrial');
  console.log('PASS:',engine,'touch theme cycle, null blur, scroll dismissal, static media, local pagination and page position');
 }finally{await browser.close()}
}
