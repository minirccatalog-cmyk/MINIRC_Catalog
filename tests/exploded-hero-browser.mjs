import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const base=process.env.MINIRC_QA_URL||'http://127.0.0.1:5189/';
try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:844},locale:'en-US',hasTouch:width<720});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base);await p.locator('.rc-flight-canvas.is-rendered').waitFor();
  const close=p.getByRole('button',{name:'Close announcements',exact:true});
  if(await close.isVisible())await close.click();
  const count=await p.locator('.rc-flight-canvas').evaluate(c=>{
   const ctx=c.getContext('2d'),data=ctx.getImageData(0,0,c.width,c.height).data;let orange=0;
   for(let i=0;i<data.length;i+=4)if(data[i]>140&&data[i]>data[i+1]*1.45&&data[i+1]>data[i+2]*1.3&&data[i+3]>200)orange++;
   return orange;
  });
  assert.ok(count>150,'rendered orange aircraft pixels: '+count);
  const exploded=p.locator('.rc-flight-modes').getByRole('button',{name:'Exploded',exact:true});
  await exploded.click();
  await p.waitForFunction(()=>document.querySelectorAll('.rc-flight-point:not([hidden])').length===7);
  await p.locator('.rc-flight-part-list').getByRole('button',{name:'2 Motor',exact:true}).click();
  assert.equal(await p.locator('.rc-flight-sku').innerText(),'MRC-MOT-2AA382');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.waitForFunction(()=>{const c=document.querySelector('.rc-flight-canvas');if(!c||!c.width||!c.height)return false;const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let orange=0;for(let i=0;i<a.length;i+=4)if(a[i]>140&&a[i]>a[i+1]*1.45&&a[i+1]>a[i+2]*1.3&&a[i+3]>200)orange++;return orange>150});
  await p.waitForTimeout(400);
  console.log('canvas',await p.locator('.rc-flight-canvas').evaluate(c=>({width:c.width,height:c.height,rect:c.getBoundingClientRect().toJSON(),opacity:getComputedStyle(c).opacity,display:getComputedStyle(c).display,sample:c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((v,i)=>i%4===3&&v>200).length})));
  await p.screenshot({path:'test-results/exploded-hero-'+width+'.png'});
  await p.locator('.rc-flight-browse').click();
  await p.locator('.rc-flight').waitFor({state:'detached'});
  await p.locator('.title-row h1').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS '+width+'px: '+count+' model pixels; explode hotspots; SKU selection; browse navigation');
  await p.close();
 }
}finally{await browser.close()}
