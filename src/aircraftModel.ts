// A lightweight, dependency-free, perspective 3D mesh rendered onto Canvas 2D.
// Uses actual XYZ geometry, separate component transforms and face-depth sorting.
// Not a manufacturer CAD asset or a certified assembly.
export type Vec = [number, number, number];
export type Part = 'kit'|'motor'|'esc'|'battery'|'servo'|'receiver'|'prop';
type Face={vertices:Vec[]; color:Vec; center:Vec; normal:Vec};
export type Mesh={part:Part;offset:Vec;anchor:Vec;faces:Face[]};
const add=(a:Vec,b:Vec):Vec=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a:Vec,b:Vec):Vec=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a:Vec,n:number):Vec=>[a[0]*n,a[1]*n,a[2]*n];
const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:Vec,b:Vec):Vec=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a:Vec):Vec=>mul(a,1/(Math.hypot(...a)||1));
const colors={orange:[255,94,21],white:[233,238,242],black:[30,36,43],glass:[48,69,83],metal:[153,164,174],wood:[176,105,49],rubber:[28,31,34],gold:[216,160,68],red:[212,43,40],green:[42,110,69],blue:[33,87,170]} satisfies Record<string,Vec>;
const C=colors;
export function buildAircraft():Mesh[]{
 const meshes:Mesh[]=[];
 let m:Mesh;
 const group=(part:Part,offset:Vec,anchor:Vec)=>{m={part,offset,anchor,faces:[]};meshes.push(m)};
 const face=(vertices:Vec[],color:Vec)=>{
  const normal=norm(cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])));
  const center=mul(vertices.reduce((a,b)=>add(a,b),[0,0,0] as Vec),1/vertices.length);
  m.faces.push({vertices,color,center,normal});
 };
 const box=(x:number,y:number,z:number,w:number,h:number,l:number,color:Vec)=>{
  const v:Vec[]=[];for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1])v.push([x+i*w/2,y+j*h/2,z+k*l/2]);
  for(const ids of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])face(ids.map(i=>v[i]),color);
 };
 const lathe=(rings:number[][],seg:number,color:Vec|((j:number,t:number)=>Vec))=>{
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<seg;i++){
   const a=i/seg*Math.PI*2,b=(i+1)/seg*Math.PI*2;
   const p=(r:number[],t:number):Vec=>[r[1]*Math.cos(t),(r[3]||0)+r[2]*Math.sin(t),r[0]];
   face([p(rings[j],a),p(rings[j],b),p(rings[j+1],b),p(rings[j+1],a)],typeof color==='function'?color(j,(a+b)/2):color);
  }
 };
 const ellipse=(x:number,y:number,z:number,rx:number,ry:number,rz:number,color:Vec,seg=16,rows=8)=>{
  const p=(t:number,a:number):Vec=>[x+rx*Math.cos(t)*Math.cos(a),y+ry*Math.sin(t),z+rz*Math.cos(t)*Math.sin(a)];
  for(let j=0;j<rows;j++)for(let i=0;i<seg;i++){
   const a=i*2*Math.PI/seg,b=(i+1)*2*Math.PI/seg,t=-Math.PI/2+j*Math.PI/rows,u=t+Math.PI/rows;
   face([p(t,a),p(u,a),p(u,b),p(t,b)],color);
  }
 };
 const tube=(a:Vec,b:Vec,r:number,color:Vec,n=10)=>{
  const axis=norm(sub(b,a)),e=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),f=cross(axis,e);
  const offsets:Vec[]=[];for(let i=0;i<n;i++)offsets.push(add(mul(e,r*Math.cos(i*2*Math.PI/n)),mul(f,r*Math.sin(i*2*Math.PI/n))));
  for(let i=0;i<n;i++){const p=offsets[i],q=offsets[(i+1)%n];face([add(a,p),add(a,q),add(b,q),add(b,p)],color)}
  face(offsets.map(p=>add(a,p)),color);face(offsets.map(p=>add(b,p)).reverse(),color);
 };
 const wing=(sign:number,tail=false)=>{
  const stations=tail?[[.10,-1.52,-2.09,.09,.07],[.65,-1.67,-2.08,.11,.045],[.91,-1.80,-2.04,.11,.016]]:[[.25,.76,-.60,.01,.18],[.78,.66,-.57,.035,.16],[1.64,.43,-.54,.075,.095],[2.5,.25,-.47,.12,.066],[2.72,.13,-.40,.14,.023]];
  const t=[0,.09,.26,.46,.53,.74,.90,1];
  const p=(s:number[],n:number,top:boolean):Vec=>[sign*s[0],s[3]+Math.sin(n*Math.PI)*(top?s[4]:-.55*s[4]),s[1]+(s[2]-s[1])*n];
  for(let i=0;i<stations.length-1;i++)for(let j=0;j<t.length-1;j++){
   const a=stations[i],b=stations[i+1],u=t[j],v=t[j+1];
   const color=i===stations.length-2?C.orange:j===0?C.orange:j<3?C.white:j===3?C.black:j===4?C.white:C.orange;
   for(const top of [true,false])face([p(a,u,top),p(b,u,top),p(b,v,top),p(a,v,top)],color);
  }
  const tip=stations.at(-1)!;
  for(let j=0;j<t.length-1;j++)face([p(tip,t[j],true),p(tip,t[j+1],true),p(tip,t[j+1],false),p(tip,t[j],false)],C.orange);
 };
 // EXTRA NG-inspired orange/white/black airframe. The primary anchor remains on the fuselage.
 group('kit',[0,0,0],[0,.25,-.2]);
 lathe([[-2.45,.035,.055,.05],[-2.17,.14,.13,.04],[-1.52,.25,.23,.04],[-.75,.39,.36,.03],[.27,.45,.43,.01],[.99,.38,.36,.02],[1.47,.29,.30,0],[1.71,.085,.11,0]],28,(j,t)=>Math.sin(t)>.57?C.black:Math.sin(t)>.23?C.orange:Math.sin(t)>-.2?C.black:Math.sin(t)>-.65?C.white:C.orange);
 group('kit',[-1.21,.12,-.10],[-1.5,.12,0]);wing(-1);
 group('kit',[1.21,.12,-.10],[1.5,.12,0]);wing(1);
 group('kit',[-.65,.10,-.62],[-.5,.08,-1.85]);wing(-1,true);
 group('kit',[.65,.10,-.62],[.5,.08,-1.85]);wing(1,true);
 group('kit',[0,.90,-.32],[0,.52,-.32]);ellipse(0,.35,-.13,.34,.27,.80,C.glass,24,10);
 // Fin and rudder.
 group('kit',[0,.91,-.62],[0,.65,-1.90]);
 const fin:Vec[]=[[0,.04,-1.46],[0,.06,-2.42],[0,.83,-2.38],[0,.98,-2.05],[0,.55,-1.80]];
 for(const sign of [-1,1]){const a=fin.map(p=>[sign*.038,p[1],p[2]] as Vec);face([a[0],a[1],a[2]],C.black);face([a[0],a[2],a[3],a[4]],C.orange)}
 for(let i=0;i<fin.length;i++){const a=fin[i],b=fin[(i+1)%fin.length];face([[-.038,a[1],a[2]],[.038,a[1],a[2]],[.038,b[1],b[2]],[-.038,b[1],b[2]]],C.orange)}
 group('kit',[0,-.65,-.06],[0,-.6,.55]);
 for(const s of [-1,1]){tube([s*.17,-.18,.58],[s*.57,-.70,.65],.045,C.metal);ellipse(s*.57,-.73,.65,.12,.20,.20,C.rubber);ellipse(s*.62,-.73,.65,.038,.115,.115,C.metal);ellipse(s*.57,-.66,.64,.15,.12,.31,C.white)}
 tube([0,-.08,-2.25],[0,-.27,-2.36],.028,C.metal);ellipse(0,-.28,-2.37,.067,.105,.105,C.rubber);
 // Individually exploded store-product representations; interiors are schematic.
 group('motor',[0,.20,1.08],[0,.03,1.67]);lathe([[1.36,.18,.18],[1.43,.24,.24],[1.67,.24,.24],[1.76,.19,.19],[1.8,.10,.10]],24,(j,t)=>j===1?(Math.floor(t*8)%4===0?C.metal:C.blue):C.metal);
 tube([0,0,1.76],[0,0,2.01],.041,C.metal);
 group('esc',[-1.00,1.09,.73],[0,.03,.82]);box(0,.04,.83,.31,.14,.54,C.black);for(let i=0;i<8;i++)box(0,.12,.62+i*.055,.29,.028,.024,C.metal);for(let i=0;i<3;i++)tube([-.10+i*.10,.02,1.08],[-.14+i*.14,.03,1.31],.022,i===0?C.red:i===1?C.gold:C.black);
 group('battery',[.64,1.31,.13],[0,.04,.18]);box(0,.035,.18,.45,.24,.89,C.white);for(const z of [-.14,.48])box(0,.035,z,.46,.25,.11,C.black);box(0,.16,.18,.26,.016,.48,C.blue);tube([.10,.03,.64],[.17,.12,.82],.027,C.red);tube([-.10,.03,.64],[-.17,.11,.82],.027,C.black);box(0,.12,.85,.18,.11,.15,C.gold);
 group('receiver',[1.08,1.02,-.85],[0,.02,-.49]);box(0,.01,-.50,.34,.12,.29,C.black);box(0,.078,-.49,.27,.015,.22,C.green);for(let i=0;i<10;i++)box(-.12+i*.026,.087,-.61,.012,.012,.06,C.gold);tube([-.10,.04,-.62],[-.35,.38,-.79],.013,C.black);tube([.13,.04,-.61],[.36,.32,-.75],.013,C.black);
 group('servo',[1.75,-.62,-.45],[.87,.03,-.24]);box(.87,.02,-.24,.25,.27,.35,C.black);box(.87,.14,-.24,.26,.055,.36,C.metal);box(.87,.18,-.24,.34,.035,.09,C.black);tube([.87,.18,-.12],[.87,.22,-.12],.065,C.metal);box(.87,.24,-.12,.27,.025,.045,C.white);
 group('prop',[0,.0,1.99],[0,0,2.09]);
 for(const s of [-1,1]){const stations=[[0,.085,.02],[.26,.13,.04],[.52,.11,.08],[.76,.067,.10],[.86,.026,.11]];for(let i=0;i<stations.length-1;i++){const a=stations[i],b=stations[i+1],p=(k:number[],e:number,t:number):Vec=>[s*(k[2]+e*k[1]),s*k[0],1.97+t*(.035-.014*k[0])];face([p(a,-1,1),p(b,-1,1),p(b,1,1),p(a,1,1)],C.wood);face([p(a,1,-1),p(b,1,-1),p(b,-1,-1),p(a,-1,-1)],C.wood);face([p(a,-1,1),p(a,-1,-1),p(b,-1,-1),p(b,-1,1)],C.wood);face([p(a,1,1),p(b,1,1),p(b,1,-1),p(a,1,-1)],C.wood)}}
 ellipse(0,0,2.08,.14,.14,.22,C.orange,20,10);
 return meshes;
}
export type AnchorMap=Partial<Record<Part,[number,number]>>;
export type FlightCamera={target:Vec;zoom:number;blend:number;focus:Part|null};
export function partTarget(meshes:Mesh[],part:Part|null,amount:number):Vec{const m=meshes.find(x=>x.part===part);return m?add(m.anchor,mul(m.offset,amount)):[0,0,0]}
export const meshSlot=(m:Mesh,index:number)=>m.part==='kit'?['fuselage','wing-left','wing-right','tail-left','tail-right','canopy','fin','landing-gear'][index]||'airframe-'+index:m.part;
export function drawAircraft(ctx:CanvasRenderingContext2D,meshes:Mesh[],w:number,h:number,amount:number,yaw:number,pitch:number,selected:Part|null,camera:FlightCamera={target:[0,0,0],zoom:1,blend:0,focus:null}):AnchorMap{
 const forward:Vec=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
 const right:Vec=[Math.cos(yaw),0,-Math.sin(yaw)],up=cross(forward,right);
 const focal=(w>700?9.7:9)*Math.min(w/(6.4+amount*2),h/(4.9+amount*1.15)),dist=10.0;
 const project=(p:Vec):[number,number]=>{const pos=sub(p,camera.target);const f=focal*camera.zoom/(dist-dot(pos,forward));return [w/2+dot(pos,right)*f,h*.53-dot(pos,up)*f]};
 const light=norm(add(mul(right,-.6),add(mul(up,.9),mul(forward,.65))));
 const faces:{points:[number,number][];depth:number;color:string;alpha:number}[]=[],anchors:AnchorMap={};
 for(const m of meshes){
  // Internal parts are hidden in the assembled airframe, avoiding bleed-through.
  if(!['kit','prop'].includes(m.part)&&amount<.035)continue;
  const off=mul(m.offset,amount);
  if(!anchors[m.part])anchors[m.part]=project(add(m.anchor,off));
  for(const f of m.faces){
   const normal=dot(f.normal,forward)<0?mul(f.normal,-1):f.normal;
   const brightness=.64+.50*Math.max(0,dot(normal,light));
   const spec=Math.pow(Math.max(0,dot(normal,norm(add(light,forward)))),19)*32;
   const highlight=selected===m.part&&amount>.2?12:0;
   const color=f.color.map((c,i)=>Math.min(255,Math.round(c*brightness+spec+(i===0?highlight:0))));
   faces.push({points:f.vertices.map(p=>project(add(p,off))),depth:dot(add(f.center,off),forward),color:'rgb('+color.join(',')+')',alpha:camera.focus&&m.part!==camera.focus?1-.87*camera.blend:1});
  }
 }
 ctx.clearRect(0,0,w,h);
 ctx.save();const shadow=ctx.createRadialGradient(w*.5,h*.79,0,w*.5,h*.79,Math.min(w,h)*.29);shadow.addColorStop(0,'rgba(0,0,0,.43)');shadow.addColorStop(1,'rgba(0,0,0,0)');ctx.translate(w*.5,h*.79);ctx.scale(1.65,.28);ctx.translate(-w*.5,-h*.79);ctx.fillStyle=shadow;ctx.fillRect(0,0,w,h);ctx.restore();
 faces.sort((a,b)=>a.depth-b.depth);
 for(const f of faces){ctx.globalAlpha=f.alpha;ctx.beginPath();ctx.moveTo(...f.points[0]);for(let i=1;i<f.points.length;i++)ctx.lineTo(...f.points[i]);ctx.closePath();ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle=f.color;ctx.lineWidth=.45;ctx.stroke()}
 ctx.globalAlpha=1;
 return anchors;
}
