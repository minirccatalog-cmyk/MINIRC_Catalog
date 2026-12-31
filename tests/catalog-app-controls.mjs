import assert from 'node:assert/strict';
import {chromium,webkit,devices} from '@playwright/test';
const loc=x=>({th:x,en:x});
const products=Array.from({length:72},(_,i)=>({id:'p'+String(i).padStart(2,'0'),sku:'SKU-'+i,name:loc('Motor '+i),description:loc('Motor'),category:'motor',brand:i%2?'RC':'AIR',price:72-i,currency:'THB',availability:'in_stock',specs:[{label:loc('KV'),value:loc(i%2?'980':'1250')}],images:[]}));
const snapshot={schemaVersion:1,revision:1,total:products.length,categories:[{id:'motor',name:loc('Motor')}],brands:['AIR','RC'],categoryBrands:{motor:['AIR','RC']},products};
const board={site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('Test')},posts:[]};
for(const engine of ['chromium','webkit']){
 const browser=await (engine==='chromium'?chromium:webkit).launch(engine==='chromium'?{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}:{headless:true});
 try{
  for(const width of (engine==='chromium'?[320,390,1440]:[390])){
   const mobile=width<721;
   const p=await browser.newPage({...mobile?devices[engine==='webkit'?'iPhone 13':'Pixel 7']:{},viewport:{width,height:844},locale:'en-US'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));let api=0;
   await p.route('**/api/snapshot/catalog.json',r=>r.fulfill({json:snapshot}));
   await p.route('**/api/snapshot/board.json',r=>r.fulfill({json:board}));
   await p.route('**/api/catalog?*',r=>{api++;return r.fulfill({status:503})});
   await p.goto('http://127.0.0.1:4178/');await p.locator('.hero-btn-primary').click();await p.locator('.catalog-motion .card').first().waitFor();await p.waitForFunction(()=>window.scrollY===0);await p.waitForTimeout(350);
   assert.equal(await p.locator('select').count(),0);
   const sort=p.locator('.sort [role=combobox]'),menu=p.locator('.utility-menu');
   for(const theme of ['industrial','performance','obsidian','liquidglass']){
    if(theme!=='industrial'){await menu.locator('summary').click();await menu.locator('.utility-popover > button').last().click();await p.keyboard.press('Escape');await p.waitForFunction(t=>document.documentElement.dataset.theme===t,theme)}
    await sort.click();await p.locator('.sort [role=listbox]').waitFor();
    const box=await p.locator('.sort [role=listbox]').boundingBox();assert.ok(box.x>=-1&&box.x+box.width<=width+1);
    await p.locator('.sort [role=option]').filter({hasText:'Price: low to high'}).click();
    await p.waitForFunction(()=>document.querySelector('.catalog-motion .card .sku')?.textContent==='SKU-71');
    await sort.click();await p.locator('.sort [role=option]').filter({hasText:'Price: high to low'}).click();
    await p.waitForFunction(()=>document.querySelector('.catalog-motion .card .sku')?.textContent==='SKU-0');
    if(mobile){
     await p.locator('.mobile-filter').click();await p.locator('.sidebar.is-open').waitFor();await p.waitForTimeout(280);
     const sheet=await p.locator('.sidebar').boundingBox();assert.ok(sheet.y>0&&Math.abs(sheet.y+sheet.height-844)<3&&Math.abs(sheet.width-width)<2,JSON.stringify(sheet));
     assert.equal(await p.locator('.filter-sheet-actions .apply').isVisible(),true);
    }
    const brand=p.locator('.sidebar [role=combobox]').first();
    await brand.click();await p.locator('.sidebar [role=option]').filter({hasText:/^RC$/}).click();await p.waitForFunction(()=>document.querySelector('.catalog-motion .card .sku')?.textContent==='SKU-1');
    await brand.click();await p.keyboard.press('Escape');assert.equal(await brand.getAttribute('aria-expanded'),'false');
    if(mobile)assert.equal(await p.locator('.sidebar.is-open').count(),1,'escape closes only dropdown');
    await brand.click();await p.locator('.sidebar [role=option]').filter({hasText:/^All$/}).click();
    await p.waitForFunction(()=>document.querySelector('.catalog-motion .card .sku')?.textContent==='SKU-0');
    if(mobile){await p.locator('.apply').click();await p.waitForFunction(()=>!document.querySelector('.sidebar').classList.contains('is-open'));assert.equal(await p.evaluate(()=>document.body.style.overflow),'')}
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await sort.focus();await sort.press('Home');await sort.press('End');await sort.press('Enter');await p.waitForFunction(()=>document.querySelector('.sort [role=combobox]').getAttribute('aria-expanded')==='false');
   if(mobile){await p.locator('.mobile-filter').click();await p.waitForTimeout(300);const grip=p.locator('.filter-sheet-grip'),b=await grip.boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();await p.mouse.move(b.x+b.width/2,b.y+b.height/2+90,{steps:5});await p.mouse.up();await p.waitForFunction(()=>!document.querySelector('.sidebar').classList.contains('is-open'))}
   if(mobile)await p.locator('.mobile-menu').click();
   await p.locator('.category').filter({hasText:'Motor'}).click();
   const allCategory=p.locator('.category-sub button').filter({hasText:'All in category'});
   if(await allCategory.isVisible())await allCategory.click();
   if(mobile){await p.waitForFunction(()=>!document.querySelector('.sidebar').classList.contains('is-open'));await p.locator('.mobile-filter').click()}
   const facet=p.locator('.sidebar [role=combobox][aria-label="KV"]');await facet.click();await p.locator('.sidebar [role=option]').filter({hasText:/^980$/}).click();
   await p.waitForFunction(()=>[...document.querySelectorAll('.catalog-motion .card .sku')].every(x=>Number(x.textContent.split('-')[1])%2===1)&&document.querySelectorAll('.catalog-motion .card').length>0);
   if(mobile)await p.locator('.apply').click();
   assert.equal(api,0);assert.deepEqual(errors,[]);console.log('PASS',engine,width,'four themes; custom sort and brand, keyboard, bottom sheet and scroll bounds, no catalog API');await p.close();
  }
 }finally{await browser.close()}
}
