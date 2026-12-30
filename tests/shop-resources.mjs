import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 for(const width of [320,390,768,1440]){
  const p=await browser.newPage({viewport:{width,height:844},locale:'en-US',permissions:['clipboard-read','clipboard-write']});
  const errors=[],maps=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://maps.google.com/**',async r=>{maps.push(r.request().url());await r.fulfill({contentType:'text/html',body:'<h1>Map fixture</h1>'})});
  await p.goto('http://127.0.0.1:5178/');
  await p.locator('.resource-nav button').first().click();
  assert.equal(await p.locator('.download-card').count(),5);
  await p.getByRole('textbox',{name:'Search downloads'}).fill('Flysky');
  assert.equal(await p.locator('.download-card').count(),2);
  assert.equal(await p.locator('.resource-nav button').count(),2);
  if(width<720) await p.locator('.mobile-menu').click();
  else await p.locator('.top-nav button').nth(1).click();
  await p.locator('.category-combos').click();
  assert.equal(await p.locator('.category-combos').getAttribute('aria-current'),'page');
  if(width<720) assert.equal(await p.locator('.mobile-menu').getAttribute('aria-expanded'),'false');
  assert.equal(await p.locator('.combo-card').count(),2);
  await p.locator('.combo-card button').filter({hasText:'Copy set'}).first().click();
  await p.getByRole('button',{name:'Copied'}).waitFor();
  assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/X2203 KV1450/);
  assert.equal(await p.locator('.combo-card a').first().getAttribute('href'),'https://line.me/R/ti/p/@kcv3426r');
  await p.locator('.resource-nav button').nth(1).click();
  assert.equal(maps.length,0);
  assert.equal(await p.locator('.footer-resources button').count(),2);
  assert.equal(await p.locator('.catalog-footer a[href*="google.com/maps"]').count(),0);
  assert.equal(await p.locator('.location-card a[href*="google.com/maps"]').count(),2);
  assert.match(await p.locator('.footer-credit').innerText(),/Designed & Developed by PHANToM/);
  assert.match(await p.locator('a',{hasText:'Get directions'}).getAttribute('href'),/destination_place_id=ChIJyZbEQL6C4jARchg9jAin6a4/);
  await p.getByRole('button',{name:'Show map'}).click();
  await p.frameLocator('.shop-map-frame').getByText('Map fixture').waitFor();
  assert.equal(maps.length,1);
  assert.equal(await p.locator('.footer-contact a[href="tel:+66814452649"]').count(),1);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow at '+width);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 console.log('PASS: download search, combo copy and LINE, exact Maps destination, click-to-load map and alternate phone on 320/390/768/1440px.');
}finally{await browser.close()}
