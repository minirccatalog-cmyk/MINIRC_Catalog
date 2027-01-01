// Passenger-car directions for the MINI RC store. Geoapify key stays on the server.
const STORE=[100.6342099,13.8799943];
const validPoint=p=>Array.isArray(p)&&p.length===2&&typeof p[0]==='number'&&typeof p[1]==='number'&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const validLine=line=>Array.isArray(line)&&line.length>=2&&line.every(validPoint);
function routeResult(data){
 const f=data?.features?.[0],g=f?.geometry,props=f?.properties;
 if(!g||!props||!Number.isFinite(props.distance)||props.distance<0||!Number.isFinite(props.time)||props.time<0)return null;
 const valid=g.type==='LineString'?validLine(g.coordinates):g.type==='MultiLineString'&&Array.isArray(g.coordinates)&&g.coordinates.length>0&&g.coordinates.every(validLine);
 if(!valid)return null;
 return {geometry:{type:g.type,coordinates:g.coordinates},distanceM:props.distance,durationS:props.time};
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'method_not_allowed'})}
 let body=req.body;
 if(typeof body==='string'){try{body=JSON.parse(body)}catch{return res.status(400).json({error:'invalid_request'})}}
 const {origin,destination}=body||{};
 // The map is a shop-specific route, not an arbitrary multi-purpose routing endpoint.
 if(!validPoint(origin)||!validPoint(destination)||Math.abs(destination[0]-STORE[0])>0.00001||Math.abs(destination[1]-STORE[1])>0.00001)return res.status(400).json({error:'invalid_location'});
 const key=process.env.GEOAPIFY_API_KEY;
 if(!key)return res.status(503).json({error:'routing_not_configured'});
 try{
  const params=new URLSearchParams({waypoints:origin[1]+','+origin[0]+'|'+STORE[1]+','+STORE[0],mode:'drive',format:'geojson',units:'metric',apiKey:key});
  const provider=await fetch('https://api.geoapify.com/v1/routing?'+params,{signal:AbortSignal.timeout(12000),cache:'no-store'});
  if(!provider.ok)return res.status(provider.status===429?429:502).json({error:'route_unavailable'});
  const route=routeResult(await provider.json());
  if(!route)return res.status(422).json({error:'no_route'});
  return res.status(200).json(route);
 }catch{return res.status(502).json({error:'route_unavailable'})}
}
