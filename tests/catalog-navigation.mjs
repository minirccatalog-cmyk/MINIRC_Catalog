import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 for(const width of [320,390,768,1440]){
  const p=await browser.newPage({viewport:{width,height:844},locale:'th-TH',hasTouch:width<720});const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://127.0.0.1:5178/');await p.locator('.hero-btn-primary').click();await p.locator('.card').first().waitFor();
  await p.locator('.utility-menu summary').click();await p.locator('.utility-popover').waitFor();const pop=await p.locator('.utility-popover').boundingBox();assert.ok(pop.x>=0&&pop.x+pop.width<=width+1);await p.locator('.utility-popover button').first().click();assert.equal(await p.locator('html').getAttribute('lang'),'en');await p.locator('.utility-popover button').last().click();assert.equal(await p.locator('html').getAttribute('data-theme'),'performance');await p.keyboard.press('Escape');assert.equal(await p.locator('.utility-menu').getAttribute('open'),null);
  const brand=await p.locator('.brandmark').boundingBox(),actions=await p.locator('.header-actions').boundingBox();assert.ok(Math.abs((brand.y+brand.height/2)-(actions.y+actions.height/2))<16,'header actions remain on logo row '+width);
  if(width<720){
   await p.locator('.mobile-menu').click();await p.waitForTimeout(300);const side=p.locator('.sidebar');assert.match(await side.getAttribute('class'),/drawer-categories is-open/);assert.equal(await p.locator('.filter-group').first().isVisible(),false);const pos=await side.boundingBox();assert.ok(pos.x<1&&pos.y<1&&pos.width<width&&pos.height>=843,'side drawer full height');await p.keyboard.press('Escape');assert.equal(await p.locator('.mobile-menu').getAttribute('aria-expanded'),'false');
   await p.locator('.mobile-filter').click();await p.waitForTimeout(300);assert.match(await side.getAttribute('class'),/drawer-filters is-open/);assert.equal(await p.locator('.categories').isVisible(),false);assert.equal(await p.locator('.filter-group').first().isVisible(),true);const f=await side.boundingBox();assert.ok(f.y>0&&Math.abs(f.width-width)<2&&Math.abs(f.y+f.height-844)<2,'filter sheet anchored bottom');await p.locator('.apply').click();assert.equal(await p.locator('.mobile-filter').getAttribute('aria-expanded'),'false');
   await p.locator('.mobile-menu').click();await p.waitForTimeout(300);assert.equal(await p.locator('.categories').isVisible(),true);await p.locator('.category').filter({hasText:'Motors'}).click();assert.equal(await p.locator('.card').count(),1);const subAll=p.locator('.category-sub button',{hasText:'All in category'});if(await subAll.count()){await subAll.waitFor({state:'visible'});await subAll.click()}assert.equal(await p.locator('.mobile-menu').getAttribute('aria-expanded'),'false');
  }else{assert.equal(await p.locator('.categories').isVisible(),true);assert.equal(await p.locator('.filter-group').first().isVisible(),true)}
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errs,[]);await p.close();
 }
 console.log('PASS: contact-first header in Thai/English, theme controls, 320/390/768/1440 widths, independent side navigation and bottom filters, Escape/apply/category selection.');
}finally{await browser.close()}
