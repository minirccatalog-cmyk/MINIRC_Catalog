import assert from 'node:assert/strict';
import {chromium,devices} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const base=process.env.MINIRC_QA_URL||'http://127.0.0.1:5189/';
try{
 for(const width of [320,390]){
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width,height:844},locale:'en-US'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.locator('.hero-banner').waitFor();
  const close=page.getByRole('button',{name:'Close announcements',exact:true});
  if(await close.isVisible())await close.click();
  await page.evaluate(()=>{
   window.__fabFocus=[];window.__fabFrames=[];
   const sample=()=>{
    const header=document.querySelector('.topbar'),wrap=document.querySelector('.search-wrap');
    if(header?.classList.contains('is-search-returning')||header?.classList.contains('is-search-opening')){
     window.__fabFrames.push({y:scrollY,opening:header.classList.contains('is-search-opening'),opacity:Number(getComputedStyle(wrap).opacity),focused:document.activeElement===wrap.querySelector('input')});
    }
    requestAnimationFrame(sample);
   };
   requestAnimationFrame(sample);
   document.addEventListener('focusin',e=>{
    if(!e.target.matches('.search-wrap input'))return;
    const wrap=e.target.closest('.search-wrap'),style=getComputedStyle(wrap);
    window.__fabFocus.push({y:scrollY,opacity:style.opacity,height:wrap.getBoundingClientRect().height,transition:style.transitionProperty});
   });
  });
  for(const view of ['home','catalog']){
   if(view==='catalog'){
    await page.locator('.hero-btn-primary').click();await page.locator('.title-row h1').waitFor();
   }
   for(let i=0;i<2;i++){
    await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});window.__fabFocus=[];window.__fabFrames=[]});
    await page.locator('.mobile-search-fab').waitFor({state:'visible'});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.search-wrap')).opacity==='0');
    const startY=await page.evaluate(()=>scrollY);
    await page.locator('.mobile-search-fab').tap();
    await page.waitForFunction(()=>document.activeElement===document.querySelector('.search-wrap input')&&scrollY<2);
    const frames=await page.evaluate(()=>window.__fabFrames);
    const scrollFrames=frames.filter(f=>!f.opening),openingFrames=frames.filter(f=>f.opening);
    assert.ok(scrollFrames.some(f=>f.y>5&&f.y<startY-5),'Expected actual intermediate smooth scroll positions');
    assert.ok(scrollFrames.length>=3&&scrollFrames.every(f=>f.opacity<.01&&!f.focused),'Input revealed while still scrolling');
    assert.ok(openingFrames.length>=2&&openingFrames.some(f=>f.opacity>0&&f.opacity<.99)&&openingFrames.every(f=>f.y<2&&!f.focused),'Expected separate animated reveal at top before focus: '+JSON.stringify(openingFrames));
    const focus=await page.evaluate(()=>window.__fabFocus.at(-1));
    assert.ok(focus&&focus.y<2&&focus.opacity==='1'&&focus.height>20&&focus.transition==='none',JSON.stringify(focus));
    // Simulate a reduced visible viewport while a software keyboard is open.
    await page.setViewportSize({width,height:440});
    await page.waitForTimeout(350);
    assert.ok(await page.evaluate(()=>scrollY<2&&document.activeElement===document.querySelector('.search-wrap input')));
    assert.equal(await page.locator('.mobile-search-fab').count(),0);
    // Even if the browser/user moves the page while focused, the input must remain visible.
    await page.evaluate(()=>window.scrollTo({top:360,behavior:'instant'}));
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.search-wrap').evaluate(e=>getComputedStyle(e).opacity),'1');
    assert.equal(await page.locator('.mobile-search-fab').count(),0);
    await page.locator('.search-wrap input').blur();
    await page.setViewportSize({width,height:844});
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await page.waitForTimeout(300);
   }
   console.log('PASS',width,view,'repeated FAB taps, intermediate smooth scroll frames, separate reveal, top before focus, viewport resize');
  }
  await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})});
  await page.locator('.mobile-search-fab').waitFor({state:'visible'});
  await page.locator('.mobile-search-fab').tap();
  await page.locator('.topbar.is-search-returning').waitFor({state:'attached'});
  await page.evaluate(()=>window.dispatchEvent(new WheelEvent('wheel',{deltaY:150})));
  await page.waitForFunction(()=>!document.querySelector('.topbar').matches('.is-search-returning,.is-search-opening'));
  await page.waitForTimeout(900);
  assert.ok(await page.evaluate(()=>document.activeElement!==document.querySelector('.search-wrap input')),'Interrupted sequence must not steal focus');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
  await page.locator('.mobile-search-fab').waitFor({state:'visible'});
  await page.locator('.mobile-search-fab').tap();
  await page.waitForFunction(()=>document.activeElement===document.querySelector('.search-wrap input')&&scrollY<2);
  console.log('PASS',width,'interruption cancels autofocus; reduced-motion skips animation');
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close()}
