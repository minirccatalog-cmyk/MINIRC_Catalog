import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const base=process.env.CATALOG_TEST_URL||'http://127.0.0.1:5178/';
const cols=p=>p.locator('.grid').first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
try{
 for(const width of [390,768,1024,1440,1920]){
  const p=await browser.newPage({viewport:{width,height:900},locale:'en-US'});
  await p.addInitScript(()=>localStorage.setItem('minirc-mobile-cols','4'));
  await p.goto(base);await p.locator('.hero-btn-primary').click();await p.locator('.card').first().waitFor();await p.waitForFunction(()=>window.scrollY===0);await p.waitForTimeout(400);
  const expected=width<=720?4:width<=900?2:5;
  assert.equal(await cols(p),expected,'initial columns '+width);
  await p.locator('.utility-menu summary').click();
  assert.equal(await p.locator('.utility-cols').isVisible(),width<=720,'mobile settings visibility '+width);
  if(width<=720){for(const n of [2,3,4]){if(!await p.locator('.utility-menu').evaluate(e=>e.open))await p.locator('.utility-menu summary').click();await p.locator('.utility-cols-options button').getByText(String(n),{exact:true}).click();assert.equal(await cols(p),n)}}
  if(!await p.locator('.utility-menu').evaluate(e=>e.open))await p.locator('.utility-menu summary').click();
  await p.locator('.utility-popover > button').last().click();
  assert.equal(await cols(p),expected,'dark columns '+width);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+width);
  await p.close();
 }
 console.log('PASS: fixed 5-column desktop grid, tablet layout, mobile 2/3/4 settings, light/dark and no horizontal overflow.');
}finally{await browser.close()}
