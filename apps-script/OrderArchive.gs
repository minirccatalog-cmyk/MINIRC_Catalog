function orderArchiveSheet_(){
 const properties=PROPS();
 let id=properties.getProperty('ORDER_ARCHIVE_SHEET_ID');
 if(!id){
  const book=SpreadsheetApp.create('MINI RC — Order Archive');
  id=book.getId();
  properties.setProperty('ORDER_ARCHIVE_SHEET_ID',id);
 }
 const book=SpreadsheetApp.openById(id);
 let sheet=book.getSheetByName('Orders');
 if(!sheet)sheet=book.insertSheet('Orders');
 if(!sheet.getLastRow())sheet.appendRow(['Order ID','Status','Updated','Total (THB)','Thailand Post','Order JSON']);
 return sheet;
}
function exportOrders_(){
 const response=api_('/api/internal/mirror/orders-export',{});
 if(!response.orders.length){api_('/api/internal/mirror/orders-ack',{orders:[]});return {count:0}}
 const sheet=orderArchiveSheet_();
 const existing=new Map((sheet.getLastRow()>1?sheet.getRange(2,1,sheet.getLastRow()-1,1).getValues():[]).map((row,index)=>[row[0],index+2]));
 for(const order of response.orders){
  const values=[literal_(order.id),literal_(order.status),new Date(order.updatedAt),order.total/100,literal_(order.tracking||''),literal_(JSON.stringify(order))];
  const index=existing.get(order.id);
  if(index)sheet.getRange(index,1,1,values.length).setValues([values]);
  else sheet.appendRow(values);
 }
 SpreadsheetApp.flush();
 api_('/api/internal/mirror/orders-ack',{orders:response.orders.map(order=>({id:order.id,version:order.version}))});
 return {count:response.orders.length};
}
function adminOrderHistory(){
 assertOwner_();
 const id=PROPS().getProperty('ORDER_ARCHIVE_SHEET_ID');
 return {url:id?'https://docs.google.com/spreadsheets/d/'+id+'/edit':null};
}

function adminOrderSync(){
 assertOwner_();
 return runMirror_(()=>exportOrders_());
}
