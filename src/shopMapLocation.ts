import type {ShopInfo} from './types';
export type ShopPoint=[number,number]; // [longitude, latitude]
export const MINI_RC_POINT:ShopPoint=[100.6342099,13.8799943];
const placeId='ChIJyZbEQL6C4jARchg9jAin6a4';

function pair(lat:string,lng:string):ShopPoint|null{
  const y=Number(lat),x=Number(lng);
  return Number.isFinite(y)&&Number.isFinite(x)&&Math.abs(y)<=90&&Math.abs(x)<=180?[x,y]:null;
}
function explicitPoint(url:string):ShopPoint|null{
  try{
    const u=new URL(url);
    for(const key of ['query','q','destination','ll']){
      const value=u.searchParams.get(key);
      const m=value?.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
      if(m)return pair(m[1],m[2]);
    }
    const m=decodeURIComponent(u.pathname+u.search).match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if(m)return pair(m[1],m[2]);
  }catch{}
  return null;
}
// Don't guess a new shop pin if the admin changes to an unrecognized address or place.
export function resolveShopPoint(location:ShopInfo['location']|undefined):ShopPoint|null{
  if(!location?.mapUrl)return MINI_RC_POINT;
  const explicit=explicitPoint(location.mapUrl);
  if(explicit)return explicit;
  try{
    const url=new URL(location.mapUrl);
    if(url.searchParams.get('query_place_id')===placeId||url.searchParams.get('destination_place_id')===placeId)return MINI_RC_POINT;
  }catch{}
  return explicitPoint(location.mapEmbed||'');
}
export function straightDistanceKm(a:ShopPoint,b:ShopPoint):number{
  const rad=Math.PI/180,dLat=(b[1]-a[1])*rad,dLon=(b[0]-a[0])*rad;
  const h=Math.sin(dLat/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(dLon/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
}
