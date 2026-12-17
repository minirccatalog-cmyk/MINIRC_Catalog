import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const url='http://127.0.0.1:5178/admin/';
const names=p=>p.locator('#queue img').evaluateAll(xs=>xs.map(x=>x.alt));
async function prepare(p){
 await p.goto(url);await p.getByText('โหมดสาธิต',{exact:true}).waitFor();await p.click('#newBtn');
 await p.locator('[name=SKU]').fill('DRAFT-TH-01');await p.locator('[name=Name_TH]').fill('มอเตอร์ทดสอบ');await p.locator('[name=Name_EN]').fill('Draft Motor');await p.locator('[name=Price]').fill('450');await p.locator('[name=Category_ID]').selectOption('motor');await p.locator('[name=Description_TH]').fill('ข้อความที่ยังไม่ได้บันทึก');
 await p.click('#addSpec');await p.locator('[data-key=Label_TH]').fill('ค่า KV');await p.locator('[data-key=Label_EN]').fill('KV');await p.locator('[data-key=Value_TH]').fill('980');await p.locator('[data-key=Value_EN]').fill('980');
 await p.locator('#quality').selectOption('economy');
 const files=await p.evaluate(()=>['#ff3000','#44ff00','#0022ff'].map((color,i)=>{const c=document.createElement('canvas');c.width=800;c.height=600;const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,800,600);return {name:'image-'+(i+1)+'.png',data:c.toDataURL('image/png').split(',')[1]}}));
 await p.locator('#files').setInputFiles(files.map(x=>({name:x.name,mimeType:'image/png',buffer:Buffer.from(x.data,'base64')})));
 await p.waitForFunction(()=>document.querySelectorAll('#queue img').length===3&&!document.getElementById('newBtn').disabled);
 assert.deepEqual(await names(p),['image-1.png','image-2.png','image-3.png']);
}
async function coords(p,a,b){const first=p.locator('#queue img').nth(a),target=p.locator('#queue img').nth(b);await first.scrollIntoViewIfNeeded();await target.scrollIntoViewIfNeeded();const r=await first.boundingBox(),t=await target.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2,tx:t.x+t.width/2,ty:t.y+t.height/2}}
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await prepare(p);
 const extra=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=100;c.height=100;return c.toDataURL('image/png').split(',')[1]});
 await p.locator('#files').setInputFiles({name:'extra.png',mimeType:'image/png',buffer:Buffer.from(extra,'base64')});
 await p.waitForFunction(()=>document.querySelectorAll('#queue img').length===4&&!document.getElementById('files').disabled);
 assert.deepEqual(await names(p),['image-1.png','image-2.png','image-3.png','extra.png']);
 await p.locator('.queue-remove').last().click();assert.deepEqual(await names(p),['image-1.png','image-2.png','image-3.png']);
 const a=await coords(p,0,1);await p.mouse.move(a.x,a.y);await p.mouse.down();await p.waitForTimeout(150);await p.mouse.move(a.tx,a.ty,{steps:8});await p.waitForTimeout(80);await p.mouse.up();await p.waitForTimeout(150);
 assert.deepEqual(await names(p),['image-2.png','image-1.png','image-3.png']);
 await p.reload();await p.waitForFunction(()=>document.getElementById('draftStatus').textContent.includes('กู้คืน'));
 assert.equal(await p.locator('[name=SKU]').inputValue(),'DRAFT-TH-01');assert.equal(await p.locator('[name=Description_TH]').inputValue(),'ข้อความที่ยังไม่ได้บันทึก');assert.equal(await p.locator('[data-key=Value_EN]').inputValue(),'980');assert.equal(await p.locator('#quality').inputValue(),'economy');assert.deepEqual(await names(p),['image-2.png','image-1.png','image-3.png']);
 const expected=await p.locator('#queue img').evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{const b=await(await fetch(img.src)).blob();return new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(b)})})));
 await p.locator('button[type=submit]').click();await p.waitForFunction(()=>document.querySelectorAll('#images img').length===3&&!document.getElementById('newBtn').disabled);
 const actual=await p.locator('#images img').evaluateAll(imgs=>imgs.map(x=>x.src));assert.deepEqual(actual,expected);assert.equal(await p.evaluate(()=>localStorage.getItem('minirc.admin.draft.v1')),null);assert.equal(errors.length,0,errors.join('\n'));
 const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});await prepare(phone);const t=await coords(phone,0,1);const cdp=await phone.context().newCDPSession(phone);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:t.x,y:t.y}]});await phone.waitForTimeout(350);
 for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:t.x+(t.tx-t.x)*i/8,y:t.y+(t.ty-t.y)*i/8}]});await phone.waitForTimeout(20)}
 await phone.waitForTimeout(80);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await phone.waitForTimeout(150);
 assert.deepEqual(await names(phone),['image-2.png','image-1.png','image-3.png']);await phone.reload();await phone.waitForFunction(()=>document.getElementById('draftStatus').textContent.includes('กู้คืน'));assert.deepEqual(await names(phone),['image-2.png','image-1.png','image-3.png']);
 console.log('PASS: mouse drag, genuine touchscreen long-press drag, image order and blobs restored on reload, Thai fields/specs/quality recovered, actual upload queue order, draft cleared after save.');
}finally{await browser.close()}
