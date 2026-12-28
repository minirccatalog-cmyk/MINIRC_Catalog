import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const url='http://127.0.0.1:5178/admin/';
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.getByText('โหมดสาธิต',{exact:true}).waitFor();

 // Verify simplified 5-item navigation with Update Board manager
 assert.equal(await page.locator('.nav-item[data-view]').count(),5);
 assert.equal(await page.locator('#openBoardDesk').count(),1);
 assert.equal(await page.locator('#openOrderDesk').count(),0);

 // Create product with inline brand creation, specs, and image queued before initial save
 await page.click('#newBtn');
 assert.equal(await page.locator('[name=Status]').inputValue(),'published');
 await page.locator('[name=SKU]').fill('DEMO-TEST');
 await page.locator('[name=Name_TH]').fill('ทดสอบมอเตอร์');
 await page.locator('[name=Name_EN]').fill('Test motor');
 await page.locator('[name=Price]').fill('499');
 await page.locator('[name=Category_ID]').selectOption('motor');
 await page.locator('#brandSearch').fill('Hobbywing');
 await page.getByRole('button',{name:'+ เพิ่มแบรนด์ "Hobbywing"'}).click();
 await page.waitForFunction(()=>document.querySelector('[name=Brand_ID]').value!=='');
 await page.locator('[name=Status]').selectOption('published');
 await page.click('#addSpec');
 await page.locator('[data-key=Label_TH]').fill('ค่า KV');
 await page.locator('[data-key=Label_EN]').fill('KV');
 await page.locator('[data-key=Value_TH]').fill('980');
 await page.locator('[data-key=Value_EN]').fill('980');
 await page.locator('#imageSection').waitFor({state:'visible'});

 const bytes=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1800;c.height=1200;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,1800,1200);g.addColorStop(0,'#f9dd13');g.addColorStop(1,'#1122dd');x.fillStyle=g;x.fillRect(0,0,1800,1200);return c.toDataURL('image/png').split(',')[1]});
 await page.locator('#files').setInputFiles({name:'test-original.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')});
 await page.locator('#queue .image-card').waitFor();
 await page.waitForFunction(()=>!document.getElementById('newBtn').disabled);
 assert.equal(await page.locator('#uploadBtn').isDisabled(),true);
 await page.locator('#submitProductBtn').click();
 await page.locator('#adminToast').waitFor({state:'visible'});
 await page.locator('#editorPanel').waitFor({state:'hidden'});
 await page.locator('.product-row.saved').waitFor({state:'visible'});
 assert.equal(await page.locator('.product-row.saved .thumb img').count(),1);

 // Toggle publish switch directly in list
 const pubSwitch=page.locator('.product-row.saved .pub-switch');
 assert.equal(await pubSwitch.getAttribute('aria-checked'),'true');
 await pubSwitch.click();
 await page.waitForFunction(()=>document.querySelector('.product-row.saved .pub-switch')?.getAttribute('aria-checked')==='false');
 await pubSwitch.click();
 await page.waitForFunction(()=>document.querySelector('.product-row.saved .pub-switch')?.getAttribute('aria-checked')==='true');

 // Verify Update Board & Banner manager
 await page.click('#openBoardDesk');
 await page.locator('#viewBoard').waitFor({state:'visible'});
 await page.locator('#boardHeroImg').waitFor({state:'visible'});
 assert.equal(await page.locator('.board-post-item').count(),1);
 await page.locator('#boardSiteForm [name=heroTitleTh]').fill('MINI RC STORE');
 await page.click('#boardSiteSaveBtn');
 await page.waitForFunction(()=>document.getElementById('boardHeroTitlePreview')?.textContent==='MINI RC STORE');
 await page.click('#boardNewPostBtn');
 await page.locator('#boardEditorWrap').waitFor({state:'visible'});
 await page.locator('#boardPostForm [name=kind]').selectOption('promo');
 await page.locator('#boardPostForm [name=titleTh]').fill('โปรโมชั่นเปิดร้าน');
 await page.locator('#boardPostForm [name=bodyTh]').fill('ลดพิเศษสำหรับสินค้า RC');
 await page.click('#boardPostSaveBtn');
 await page.waitForFunction(()=>document.querySelectorAll('.board-post-item').length===2);
 await page.screenshot({path:'test-results/admin-board-desktop.png',fullPage:true});
 assert.equal(errors.length,0,errors.join('\n'));

 // Mobile layout verification
 const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 await phone.goto(url);await phone.getByText('โหมดสาธิต',{exact:true}).waitFor();
 await phone.click('#menuToggle');
 await phone.click('#openBoardDesk');
 await phone.locator('#viewBoard').waitFor({state:'visible'});
 await phone.waitForTimeout(300);
 assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await phone.screenshot({path:'test-results/admin-board-mobile.png',fullPage:true});
 console.log('PASS: admin catalog UI + Update Board & Banner manager (desktop and mobile).');
}finally{await browser.close()}
