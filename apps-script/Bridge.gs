/** Headless server-to-server bridge. Never returns Admin HTML. */
let bridgeAuthorized_=false;
function doGet(e){
 try{
  if(e&&e.parameter&&e.parameter.action==='catalog')return publicCatalogResponse_(e);
  if(e&&e.parameter&&e.parameter.action==='board')return publicBoardResponse_();
 }catch(err){return bridgeResponse_({error:String(err.message||'Sheet fallback failed').slice(0,200)})}
 return ContentService.createTextOutput('MINI RC backend').setMimeType(ContentService.MimeType.TEXT)
}
function bridgeResponse_(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON)}
function bridgeEqual_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
function doPost(e){
 try{
  const raw=e&&e.postData&&e.postData.contents;if(typeof raw!=='string'||raw.length>650000)throw Error('Invalid request');
  const envelope=JSON.parse(raw), secret=PROPS().getProperty('ADMIN_BRIDGE_TOKEN');
  if(!secret||secret.length<43||typeof envelope.payload!=='string'||typeof envelope.signature!=='string')return bridgeResponse_({ok:false,error:'Unauthorized'});
  const expected=Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(envelope.payload,secret)).replace(/=+$/,'');
  if(!bridgeEqual_(expected,envelope.signature))return bridgeResponse_({ok:false,error:'Unauthorized'});
  const p=JSON.parse(envelope.payload);
  if(!Number.isFinite(p.ts)||Math.abs(Date.now()-p.ts)>120000||!/^([a-f0-9]{36})$/.test(p.nonce)||!Array.isArray(p.args)||p.args.length>4)throw Error('Invalid request');
  const operations={
   adminSync,adminPreview,adminImport,adminProvision:mirrorAuth_,
   adminStatus:sheetAdminStatus,adminList:sheetAdminList,adminGetProduct:sheetAdminGetProduct,
   adminSaveProduct:sheetAdminSaveProduct,adminRemoveProduct:sheetAdminRemoveProduct,
   adminCreateCategory:sheetAdminCreateCategory,adminCreateBrand:sheetAdminCreateBrand,
   adminSetCover:sheetAdminSetCover,adminRemoveImage:sheetAdminRemoveImage,
   adminUploadImage:sheetAdminUploadImage,
   adminSiteGet:sheetSiteGet,adminSiteSave:sheetSiteSave,
   adminPostList:sheetPostList,adminPostSave:sheetPostSave,adminPostRemove:sheetPostRemove,adminBoardSync:syncBoardNow,
   adminShopInfoGet:sheetShopInfoGet,adminShopInfoSave:sheetShopInfoSave,
   adminEmailsList:sheetAdminEmailsList,adminEmailAdd:sheetAdminEmailAdd,adminEmailRemove:sheetAdminEmailRemove
  };
  if(!Object.prototype.hasOwnProperty.call(operations,p.method))throw Error('Invalid operation');
  const cache=CacheService.getScriptCache(),lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw Error('Busy');
  try{const key='bridge:'+p.nonce;if(cache.get(key))throw Error('Duplicate request');cache.put(key,'1',150)}finally{lock.releaseLock()}
  bridgeAuthorized_=true;
  try{return bridgeResponse_({ok:true,result:operations[p.method].apply(null,p.args)})}finally{bridgeAuthorized_=false}
 }catch(err){return bridgeResponse_({ok:false,error:String(err.message||'Operation failed').slice(0,250)})}
}
