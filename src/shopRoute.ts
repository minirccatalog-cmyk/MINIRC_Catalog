import type {LineString,MultiLineString} from 'geojson';
import type {ShopPoint} from './shopMapLocation';
export type ShopRoute={geometry:LineString|MultiLineString;distanceM:number;durationS:number};
export async function requestShopRoute(origin:ShopPoint,destination:ShopPoint,signal:AbortSignal):Promise<ShopRoute>{
 const response=await fetch('/api/shop-route',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({origin,destination}),signal,cache:'no-store'});
 if(!response.ok)throw new Error('route_unavailable');
 return await response.json() as ShopRoute;
}
export function routeBounds(route:ShopRoute,origin:ShopPoint,destination:ShopPoint):[ShopPoint,ShopPoint]{
 let west=Math.min(origin[0],destination[0]),east=Math.max(origin[0],destination[0]),south=Math.min(origin[1],destination[1]),north=Math.max(origin[1],destination[1]);
 const lines=route.geometry.type==='LineString'?[route.geometry.coordinates]:route.geometry.coordinates;
 for(const line of lines)for(const p of line){west=Math.min(west,p[0]);east=Math.max(east,p[0]);south=Math.min(south,p[1]);north=Math.max(north,p[1])}
 return [[west,south],[east,north]];
}
