import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:844},locale:'en-US'});
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.url().includes('openfreemap.org'))requests.push({url:r.url(),status:r.status()})});
  await p.goto(process.env.MINIRC_QA_URL||'http://127.0.0.1:5191/');
  const close=p.getByRole('button',{name:'Close announcements',exact:true});try{await close.waitFor({state:'visible',timeout:3500});await close.click()}catch(e){if(await p.locator('.pinned-announcement[open]').count())throw e}
  assert.equal(requests.length,0);
  await p.locator('.resource-nav button').nth(1).click();
  await p.locator('.shop-mapcn[data-map-ready="true"]').waitFor({timeout:25000});
  await p.locator('.shop-map-pin').waitFor();
  await p.locator('.shop-mapcn').scrollIntoViewIfNeeded();
  await p.waitForTimeout(1200);
  await p.screenshot({path:'test-results/shop-map-live-'+width+'.png'});
  assert.ok(requests.some(r=>r.status===200&&r.url.includes('/styles/positron')));
  assert.ok(requests.some(r=>r.status===200&&r.url.includes('.pbf')),'Real vector tiles loaded');
  await p.locator('.utility-menu summary').click();
  await p.locator('.utility-popover > button').last().click();
  await p.waitForFunction(()=>document.querySelector('.shop-mapcn')?.dataset.mapTheme==='obsidian');
  await p.waitForTimeout(1600);
  await p.locator('.shop-mapcn[data-map-ready="true"]').waitFor({timeout:20000});
  assert.ok(requests.some(r=>r.status===200&&r.url.includes('/styles/dark')));
  await p.locator('.utility-menu summary').click();
  await p.locator('.shop-mapcn').scrollIntoViewIfNeeded();
  await p.screenshot({path:'test-results/shop-map-dark-'+width+'.png'});
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'real OpenFreeMap vector tiles, marker and WebGL',requests.length);
  await p.close();
 }
}finally{await browser.close()}