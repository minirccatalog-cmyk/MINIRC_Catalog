import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const url='http://127.0.0.1:5178/admin/';
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.getByText('โหมดสาธิต',{exact:true}).waitFor();

 // Verify catalog navigation and the order desk entry point
 assert.equal(await page.locator('.nav-item[data-view]').count(),5);
 assert.equal(await page.locator('#openOrderDesk').count(),1);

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
 assert.match(await page.locator('#queue').innerText(),/1600 × 1067 · WebP/);
 const preview=await page.locator('#queue').innerText();
 await page.screenshot({path:'test-results/admin-desktop-drawer.png',fullPage:true});

 // Save closes drawer automatically, highlights row, shows toast, and renders thumbnail
 await page.locator('button[type=submit]').click();
 await page.locator('#adminToast').waitFor({state:'visible'});
 assert.match(await page.locator('#toastText').innerText(),/บันทึกและเผยแพร่/);
 await page.locator('#editorPanel').waitFor({state:'hidden'});
 await page.locator('.product-row.saved').waitFor({state:'visible'});
 assert.equal(await page.locator('.product-row.saved .thumb img').count(),1);
 await page.screenshot({path:'test-results/admin-desktop.png',fullPage:true});

 // Toggle publish switch directly in list, then restore to published
 const pubSwitch=page.locator('.product-row.saved .pub-switch');
 assert.equal(await pubSwitch.getAttribute('aria-checked'),'true');
 await pubSwitch.click();
 await page.waitForFunction(()=>document.querySelector('.product-row.saved .pub-switch')?.getAttribute('aria-checked')==='false');
 await pubSwitch.click();
 await page.waitForFunction(()=>document.querySelector('.product-row.saved .pub-switch')?.getAttribute('aria-checked')==='true');

 // Reopen saved product to verify persisted image
 await page.locator('.product-row.saved .item-main').click();
 await page.locator('#images .image-card').waitFor({state:'visible'});
 assert.equal(await page.locator('#images .image-card').count(),1);
 await page.click('#backBtn');
 await page.locator('#editorPanel').waitFor({state:'hidden'});

 // Verify Option A Order Management view (pre-flight warning toast, pack all, tracking guide, save preserves packed status)
 await page.click('#openOrderDesk');
 await page.locator('#orderDeskResults tbody tr').first().waitFor({state:'visible'});
 assert.equal(await page.locator('#orderDeskResults tbody tr').count(),3);
 assert.equal(await page.locator('#navOrderCount').textContent(),'2');
 await page.locator('#orderDeskResults tbody tr').first().click();
 await page.locator('#orderDrawer').waitFor({state:'visible'});
 // Clicking packed before packing all items MUST show error toast immediately
 await page.locator('#orderDrawerFooter button.primary',{hasText:'จัดเตรียมเรียบร้อย'}).click();
 await page.locator('#adminToast.error').waitFor({state:'visible'});
 assert.match(await page.locator('#toastText').innerText(),/ยังแพ็คสินค้าไม่ครบ/);
 await page.getByRole('button',{name:'แพ็คครบทั้งหมด'}).click();
 // Open Barcode Scanner Modal on Desktop, verify layout, auto-detect real 1D barcode, checkmark animation & auto-close
 await page.getByRole('button',{name:'สแกนบาร์โค้ด'}).click();
 await page.locator('#barcodeScannerModal').waitFor({state:'visible'});
 assert.equal(await page.locator('#orderDrawer').evaluate(el=>el.classList.contains('loading')),false);
 await page.screenshot({path:'test-results/admin-scanner-desktop.png'});
 const code39Png=await page.evaluate(()=>{
  const alpha='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
  const enc=[0x034,0x121,0x061,0x160,0x031,0x130,0x070,0x025,0x124,0x064,0x109,0x049,0x148,0x019,0x118,0x058,0x00D,0x10C,0x04C,0x01C,0x103,0x043,0x142,0x013,0x112,0x052,0x007,0x106,0x046,0x016,0x181,0x0C1,0x1C0,0x091,0x190,0x0D0,0x085,0x184,0x0C4,0x0A8,0x0A2,0x08A,0x02A];
  const text='*EL905650210TH*',narrow=4,wide=11,quiet=40,h=150;
  const widths=[];
  for(const ch of text){
   const bits=ch==='*'?0x094:enc[alpha.indexOf(ch)];
   for(let b=8;b>=0;b--)widths.push(((bits>>b)&1)?wide:narrow);
   widths.push(narrow);
  }
  const totalW=quiet*2+widths.reduce((a,b)=>a+b,0);
  const c=document.createElement('canvas');c.width=totalW;c.height=h+60;
  const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,c.width,c.height);
  let x=quiet;
  for(let i=0;i<widths.length;i++){
   const isBar=(i%10)<9&&(i%10)%2===0;
   if(isBar){ctx.fillStyle='#000000';ctx.fillRect(x,30,widths[i],h)}
   x+=widths[i];
  }
  return c.toDataURL('image/png').split(',')[1];
 });
 await page.locator('#scannerFileInput').setInputFiles({name:'thai-post-barcode.png',mimeType:'image/png',buffer:Buffer.from(code39Png,'base64')});
 await page.locator('#barcodeScannerModal.is-matched').waitFor({state:'visible'});
 assert.equal(await page.locator('#barcodeScannerModal .scanner-code').textContent(),'EL905650210TH');
 await page.waitForTimeout(150);
 await page.screenshot({path:'test-results/admin-scanner-matched.png'});
 await page.locator('#barcodeScannerModal').waitFor({state:'hidden'});
 assert.equal(await page.locator('#orderTrackingBox input[aria-label="เลขพัสดุไปรษณีย์ไทย"]').inputValue(),'EL905650210TH');
 await page.screenshot({path:'test-results/admin-orders-desktop.png',fullPage:true});
 await page.locator('#orderDrawerFooter button.primary',{hasText:'จัดเตรียมเรียบร้อย'}).click();
 await page.waitForFunction(()=>document.getElementById('orderDrawerStatus')?.textContent==='จัดเตรียมเรียบร้อย');
 await page.waitForFunction(()=>!document.getElementById('adminToast')?.classList.contains('hidden')&&!document.getElementById('adminToast')?.classList.contains('error'));
 // Normalized tracking MUST persist in packed state and show confirm-ship CTA
 assert.equal(await page.locator('#orderTrackingBox input[aria-label="เลขพัสดุไปรษณีย์ไทย"]').inputValue(),'EL905650210TH');
 await page.locator('#orderDrawerFooter button.primary',{hasText:'ยืนยันนำส่งแล้ว'}).waitFor({state:'visible'});
 // Save while packed MUST keep packed status (must not revert to preparing)
 await page.locator('#orderDrawerFooter button',{hasText:'บันทึก'}).click();
 await page.waitForFunction(()=>document.getElementById('orderDrawerNotice')?.textContent?.includes('จัดเตรียมเรียบร้อย'));
 // Confirm handoff transitions straight to นำส่งแล้ว without re-scanning
 await page.locator('#orderDrawerFooter button.primary',{hasText:'ยืนยันนำส่งแล้ว'}).click();
 await page.waitForFunction(()=>document.getElementById('orderDrawerStatus')?.textContent==='นำส่งแล้ว');
 await page.click('#orderDrawerClose');
 await page.locator('#orderDrawer').waitFor({state:'hidden'});
 assert.equal(errors.length,0,errors.join('\n'));

 // Mobile layout verification
 const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 await phone.goto(url);await phone.getByText('โหมดสาธิต',{exact:true}).waitFor();
 await phone.click('#newBtn');
 assert.equal(await phone.locator('#editorPanel').isVisible(),true);
 assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await phone.screenshot({path:'test-results/admin-mobile.png',fullPage:true});
 await phone.click('#backBtn');
 await phone.locator('#editorPanel').waitFor({state:'hidden'});
 await phone.click('#menuToggle');
 await phone.click('#openOrderDesk');
 await phone.locator('#orderDeskResults tbody tr').first().waitFor({state:'visible'});
 assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await phone.locator('#orderDeskResults tbody tr').first().click();
 await phone.locator('#orderDrawer').waitFor({state:'visible'});
 await phone.getByRole('button',{name:'สแกนบาร์โค้ด'}).click();
 await phone.locator('#barcodeScannerModal').waitFor({state:'visible'});
 assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const modalBox=await phone.locator('#barcodeScannerModal .scanner-dialog').boundingBox();
 assert.equal(Math.round(modalBox.width),390);
 assert.equal(Math.round(modalBox.height),844);
 await phone.screenshot({path:'test-results/admin-scanner-mobile.png'});
 await phone.getByRole('button',{name:'ยกเลิก / พิมพ์เลขเอง'}).click();
 await phone.locator('#barcodeScannerModal').waitFor({state:'hidden'});
 await phone.screenshot({path:'test-results/admin-orders-mobile.png',fullPage:true});
 await phone.click('#orderDrawerClose');
 await phone.locator('#orderDrawer').waitFor({state:'hidden'});
 console.log('PASS: admin mockup UI (catalog-only nav, inline brand, draft/publish wording, auto-close + toast + highlight, list publish switch, WebP compression, Option A order desk + drawer, mobile layout).');
 console.log('Compression sample: '+preview.replaceAll('\n',' | '));
}finally{await browser.close()}
