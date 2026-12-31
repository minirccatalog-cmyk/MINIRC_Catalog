import assert from 'node:assert/strict';
import {chromium,webkit,devices} from '@playwright/test';
const loc=x=>({th:x,en:x});
const products=Array.from({length:40},(_,i)=>({id:'p'+i,sku:'SKU-'+i,name:loc('Motor '+i),description:loc('Motor'),category:'motor',brand:'RC',price:i+1,currency:'THB',availability:'in_stock',specs:[],images:[]}));
const snapshot={schemaVersion:1,revision:1,total:products.length,categories:[{id:'motor',name:loc('Motor')}],brands:['RC'],categoryBrands:{motor:['RC']},products};
const board={site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('Test')},posts:[]};
for(const engine of ['chromium','webkit']){
 const browser=await (engine==='chromium'?chromium:webkit).launch(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}:{headless:true});
 try{
  const p=await browser.newPage({...devices[engine==='webkit'?'iPhone 13':'Pixel 7'],viewport:{width:390,height:844},locale:'en-US',reducedMotion:'no-preference'});
  await p.route('**/api/snapshot/catalog.json',r=>r.fulfill({json:snapshot}));
  await p.route('**/api/snapshot/board.json',r=>r.fulfill({json:board}));
  await p.goto('http://127.0.0.1:4178/');await p.locator('.hero-btn-primary').click();await p.locator('.card').first().waitFor();await p.waitForFunction(()=>scrollY===0);await p.waitForTimeout(350);
  const sidebar=p.locator('.sidebar'),filter=p.locator('.mobile-filter'),category=p.locator('.mobile-menu');
  async function capture(action){
   await p.evaluate(()=>{
    window.__drawerFrames=[];window.__recordDrawer=true;
    const tick=()=>{if(!window.__recordDrawer)return;const el=document.querySelector('.sidebar');if(el){const style=getComputedStyle(el),matrix=new DOMMatrixReadOnly(style.transform==='none'?undefined:style.transform),r=el.getBoundingClientRect();window.__drawerFrames.push({mode:el.classList.contains('drawer-filters')?'filters':'categories',open:el.classList.contains('is-open'),x:matrix.m41,y:matrix.m42,left:r.left,top:r.top,height:r.height,visibility:style.visibility})}requestAnimationFrame(tick)};requestAnimationFrame(tick);
   });
   await action();await p.waitForTimeout(340);
   return p.evaluate(()=>{window.__recordDrawer=false;return window.__drawerFrames});
  }
  function check(frames,mode,opening){
   const selected=frames.filter(f=>f.mode===mode&&f.open===opening&&f.visibility==='visible');
   assert.ok(selected.length>1,JSON.stringify(frames));
   const cross=mode==='filters'?'x':'y',axis=mode==='filters'?'y':'x';
   assert.ok(selected.every(f=>Math.abs(f[cross])<1),mode+' wrong axis '+JSON.stringify(selected));
   const moving=selected.filter(f=>Math.abs(f[axis])>2);
   assert.ok(moving.length>0,mode+' no observable movement '+JSON.stringify(selected));
   assert.ok(moving.every(f=>mode==='filters'?f.y>0:f.x<0),'wrong motion direction');
   if(opening){assert.ok(Math.abs(selected.at(-1)[axis])<1,'must end at open position')}
   else{assert.ok(Math.abs(moving.at(-1)[axis])>Math.abs(moving[0][axis]),'must move outward')}
   return {first:Math.round(moving[0][axis]),last:Math.round(moving.at(-1)[axis]),frames:moving.length};
  }
  for(const theme of ['industrial','performance','obsidian','liquidglass']){
   if(theme!=='industrial'){const menu=p.locator('.utility-menu');await menu.locator('summary').click();await menu.locator('.utility-popover>button').last().click();await p.keyboard.press('Escape');await p.waitForFunction(t=>document.documentElement.dataset.theme===t,theme)}
   // Start from the category drawer to exercise the axis switch.
   check(await capture(()=>category.click()),'categories',true);
   check(await capture(()=>p.keyboard.press('Escape')),'categories',false);
   const entry=check(await capture(()=>filter.click()),'filters',true);
   const exit=check(await capture(()=>p.locator('.apply').click()),'filters',false);
   assert.match(await sidebar.getAttribute('class'),/drawer-filters/);
   assert.equal(await filter.getAttribute('aria-expanded'),'false');
   check(await capture(()=>filter.click()),'filters',true);
   check(await capture(()=>p.evaluate(()=>history.back())),'filters',false);
   console.log('PASS',engine,theme,'vertical entry',entry,'vertical exit',exit,'back and category horizontal');
  }
 }finally{await browser.close()}
}
