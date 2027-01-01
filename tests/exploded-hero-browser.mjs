import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {fractionForPart,FLIGHT_PARTS} from '../src/flightTour.ts';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const base=process.env.MINIRC_QA_URL||'http://127.0.0.1:5189/';
const skus=['PH254','MRC-MOT-2AA382','MRC-PRO-DC224B','MRC-ESC-0E7E2E','MRC-BAT-ACC476','PTK-8862MG-D','MRC-RAD-3FD631'];
try{
 for(const [width,mode] of [[390,'canvas'],[1440,'auto']]){
  const p=await browser.newPage({viewport:{width,height:844},locale:'en-US',hasTouch:width<720});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+(mode==='canvas'?'?rcRenderer=canvas':''));await p.locator('.rc-flight-canvas.is-rendered').waitFor();
  const close=p.getByRole('button',{name:'Close announcements',exact:true});if(await close.isVisible())await close.click();
  const count=await p.locator('.rc-flight-canvas:not(.rc-flight-webgl)').evaluate(c=>{const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let orange=0;for(let i=0;i<data.length;i+=4)if(data[i]>140&&data[i]>data[i+1]*1.45&&data[i+1]>data[i+2]*1.3&&data[i+3]>200)orange++;return orange});
  assert.ok(count>150,'Canvas initial model visible: '+count);
  const go=async fraction=>p.evaluate(f=>{const root=document.querySelector('.rc-flight'),stage=document.querySelector('.rc-flight-stage'),header=document.querySelector('.topbar');window.scrollTo({top:window.scrollY+root.getBoundingClientRect().top-header.getBoundingClientRect().height+f*(root.offsetHeight-stage.offsetHeight),behavior:'instant'})},fraction);
  await go(.205);
  await p.waitForFunction(()=>document.querySelectorAll('.rc-flight-point:not([hidden])').length===7);
  for(let i=0;i<FLIGHT_PARTS.length;i++){
   const part=FLIGHT_PARTS[i];await go(fractionForPart(part));
   await p.waitForFunction(({part,sku})=>{const e=document.querySelector('.rc-flight');return e.dataset.part===part&&e.dataset.phase==='detail'&&Number(e.dataset.explosion)>.95&&Number(e.dataset.zoom)>(part==='kit'?1.25:2.2)&&document.querySelector('.rc-flight-sku').textContent===sku},{part,sku:skus[i]});
   if(part==='motor'||part==='receiver'){await p.waitForTimeout(350);await p.screenshot({path:'test-results/flight-tour-'+mode+'-'+width+'-'+part+'.png'})}
  }
  await go(1);await p.waitForFunction(()=>{const e=document.querySelector('.rc-flight');return e.dataset.phase==='reassembling'&&Number(e.dataset.explosion)<.025&&Number(e.dataset.zoom)<1.05});
  await p.locator('.rc-flight-modes').getByRole('button',{name:'Exploded',exact:true}).click();
  await p.waitForFunction(()=>document.querySelectorAll('.rc-flight-point:not([hidden])').length===7);
  await p.locator('.rc-flight-part-list').getByRole('button',{name:'2 Motor',exact:true}).click();await p.waitForFunction(()=>document.querySelector('.rc-flight').dataset.part==='motor'&&Number(document.querySelector('.rc-flight').dataset.zoom)>3);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const engine=await p.locator('.rc-flight').getAttribute('data-renderer');
  await p.locator('.rc-flight-browse').click();await p.locator('.rc-flight').waitFor({state:'detached'});await p.locator('.title-row h1').waitFor();
  assert.deepEqual(errors,[]);console.log('PASS '+width+'px '+engine+': 7 sequential zooms, reassembly, direct part selection, catalogue navigation');
  await p.close();
 }
}finally{await browser.close()}
