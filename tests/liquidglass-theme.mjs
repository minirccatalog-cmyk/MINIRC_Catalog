import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium,devices} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const snapshot=JSON.parse(await readFile(new URL('../public/catalog-snapshot.json',import.meta.url),'utf8'));
const loc=(th,en=th)=>({th,en});
const board={site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('แคตตาล็อกอุปกรณ์เครื่องบิน RC','RC aircraft catalogue')},posts:[{id:'sample',kind:'announcement',title:loc('ข่าวสารร้าน MINI RC','MINI RC news'),body:loc('ติดตามข่าวสารและสินค้าใหม่','Follow store updates'),status:'published',pinned:true}]};
try{
 for(const width of [320,390,768,1440]){
  const mobile=width<=720,p=await browser.newPage({...mobile?devices['Pixel 7']:{},viewport:{width,height:900},locale:'th-TH'});
  const errs=[];let catalogCalls=0,snapshots=0;
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{localStorage.setItem('minirc-theme','liquidglass');localStorage.setItem('minirc-lang','th')});
  await p.route('**/api/snapshot/catalog.json',r=>{snapshots++;return r.fulfill({json:snapshot})});
  await p.route('**/api/catalog?*',r=>{catalogCalls++;return r.fulfill({status:503})});
  await p.route('**/api/snapshot/board.json',r=>r.fulfill({json:board}));
  await p.goto('http://127.0.0.1:4178/');
  await p.waitForFunction(()=>document.documentElement.dataset.theme==='liquidglass');
  assert.equal(await p.locator('html').evaluate(e=>getComputedStyle(e).colorScheme),'light');
  assert.equal(await p.locator('meta[name=theme-color]').getAttribute('content'),'#f5f7fa');
  const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);
  await p.locator('.hero-btn-primary').waitFor();await p.waitForTimeout(300);await fit();
  if(width===390||width===1440)await p.screenshot({path:'test-results/liquid-home-'+width+'.png'});
  await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.theme==='liquidglass');
  await p.locator('.hero-btn-primary').click();await p.locator('.card').first().waitFor();
  await p.waitForFunction(()=>window.scrollY===0);await p.waitForTimeout(300);await fit();
  const columns=()=>p.locator('.grid').first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  if(mobile){
   assert.equal(await p.locator('.wheel-pagination').count(),1);
   const menu=p.locator('.utility-menu');
   await menu.locator('summary').click();await p.waitForTimeout(200);
   for(const n of [2,3,4,3]){await menu.locator('.utility-cols-options button').getByText(String(n),{exact:true}).click();assert.equal(await columns(),n);await fit()}
   await p.keyboard.press('Escape');
   await p.locator('.mobile-filter').click();await p.waitForTimeout(300);await fit();await p.locator('.apply').click();
   await p.locator('.mobile-menu').click();await p.waitForTimeout(300);await fit();await p.keyboard.press('Escape');
   const track=p.locator('.wheel-track');await track.scrollIntoViewIfNeeded();await track.focus();
   const sku=await p.locator('.card .sku').first().textContent();
   await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('.wheel-number[data-near]')?.textContent==='2');await p.waitForTimeout(400);
   assert.equal(await p.locator('.card .sku').first().textContent(),sku);
   if(width===390)await p.screenshot({path:'test-results/liquid-wheel-'+width+'.png'});
   await p.locator('.wheel-number[data-near]').tap();
   await p.waitForFunction(()=>document.querySelector('.wheel-number[aria-current=page]')?.textContent==='2');
  }else{assert.equal(await columns(),width>=901?5:2);assert.equal(await p.locator('.wheel-pagination').count(),0)}
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(300);
  if(width===390||width===1440)await p.screenshot({path:'test-results/liquid-catalog-'+width+'.png'});
  const contact=p.locator('.contact-menu');await contact.locator('summary').click();assert.ok(await contact.evaluate(e=>e.open));
  await p.evaluate(()=>window.scrollBy(0,200));await p.waitForFunction(()=>!document.querySelector('.contact-menu').open);
  await p.locator('.card').first().click();await p.locator('dialog[open]').waitFor();await p.waitForTimeout(200);await fit();
  if(width===390)await p.screenshot({path:'test-results/liquid-detail-'+width+'.png'});
  await p.locator('.detail-close').click();assert.equal(catalogCalls,0);assert.deepEqual(errs,[]);
  console.log('PASS Liquid Glass',width,'light theme, persistence, responsive layout, product detail, mobile wheel and dismissal');
  await p.close();
 }
}finally{await browser.close()}
