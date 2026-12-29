import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},locale:'en-US'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/admin/',async route=>{
  const response=await route.fetch(),html=await response.text();
  const hook='if(demoMode)return mock(name,...args);';
  assert.ok(html.includes(hook),'test requires inline demo RPC');
  await route.fulfill({response,body:html.replace(hook,"if(demoMode){await new Promise(resolve=>setTimeout(resolve,650));return mock(name,...args)}")});
 });
 await p.goto('http://127.0.0.1:4178/admin/');
 await p.locator('.admin-skeleton-row').first().waitFor();
 assert.equal(await p.locator('.admin-skeleton-row').count(),7);
 assert.equal(await p.locator('#list').getAttribute('aria-busy'),'true');
 await p.locator('#list.admin-list-reveal').waitFor();
 assert.equal(await p.locator('.admin-skeleton-row').count(),0);
 await p.locator('#newBtn').click();
 await p.locator('[name=SKU]').fill('MOTION-TEST');
 await p.locator('[name=Name_TH]').fill('Motion Test');
 await p.locator('[name=Name_EN]').fill('Motion Test');
 await p.locator('[name=Category_ID]').selectOption('motor');
 await p.locator('[name=Price]').fill('499');
 await p.locator('#submitProductBtn').click();
 await p.locator('#submitProductBtn.saving-motion').waitFor();
 assert.equal(await p.locator('#submitProductBtn').getAttribute('aria-busy'),'true');
 assert.equal(await p.locator('#operation:not(.hidden)').count(),0);
 await p.locator('#adminToast').waitFor({state:'visible'});
 assert.equal(await p.locator('#submitProductBtn.saving-motion').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: delayed demo Admin list skeleton, retained guard, local save spinner and success toast on mobile; no live API.');
}finally{await browser.close()}
