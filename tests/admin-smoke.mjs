import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const url='http://127.0.0.1:5178/admin/';
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.getByText('โหมดสาธิต',{exact:true}).waitFor();
 await page.click('#newBtn');await page.locator('[name=SKU]').fill('DEMO-TEST');await page.locator('[name=Name_TH]').fill('ทดสอบมอเตอร์');await page.locator('[name=Name_EN]').fill('Test motor');await page.locator('[name=Price]').fill('499');await page.locator('[name=Category_ID]').selectOption('motor');await page.locator('[name=Status]').selectOption('published');await page.click('#addSpec');await page.locator('[data-key=Label_TH]').fill('ค่า KV');await page.locator('[data-key=Label_EN]').fill('KV');await page.locator('[data-key=Value_TH]').fill('980');await page.locator('[data-key=Value_EN]').fill('980');
 await page.locator('#imageSection').waitFor({state:'visible'});
 const bytes=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1800;c.height=1200;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,1800,1200);g.addColorStop(0,'#f9dd13');g.addColorStop(1,'#1122dd');x.fillStyle=g;x.fillRect(0,0,1800,1200);return c.toDataURL('image/png').split(',')[1]});
 await page.locator('#files').setInputFiles({name:'test-original.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')});await page.locator('#queue .image-card').waitFor();await page.waitForFunction(()=>!document.getElementById('newBtn').disabled);assert.equal(await page.locator('#uploadBtn').isDisabled(),true);
 assert.match(await page.locator('#queue').innerText(),/1600 × 1067 · WebP/);
 const preview=await page.locator('#queue').innerText();await page.screenshot({path:'test-results/admin-desktop.png',fullPage:true});
 await page.locator('button[type=submit]').click();await page.locator('#images .image-card').waitFor();await page.getByText('DEMO-TEST',{exact:true}).first().waitFor();assert.equal(await page.locator('#images .image-card').count(),1);await page.waitForFunction(()=>document.getElementById('progressText').textContent.includes('อัปโหลดสำเร็จ'));
 assert.equal(errors.length,0,errors.join('\n'));
 const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});await phone.goto(url);await phone.getByText('โหมดสาธิต',{exact:true}).waitFor();await phone.click('#newBtn');assert.equal(await phone.locator('#editorPanel').isVisible(),true);assert.equal(await phone.locator('#listPanel').isVisible(),false);assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await phone.screenshot({path:'test-results/admin-mobile.png',fullPage:true});await phone.click('#backBtn');assert.equal(await phone.locator('#listPanel').isVisible(),true);
 console.log('PASS: admin demo create/edit/specs, choose images BEFORE initial save, adaptive WebP compression, auto upload on save, responsive mobile navigation.');
 console.log('Compression sample: '+preview.replaceAll('\n',' | '));
}finally{await browser.close()}
