import type {Localized} from './types';

export const SHOP_MAP_URL='https://www.google.com/maps/search/?api=1&query=Mini%20RC%20Shop%20Supalai%20Prima%20Villa%20Phaholyothin%2050&query_place_id=ChIJyZbEQL6C4jARchg9jAin6a4';
export const SHOP_DIRECTIONS_URL='https://www.google.com/maps/dir/?api=1&destination=Mini%20RC%20Shop%20Supalai%20Prima%20Villa%20Phaholyothin%2050&destination_place_id=ChIJyZbEQL6C4jARchg9jAin6a4';
export const SHOP_MAP_EMBED='https://maps.google.com/maps?q=Mini%20RC%20Shop%20Supalai%20Prima%20Villa%20Phaholyothin%2050%20Bangkok&t=&z=16&ie=UTF8&iwloc=&output=embed';
export const SHOP_ADDRESS:Localized={th:'หมู่บ้านศุภาลัย พรีม่า วิลล่า ถนนเทพรักษ์ แขวงท่าแร้ง เขตบางเขน กรุงเทพฯ',en:'Supalai Prima Villa, Thepharak Road, Tha Raeng, Bang Khen, Bangkok'};

type Resource={name:string;kind:'simulator'|'manual';description:Localized;url:string;provider:string};
export const downloads:Resource[]=[
 {name:'REFLEX XTR²',kind:'simulator',description:{th:'โปรแกรมจำลองการบิน RC และรุ่นทดลองจากผู้พัฒนา',en:'RC flight simulator and official trial'},url:'https://www.reflex-sim.net/download-en',provider:'REFLEX'},
 {name:'RealFlight',kind:'simulator',description:{th:'โปรแกรมจำลองการบินและข้อมูลช่องทางรับซอฟต์แวร์จากผู้จัดจำหน่ายทางการ',en:'Simulator and official software options from Horizon Hobby'},url:'https://www.horizonhobby.com/realflight/simulators/',provider:'Horizon Hobby'},
 {name:'aerofly RC',kind:'simulator',description:{th:'ข้อมูลและช่องทางรับโปรแกรมจำลองการบินอย่างเป็นทางการ',en:'Official simulator information and purchase options'},url:'https://www.aeroflyrc.com/',provider:'aerofly'},
 {name:'Flysky FS-i6X',kind:'manual',description:{th:'คู่มือ คู่มือเริ่มต้น และไฟล์จากผู้ผลิตสำหรับ FS-i6X',en:'User manual, quick start and resources for FS-i6X'},url:'https://www.flysky-cn.com/i6x-xiazai-1',provider:'Flysky'},
 {name:'Flysky FS-i6',kind:'manual',description:{th:'คู่มือและไฟล์จากผู้ผลิตสำหรับ FS-i6',en:'Official manuals and resources for FS-i6'},url:'https://www.flysky-cn.com/i6-xiazai',provider:'Flysky'}
];

type Combo={id:string;name:string;parts:Localized[];searchTerms:string[]};
export const combos:Combo[]=[
 {id:'sunny-1450',name:'SunnySky X2203 KV1450',parts:[{th:'มอเตอร์ SunnySky X2203 KV1450',en:'SunnySky X2203 KV1450 motor'},{th:'ESC 15A',en:'15A ESC'}],searchTerms:['X2203','ESC']},
 {id:'sunny-1620',name:'SunnySky X2203 KV1620',parts:[{th:'มอเตอร์ SunnySky X2203 KV1620',en:'SunnySky X2203 KV1620 motor'},{th:'ESC 15A',en:'15A ESC'}],searchTerms:['X2203','ESC']}
];
