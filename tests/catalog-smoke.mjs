import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
await mkdir('test-results',{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},locale:'th-TH'});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:5178/');
 await page.locator('.card').first().waitFor();
 assert.equal(await page.locator('.card').count(),9);
 assert.equal(await page.locator('html').getAttribute('lang'),'th');
 assert.equal(await page.locator('html').getAttribute('data-theme'),'industrial');
 const asset=await page.request.get('http://127.0.0.1:5178/demo/rc-packshots.webp');assert.equal(asset.status(),200);
 await page.screenshot({path:'test-results/desktop-industrial.png',fullPage:true});
 await page.locator('.utility-menu summary').click(); await page.getByRole('button',{name:'เปลี่ยนธีม'}).click(); await page.keyboard.press('Escape');
 assert.equal(await page.locator('html').getAttribute('data-theme'),'performance');
 await page.screenshot({path:'test-results/desktop-performance.png',fullPage:true});
 await page.reload();assert.equal(await page.locator('html').getAttribute('data-theme'),'performance');
 await page.locator('.utility-menu summary').click(); await page.getByRole('button',{name:'ภาษา'}).click(); await page.keyboard.press('Escape');
 assert.equal(await page.locator('html').getAttribute('lang'),'en');
 await page.getByRole('textbox',{name:'Search products, models or SKU…'}).fill('980KV');
 assert.equal(await page.locator('.card').count(),1);
 await page.locator('.card').click();
 assert.equal(await page.locator('dialog.detail-dialog').isVisible(),true);
 await page.getByRole('button',{name:'Close',exact:true}).click();
 assert.equal(await page.locator('dialog.detail-dialog').isVisible(),false);
 await page.getByRole('textbox',{name:'Search products, models or SKU…'}).fill('');
 await page.locator('.category').filter({hasText:'Batteries'}).click();
 assert.equal(await page.locator('.card').count(),1);
 await page.locator('.category').filter({hasText:'All RC products'}).click();
 await page.locator('.sort select').selectOption('price-asc');
 assert.match(await page.locator('.card').first().textContent(),/Propeller/);
 await page.getByRole('checkbox',{name:'In stock only'}).check();
 assert.equal(await page.locator('.card').count(),7);
 assert.equal(errors.length,0,errors.join('\n'));
 const mobile=await browser.newPage({viewport:{width:390,height:844},locale:'th-TH',isMobile:true,deviceScaleFactor:3,hasTouch:true});
 await mobile.goto('http://127.0.0.1:5178/');
 await mobile.locator('.card').first().waitFor();
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await mobile.screenshot({path:'test-results/mobile-industrial.png',fullPage:true});
 await mobile.getByRole('button',{name:'หมวดหมู่',exact:true}).click();
 assert.equal(await mobile.locator('.sidebar').evaluate(e=>e.classList.contains('is-open')),true);
 await mobile.locator('.category').filter({hasText:'มอเตอร์'}).click();
 assert.equal(await mobile.locator('.card').count(),1);
 // Accordion expands showing brands for this category; choosing "ทั้งหมดในหมวดนี้" or a brand closes the drawer
 const subAll=mobile.locator('.category-sub button',{hasText:'ทั้งหมดในหมวดนี้'});
 if(await subAll.count()){
  await subAll.waitFor({state:'visible'});
  await subAll.click();
 }
 assert.equal(await mobile.locator('.sidebar').evaluate(e=>e.classList.contains('is-open')),false);
 await mobile.locator('.card').click();
 assert.equal(await mobile.locator('dialog.detail-dialog').isVisible(),true);
 await mobile.locator('dialog.detail-dialog .detail-close').click();
 // Verify customer My Orders tracking copy card on mobile
 await mobile.route('**/api/orders/status',async route=>{
  await route.fulfill({json:{order:{status:'shipped',total:95000,tracking:'EL905650210TH',items:[{id:'m1',name:'มอเตอร์บัสเลส 2212',nameEn:'2212 Motor',quantity:2,price:45000}],charges:[{label:'ค่าจัดส่ง',amount:5000}]}}});
 });
 await mobile.goto('http://127.0.0.1:5178/#track='+'a'.repeat(32)+'.'+'b'.repeat(64));
 await mobile.locator('.order-tracking-card').waitFor({state:'visible'});
 assert.equal(await mobile.locator('.order-tracking-code').textContent(),'EL905650210TH');
 await mobile.locator('.order-copy-btn').click();
 await mobile.locator('.order-copy-btn.is-copied').waitFor({state:'visible'});
 assert.match(await mobile.locator('.order-copy-btn').innerText(),/คัดลอกแล้ว/);
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await mobile.screenshot({path:'test-results/mobile-my-orders-tracking.png'});
 console.log('PASS: desktop and mobile rendering, images, theme persistence, languages, search, category, sort, availability, detail dialog, drawer, width fit, My Orders tracking copy.');
 console.log('Note: headless browser is not a 120 Hz display; no real-device 120 FPS claim.');
}finally{await browser.close()}
