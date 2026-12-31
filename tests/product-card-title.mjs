import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc=(th,en=th)=>({th,en});
const long='รีโมทควบคุมเครื่องบินบังคับวิทยุรุ่นพิเศษพร้อมชุดอุปกรณ์เสริมครบทุกชิ้น รองรับการใช้งานหลายรูปแบบและการตั้งค่าขั้นสูง';
const short='ใบพัด';
const products=Array.from({length:50},(_,i)=>({id:'p'+i,sku:'SKU-'+String(i).padStart(3,'0'),name:loc(i%2?short:long,i%2?'Propeller':'RC aircraft long product title for testing two line truncation and full product detail'),description:loc('รายละเอียดสินค้า'),category:'motor',brand:'RC',price:i%2?100:null,currency:'THB',availability:'in_stock',specs:[],images:[]}));
const snapshot={schemaVersion:1,revision:123,total:products.length,products,categories:[{id:'motor',name:loc('มอเตอร์','Motor')}],brands:['RC'],categoryBrands:{motor:['RC']}};
try{
 for(const theme of ['industrial','performance','obsidian','liquidglass']){
  for(const width of [320,390,1024,1440]){
   const mobile=width<720,p=await browser.newPage({viewport:{width,height:900},locale:'th-TH',hasTouch:mobile});
   await p.addInitScript(({theme})=>{localStorage.setItem('minirc-theme',theme);localStorage.setItem('minirc-lang','th');localStorage.setItem('minirc-mobile-cols','2')},{theme});
   await p.route('**/api/snapshot/catalog.json',r=>r.fulfill({json:snapshot}));
   await p.route('**/api/snapshot/board.json',r=>r.fulfill({json:{site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('ทดสอบ')},posts:[]}}));
   const verify=async(selector)=>{
    const cards=p.locator(selector);await cards.first().waitFor();
    const entries=await cards.evaluateAll(nodes=>nodes.map(card=>{const h=card.querySelector('h2'),c=getComputedStyle(h),r=h.getBoundingClientRect();return {name:h.textContent,title:h.title,height:r.height,line:parseFloat(c.lineHeight),clamp:c.webkitLineClamp,overflow:c.overflow,scrollHeight:h.scrollHeight,clientHeight:h.clientHeight,priceTop:card.querySelector('.card-bottom').getBoundingClientRect().top}}));
    for(const e of entries){assert.equal(e.clamp,'2');assert.equal(e.overflow,'hidden');assert.ok(Math.abs(e.height-e.line*2)<1.1,JSON.stringify(e));assert.equal(e.title,e.name);}
    assert.ok(entries.some(e=>e.name===long&&e.scrollHeight>e.clientHeight),'long name visually clipped');
    assert.ok(entries.some(e=>e.name===short),'short fixture');
    assert.ok(Math.abs(entries[0].priceTop-entries[1].priceTop)<1.5,'price row alignment');
   };
   await p.goto('http://127.0.0.1:4178/');await p.locator('.hero-btn-primary').waitFor();
   await p.locator('.board-featured .card').first().waitFor();await p.waitForTimeout(300);
   await verify('.board-featured .card');
   await p.locator('.hero-btn-primary').click();await p.locator('.catalog-motion .card').first().waitFor();await p.waitForTimeout(350);
   await verify('.catalog-motion .card');
   if(mobile){
    for(const cols of [3,4]){
     const menu=p.locator('.utility-menu');if(!await menu.evaluate(e=>e.open))await menu.locator('summary').click();
     await menu.locator('.utility-cols-options button').getByText(String(cols),{exact:true}).click();
     await p.waitForTimeout(220);await verify('.catalog-motion .card');
    }
    await p.keyboard.press('Escape');
   }
   await p.locator('.catalog-motion .card').filter({hasText:long}).first().click();
   await p.locator('dialog[open]').waitFor();assert.equal(await p.locator('.detail-info h2').textContent(),long);
   assert.notEqual(await p.locator('.detail-info h2').evaluate(e=>getComputedStyle(e).webkitLineClamp),'2');
   console.log('PASS',theme,width,'2-line titles, equal price rows, featured cards, full detail');
   await p.close();
  }
 }
}finally{await browser.close()}
