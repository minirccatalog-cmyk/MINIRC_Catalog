import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const loc=(th,en=th)=>({th,en});
const products=Array.from({length:60},(_,i)=>({id:'p'+i,sku:'SKU-'+i,name:loc(i===59?'เซอร์โว JX':'Motor '+i,i===59?'Servo JX':'Motor '+i),description:loc('Test'),category:'motor',brand:'RC',price:100+i,currency:'THB',availability:'in_stock',specs:[],images:[{url:'/hero-banner.jpg'}]}));
const snapshot={schemaVersion:1,verifiedAt:new Date().toISOString(),revision:1,total:products.length,products,categories:[{id:'motor',name:loc('Motor')}],brands:['RC'],categoryBrands:{motor:['RC']}};
try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900},locale:'en-US'});let requests=0;
  await p.route('**/catalog-snapshot.json',r=>r.fulfill({json:snapshot}));
  await p.route('**/api/catalog?*',r=>{requests++;return r.fulfill({status:503})});
  await p.route('**/api/board',r=>r.fulfill({json:{site:{heroImageUrl:'/hero-banner.jpg',heroTitle:loc('MINI RC'),heroSubtitle:loc('Test')},posts:[{id:'p',kind:'announcement',title:loc('Test post'),body:loc('Body'),status:'published',linkSku:'SKU-59'}]}}));
  await p.goto('http://127.0.0.1:4178/');
  const link=p.locator('.board-card .board-related-product');
  await link.getByText('Servo JX',{exact:true}).waitFor();
  assert.equal(await link.locator('img').getAttribute('src'),'/hero-banner.jpg');
  assert.ok(!(await link.innerText()).includes('SKU-59'));
  await p.locator('.board-expand-btn').click();await p.locator('.board-modal .board-related-product').getByText('Servo JX').waitFor();
  await p.locator('.board-modal .board-related-product').click();
  await p.locator('.detail-dialog[open] h2').getByText('Servo JX',{exact:true}).waitFor();
  assert.equal(requests,0);await p.close();
 }
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 await p.route('**/catalog-snapshot.json',r=>r.fulfill({json:snapshot}));
 await p.goto('http://127.0.0.1:4178/admin/');
 await p.locator('#openBoardDesk').click();await p.locator('#boardNewPostBtn').click();
 await p.locator('#boardProductSearch').fill('เซอร์โว JX');await p.locator('.board-product-result').first().waitFor();
 await p.locator('.board-product-result').first().click();assert.equal(await p.locator('[name=linkSku]').inputValue(),'SKU-59');
 await p.locator('#boardProductSelected button').click();assert.equal(await p.locator('[name=linkSku]').inputValue(),'');
 await p.locator('#boardProductSearch').fill('SKU-59');await p.locator('.board-product-result').first().click();
 await p.locator('#boardPostForm [name=titleTh]').fill('Test related post');await p.locator('#boardPostSaveBtn').click();
 await p.locator('#boardPostList').getByText('Test related post',{exact:true}).waitFor();
 await p.locator('.board-post-item').filter({hasText:'Test related post'}).getByRole('button').click();
 await p.locator('#boardProductSelected').getByText('เซอร์โว JX',{exact:true}).waitFor();
 assert.equal(await p.locator('[name=linkSku]').inputValue(),'SKU-59');
 console.log('PASS: related product outside first page, no SKU on storefront, modal detail, Thai name/SKU selection, clear/save/reopen in demo.');
}finally{await browser.close()}
