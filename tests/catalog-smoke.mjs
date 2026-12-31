import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
await mkdir('test-results',{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},locale:'th-TH'});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:5178/');
 // Home view shows Hero header + Update Board posts
 await page.locator('.board-card').first().waitFor();
 assert.equal(await page.locator('.board-card').count(),3);
 assert.equal(await page.locator('.hero-banner').count(),1);
 assert.equal(await page.locator('.topbar .contact-menu').count(),0);
 assert.equal(await page.locator('.cart-trigger').count(),0);
 assert.equal(await page.locator('html').getAttribute('lang'),'th');
 assert.equal(await page.locator('html').getAttribute('data-theme'),'industrial');
 const heroAsset=await page.request.get('http://127.0.0.1:5178/hero-banner.jpg');assert.equal(heroAsset.status(),200);
 const asset=await page.request.get('http://127.0.0.1:5178/demo/rc-packshots.webp');assert.equal(asset.status(),200);
 await page.screenshot({path:'test-results/desktop-home-board.png',fullPage:true});

 // Switch to Catalog view via Hero CTA
 await page.locator('.hero-btn-primary').click();
 await page.locator('.card').first().waitFor();
 assert.equal(await page.locator('.topbar .contact-menu').count(),1);
 assert.equal(await page.locator('.card').count(),9);
 await page.screenshot({path:'test-results/desktop-industrial.png',fullPage:true});

 await page.locator('.utility-menu summary').click(); await page.getByRole('button',{name:'เปลี่ยนธีม'}).click(); await page.keyboard.press('Escape');
 assert.equal(await page.locator('html').getAttribute('data-theme'),'performance');
 await page.screenshot({path:'test-results/desktop-performance.png',fullPage:true});
 await page.reload();assert.equal(await page.locator('html').getAttribute('data-theme'),'performance');
 await page.locator('.utility-menu summary').click(); await page.getByRole('button',{name:'ภาษา'}).click(); await page.keyboard.press('Escape');
 assert.equal(await page.locator('html').getAttribute('lang'),'en');

 // Search automatically switches to catalog
 await page.getByRole('textbox',{name:'Search products, models or SKU…'}).fill('980KV');
 await page.locator('.card').first().waitFor();
 assert.equal(await page.locator('.card').count(),1);
 await page.locator('.card').click();
 assert.equal(await page.locator('dialog.detail-dialog').isVisible(),true);

 // Open Capture Product Summary Card (1080x1080 PNG)
 await page.locator('.capture-btn').click();
 await page.locator('dialog.share-card-dialog').waitFor({state:'visible'});
 await page.waitForFunction(()=>!document.querySelector('.share-card-btn-save')?.disabled);
 await page.screenshot({path:'test-results/desktop-capture-card.png'});
 await page.locator('dialog.share-card-dialog .icon-button').click();
 await page.locator('dialog.share-card-dialog').waitFor({state:'hidden'});

 await page.getByRole('button',{name:'Close',exact:true}).click();
 assert.equal(await page.locator('dialog.detail-dialog').isVisible(),false);
 await page.getByRole('textbox',{name:'Search products, models or SKU…'}).fill('');
 await page.locator('.category').filter({hasText:'Batteries'}).click();
 assert.equal(await page.locator('.card').count(),1);
 await page.locator('.category').filter({hasText:'All RC products'}).click();
 await page.locator('.sort [role=combobox]').click();await page.locator('.sort [role=option]').filter({hasText:'Price: low to high'}).click();
 assert.match(await page.locator('.card').first().textContent(),/Propeller/);
 await page.getByRole('checkbox',{name:'In stock only'}).check();
 assert.equal(await page.locator('.card').count(),7);
 assert.equal(errors.length,0,errors.join('\n'));

 // Mobile layout verification (Home Board + Catalog + Capture Card)
 const mobile=await browser.newPage({viewport:{width:390,height:844},locale:'th-TH',isMobile:true,deviceScaleFactor:3,hasTouch:true});
 await mobile.goto('http://127.0.0.1:5178/');
 await mobile.locator('.board-card').first().waitFor();
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await mobile.screenshot({path:'test-results/mobile-home-board.png',fullPage:true});
 await mobile.locator('.hero-btn-primary').click();
 await mobile.locator('.card').first().waitFor();
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await mobile.screenshot({path:'test-results/mobile-industrial.png',fullPage:true});
 await mobile.getByRole('button',{name:'หมวดหมู่',exact:true}).click();
 assert.equal(await mobile.locator('.sidebar').evaluate(e=>e.classList.contains('is-open')),true);
 await mobile.locator('.category').filter({hasText:'มอเตอร์'}).click();
 assert.equal(await mobile.locator('.card').count(),1);
 const subAll=mobile.locator('.category-sub button',{hasText:'ทั้งหมดในหมวดนี้'});
 if(await subAll.count()){
  await subAll.waitFor({state:'visible'});
  await subAll.click();
 }
 assert.equal(await mobile.locator('.sidebar').evaluate(e=>e.classList.contains('is-open')),false);
 await mobile.locator('.card').click();
 assert.equal(await mobile.locator('dialog.detail-dialog').isVisible(),true);
 await mobile.locator('.capture-btn').click();
 await mobile.locator('dialog.share-card-dialog').waitFor({state:'visible'});
 await mobile.waitForFunction(()=>!document.querySelector('.share-card-btn-save')?.disabled);
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await mobile.screenshot({path:'test-results/mobile-capture-card.png'});
 await mobile.locator('dialog.share-card-dialog .icon-button').click();
 await mobile.locator('dialog.detail-dialog .detail-close').click();
 console.log('PASS: Home Update Board, Hero Header, Capture Card (1080x1080 PNG), catalog filters, themes, languages, and mobile layouts.');
}finally{await browser.close()}
