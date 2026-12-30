import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const line='https://line.me/R/ti/p/@kcv3426r',tel='tel:+66859001129';
async function check(p,scope){const area=p.locator(scope);const l=area.getByRole('link',{name:/LINE/}),t=area.locator('a[href="tel:+66859001129"]');await l.waitFor();assert.equal(await l.getAttribute('href'),line);assert.equal(await l.getAttribute('target'),'_blank');assert.match(await l.textContent(),/@MINIRC1/);assert.equal(await t.getAttribute('href'),tel);assert.match(await t.textContent(),/085-9001129/);const alt=area.locator('a[href="tel:+66814452649"]');assert.equal(await alt.count(),1);assert.match(await alt.textContent(),/081-4452649/)}
try{
 for(const width of [1440,768,390,320]){
  const p=await browser.newPage({viewport:{width,height:900},locale:'th-TH',hasTouch:width<720});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:5178/');await p.locator('.hero-btn-primary').click();await p.locator('.card').first().waitFor();await p.locator('.contact-menu summary').click();await check(p,'.contact-popover');const b=await p.locator('.contact-popover').boundingBox();assert.ok(b.x>=0&&b.x+b.width<=width+1,'contact menu fits '+width);await p.keyboard.press('Escape');assert.equal(await p.locator('.contact-menu').getAttribute('open'),null);await p.locator('.card').first().click();await check(p,'.detail-contact');await p.locator('.detail-close').click();await check(p,'.footer-contact');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page fits '+width);assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS: LINE and phone links in header, product details and footer, accessible labels, 1440/768/390/320px layouts.');
}finally{await browser.close()}
