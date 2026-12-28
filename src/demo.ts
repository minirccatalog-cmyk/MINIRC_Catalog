import type {BoardData,Catalog,Product} from './types';
const labels=(th:string,en:string)=>({th,en});
const categories=[
['aircraft','เครื่องบิน','Aircraft'],['motor','มอเตอร์','Motors'],['propeller','ใบพัด','Propellers'],['servo','เซอร์โว','Servos'],['radio','รีโมทและรีซีฟเวอร์','Radio & Receiver'],['battery','แบตเตอรี่','Batteries'],['esc','สปีดคอนโทรล','ESC'],['cars','รถบังคับ','RC Cars'],['fpv','โดรนและ FPV','Drone & FPV'],['boats','เรือบังคับ','RC Boats'],['helicopter','เฮลิคอปเตอร์','Helicopters'],['charger','เครื่องชาร์จ','Chargers'],['accessories','อะไหล่และอุปกรณ์','Accessories']
].map(([id,th,en])=>({id,name:labels(th,en)}));
const p=(id:string,sku:string,th:string,en:string,category:string,price:number,brand:string,tile:number,descTh:string,descEn:string,specs:[string,string,string,string][],availability='in_stock'):Product=>({id,sku,name:labels(th,en),description:labels(descTh,descEn),category,price,currency:'THB',brand,availability,specs:specs.map(([t,e,v,w])=>({label:labels(t,e),value:labels(v,w)})),images:[],demoTile:tile});
export const demo:Catalog={revision:0,demo:true,categories,products:[
p('d1','DEMO-M2212','มอเตอร์บรัชเลส 2212 980KV','Brushless Motor 2212 980KV','motor',490,'MINI RC Demo',0,'มอเตอร์สำหรับเครื่องบินบังคับขนาดเล็ก ข้อมูลตัวอย่าง','Example brushless motor for small RC aircraft.',[['ค่า KV','KV rating','980 KV','980 KV'],['แรงดัน','Voltage','2–3S','2–3S']]),
p('d2','DEMO-P1047','ใบพัด 10 × 4.7 (คู่)','Propeller 10 × 4.7 (Pair)','propeller',120,'MINI RC Demo',1,'ใบพัดสองใบสำหรับเครื่องบิน RC','Example two-blade propeller set.',[['เส้นผ่านศูนย์กลาง','Diameter','10 นิ้ว','10 in'],['Pitch','Pitch','4.7 นิ้ว','4.7 in']]),
p('d3','DEMO-SMG12','ไมโครเซอร์โว MG12 เฟืองโลหะ','Micro Servo MG12 Metal Gear','servo',320,'MINI RC Demo',2,'ไมโครเซอร์โวพร้อมเฟืองโลหะ','Example micro servo with metal gears.',[['ชนิดเฟือง','Gear','โลหะ','Metal'],['แรงดัน','Voltage','4.8–6V','4.8–6V']]),
p('d4','DEMO-RC6','รีโมทบังคับ RC6 6 ช่อง','RC6 6-Channel Transmitter','radio',2490,'MINI RC Demo',3,'เครื่องส่งสัญญาณสำหรับโมเดลบังคับ','Example radio transmitter.',[['จำนวนช่อง','Channels','6','6'],['ความถี่','Frequency','2.4 GHz','2.4 GHz']]),
p('d5','DEMO-L2200','แบตเตอรี่ LiPo 3S 2200mAh','LiPo 3S 2200mAh 35C','battery',850,'MINI RC Demo',4,'แบตเตอรี่สำหรับงาน RC','Example RC battery.',[['ความจุ','Capacity','2200 mAh','2200 mAh'],['แรงดัน','Voltage','11.1V','11.1V']]),
p('d6','DEMO-F800','เครื่องบินโฟมฝึกบิน FX-800','FX-800 Foam Trainer Airplane','aircraft',1690,'MINI RC Demo',5,'โมเดลเครื่องบินฝึกบิน','Example foam trainer aircraft.',[['ช่วงปีก','Wingspan','800 มม.','800 mm'],['วัสดุ','Material','โฟม','Foam']]),
p('d7','DEMO-E40','สปีดคอนโทรล 40A Brushless','40A Brushless ESC','esc',590,'MINI RC Demo',6,'ตัวอย่างสปีดคอนโทรลมอเตอร์','Example electronic speed controller.',[['กระแส','Current','40A','40A'],['แรงดัน','Voltage','2–4S','2–4S']]),
p('d8','DEMO-X4','รถบังคับออฟโรด 4WD','4WD Off-Road RC Truck','cars',3290,'MINI RC Demo',7,'ตัวอย่างโมเดลรถบังคับ','Example off-road truck.',[['ระบบขับเคลื่อน','Drive','4WD','4WD'],['มาตราส่วน','Scale','1:16','1:16']], 'out_of_stock'),
p('d9','DEMO-Q5','โดรน FPV ขนาด 5 นิ้ว','5-inch FPV Quadcopter','fpv',4590,'MINI RC Demo',8,'ตัวอย่างโดรนสำหรับบิน FPV','Example FPV quadcopter.',[['ขนาด','Size','5 นิ้ว','5 in'],['เฟรม','Frame','คาร์บอน','Carbon']],'preorder')
]};

export const defaultSite:BoardData['site']={
  heroImageUrl:'/hero-banner.jpg',
  heroTitle:{th:'MINI RC',en:'MINI RC'},
  heroSubtitle:{th:'แคตตาล็อกอุปกรณ์ RC คุณภาพ พร้อมให้คำปรึกษาและสั่งซื้อผ่าน LINE',en:'RC Parts & Models Catalogue — Direct Inquiry via LINE'},
};

export const demoBoard:BoardData={
  site:defaultSite,
  posts:[
    {
      id:'demo-post-1',
      kind:'announcement',
      title:labels('ยินดีต้อนรับสู่แคตตาล็อก MINI RC โฉมใหม่','Welcome to the new MINI RC Catalogue'),
      body:labels('ดูรายการสินค้า ราคา และสเปกได้ทันที กดปุ่ม "แคปภาพส่ง LINE" ในหน้ารายละเอียดสินค้า เพื่อบันทึกภาพสรุปส่งสอบถามทางร้านได้เลยครับ','Browse specs and prices anytime. Tap "Capture for LINE" on any product page to save or share a clean summary card with our shop.'),
      pinned:true,
      status:'published',
      updatedAt:'2026-12-28T10:00:00.000Z',
    },
    {
      id:'demo-post-2',
      kind:'new_arrival',
      title:labels('สินค้าเข้าใหม่: มอเตอร์บรัชเลส 2212 980KV','New Arrival: Brushless Motor 2212 980KV'),
      body:labels('เหมาะสำหรับเครื่องบินโฟมฝึกบินและโปรเจกต์ RC ขนาดกลาง รองรับแบตเตอรี่ 2–3S พร้อมจำหน่ายแล้ว','Great for foam trainers and mid-size RC builds. Supports 2–3S LiPo. Now in stock.'),
      linkSku:'DEMO-M2212',
      pinned:false,
      status:'published',
      updatedAt:'2026-12-27T09:00:00.000Z',
    },
    {
      id:'demo-post-3',
      kind:'promo',
      title:labels('เปิดรับจองโดรน FPV ขนาด 5 นิ้ว ล็อตใหม่','Preorder Open: 5-inch FPV Quadcopter'),
      body:labels('เฟรมคาร์บอน แข็งแรง ทนทาน สนใจสอบถามรายละเอียดและคิวจัดส่งผ่าน LINE @MINIRC1','Carbon frame build. Contact us on LINE @MINIRC1 for delivery schedule and setup advice.'),
      linkSku:'DEMO-Q5',
      pinned:false,
      status:'published',
      updatedAt:'2026-12-26T08:00:00.000Z',
    },
  ],
};
