/**
 * MINI RC: non-destructive spreadsheet initializer.
 * Run manually in the dedicated catalog spreadsheet only after review.
 * Adds missing tabs and headers, preserves all existing tabs and rows.
 */

const MINI_RC_HEADERS = Object.freeze({
  Products: ['Product_ID','SKU','Name_TH','Name_EN','Description_TH','Description_EN','Category_ID','Brand_ID','Price','Currency','Availability','Status','Updated_At','Video_URL'],
  Categories: ['Category_ID','Parent_ID','Name_TH','Name_EN','Sort_Order','Status'],
  Brands: ['Brand_ID','Name','Status'],
  Specifications: ['Product_ID','Attribute_ID','Label_TH','Label_EN','Value_TH','Value_EN','Numeric_Value','Unit','Sort_Order'],
  Product_Images: ['Image_ID','Product_ID','Object_Key','Thumbnail_Key','Alt_TH','Alt_EN','Sort_Order','Is_Cover','Storage_Provider','Provider_File_ID'],
  Settings: ['Key','Value'],
  Sync_Log: ['Job_ID','Started_At','Completed_At','Status','Added','Updated','Removed','Error']
});

function previewMiniRcSetup() {
  const ss = SpreadsheetApp.openById(MINI_RC_SHEET_ID);
  const plan = Object.entries(MINI_RC_HEADERS).map(([name, headers]) => {
    const sheet = ss.getSheetByName(name);
    if (!sheet) return {name, action:'create'};
    if (sheet.getLastRow() === 0) return {name, action:'add_headers'};
    if (sheet.getMaxColumns() < headers.length) {
      if(name==='Products' && sheet.getMaxColumns()===headers.length-1 && sheet.getRange(1,1,1,headers.length-1).getDisplayValues()[0].every((v,i)=>v===headers[i])) return {name,action:'add_video_header'};
      return {name, action:'conflict'};
    }
    const current = sheet.getRange(1,1,1,headers.length).getDisplayValues()[0];
    if(name==='Products' && current.slice(0,-1).every((v,i)=>v===headers[i]) && current[current.length-1]==='' && sheet.getLastColumn()<headers.length) return {name, action:'add_video_header'};
    return {name, action: current.every((v,i)=>v===headers[i]) ? 'keep' : 'conflict'};
  });
  console.log(JSON.stringify(plan));
  return plan;
}
function initializeMiniRcSheet() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('Another setup is in progress');
  try {
    const plan = previewMiniRcSetup();
    if (plan.some(x=>x.action==='conflict')) throw new Error('Existing headers differ. No changes applied.');
    const ss = SpreadsheetApp.openById(MINI_RC_SHEET_ID);
    for (const item of plan) {
      if (item.action==='keep') continue;
      const sheet = ss.getSheetByName(item.name) || ss.insertSheet(item.name);
      const headers = MINI_RC_HEADERS[item.name];
      if (sheet.getMaxColumns()<headers.length) sheet.insertColumnsAfter(sheet.getMaxColumns(),headers.length-sheet.getMaxColumns());
      if(item.action==='add_video_header'){sheet.getRange(1,headers.length).setValue('Video_URL').setFontWeight('bold');continue;}
      sheet.getRange(1,1,1,headers.length).setValues([headers]).setFontWeight('bold').setBackground('#263548').setFontColor('#ffffff');
      sheet.setFrozenRows(1);
      sheet.autoResizeColumns(1,headers.length);
    }
    console.log('Setup finished: existing tabs preserved.');
  } finally {lock.releaseLock();}
}
