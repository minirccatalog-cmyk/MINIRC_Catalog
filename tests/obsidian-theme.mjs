import assert from 'node:assert/strict';
import {chromium,devices} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 for(const width of [320,390,412,768,1440]){
  console.log("Viewport",width);const mobile=width<=720;
  const p=await browser.newPage({...mobile?devices['Pixel 7']:{},viewport:{width,height:900},locale:'th-TH'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:5178/');await p.locator('.hero-btn-primary').waitFor();
  const assertTheme=async id=>assert.equal(await p.locator('html').getAttribute('data-theme'),id);
  const toggle=async()=>{await p.waitForTimeout(400);const menu=p.locator('.utility-menu');if(!await menu.evaluate(e=>e.open))await menu.locator('summary').click();await p.waitForTimeout(250);const b=await menu.locator('.utility-popover > button').last().boundingBox();assert.ok(b,'Theme option visible');await p.mouse.click(b.x+b.width/2,b.y+b.height/2);await p.waitForTimeout(200)};
  await assertTheme('industrial');
  await toggle();await assertTheme('performance');const oldDark=await p.locator('html').evaluate(e=>getComputedStyle(e).getPropertyValue('--body').trim());
  await toggle();await assertTheme('obsidian');const newDark=await p.locator('html').evaluate(e=>getComputedStyle(e).getPropertyValue('--body').trim());assert.notEqual(oldDark,newDark);
  await p.reload();await assertTheme('obsidian');
  await p.locator('.hero-btn-primary').click();await p.locator('.card').first().waitFor();await p.waitForFunction(()=>window.scrollY===0);await p.waitForTimeout(350);
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'overflow at '+width);
  await fits();
  const cols=()=>p.locator('.grid').first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  if(mobile){for(const n of [2,3,4]){const menu=p.locator('.utility-menu');if(!await menu.evaluate(e=>e.open))await menu.locator('summary').click();await menu.locator('.utility-cols-options button').getByText(String(n),{exact:true}).click();assert.equal(await cols(),n);await fits()}}
  else assert.equal(await cols(),width>900?5:2);
  await p.keyboard.press('Escape');
  if(width===390||width===1440){await p.screenshot({path:'test-results/obsidian-'+width+'.png'});}
  await p.locator('.card').first().click();await p.locator('dialog[open]').waitFor();await p.locator('.detail-close').click();
  await toggle();await assertTheme('liquidglass');await toggle();await assertTheme('industrial');await p.reload();await assertTheme('industrial');
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS: all four isolated themes, persistence, mobile grid, desktop grid, layout and product dialog.');
}finally{await browser.close()}
