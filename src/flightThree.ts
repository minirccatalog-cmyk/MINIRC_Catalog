import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {meshSlot,type AnchorMap,type FlightCamera,type Mesh,type Part} from './aircraftModel';

type Asset={path:string;rotation?:[number,number,number];scale?:number;position?:[number,number,number]};
type Entry={mesh:Mesh;slot:string;group:THREE.Group;fallback:THREE.Mesh;asset:THREE.Object3D|null;materials:THREE.Material[];anchor:THREE.Vector3};
export type FlightRenderer={
 resize:(w:number,h:number,dpr:number)=>void;
 draw:(amount:number,yaw:number,pitch:number,selected:Part|null,view:FlightCamera)=>AnchorMap;
 dispose:()=>void;
};
function release(object:THREE.Object3D){
 const materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
 object.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)}});
 for(const m of materials){for(const v of Object.values(m))if(v instanceof THREE.Texture)textures.add(v);m.dispose()}
 textures.forEach(t=>t.dispose());
}
function geometryFor(m:Mesh){
 const pos:number[]=[],normal:number[]=[],color:number[]=[];
 for(const f of m.faces){
  const c=new THREE.Color().setRGB(...f.color.map(x=>x/255) as [number,number,number],THREE.SRGBColorSpace);
  for(let i=1;i<f.vertices.length-1;i++)for(const j of [0,i,i+1]){
   pos.push(...f.vertices[j]);normal.push(...f.normal);color.push(c.r,c.g,c.b);
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
 geometry.computeBoundingBox();
 return geometry;
}
export function createFlightRenderer(canvas:HTMLCanvasElement,model:Mesh[],onAssetChange:()=>void,onFailure:()=>void):FlightRenderer{
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.30;
 renderer.setClearColor(0x000000,0);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,1,.05,60);
 const entries:Entry[]=[];
 const hemi=new THREE.HemisphereLight(0xf1f8ff,0x8e9aac,2.1);scene.add(hemi);
 const key=new THREE.DirectionalLight(0xfff4df,3.2);key.position.set(-5,8,6);scene.add(key);
 const rim=new THREE.DirectionalLight(0xc0e1ff,2.1);rim.position.set(5,4,-7);scene.add(rim);
 let pmrem:THREE.PMREMGenerator|null=null,env:THREE.WebGLRenderTarget|null=null;
 try{pmrem=new THREE.PMREMGenerator(renderer);const room=new RoomEnvironment();env=pmrem.fromScene(room,.05);scene.environment=env.texture;room.dispose()}catch{/* lighting remains functional */}
 for(let i=0;i<model.length;i++){
  const m=model[i],group=new THREE.Group(),geo=geometryFor(m);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:m.part==='motor'?.32:m.part==='kit'?.34:.55,metalness:m.part==='motor'?.68:m.part==='kit'?.15:.21});
  const fallback=new THREE.Mesh(geo,material);group.add(fallback);scene.add(group);
  entries.push({mesh:m,slot:meshSlot(m,i),group,fallback,asset:null,materials:[material],anchor:new THREE.Vector3(...m.anchor)});
 }
 let width=0,height=0,alive=true,pixelRatio=1;
 // Only load exact local, manifest-authorized models. Missing or failed assets always retain procedural slots.
 const loader=new GLTFLoader();
 const controller=new AbortController();
 void fetch('/models/rc-flight/manifest.json',{signal:controller.signal}).then(r=>r.ok?r.json():null).then((manifest:{assets?:Record<string,Asset>}|null)=>{
  if(!alive||!manifest?.assets)return;
  for(const entry of entries){
   const config=manifest.assets[entry.slot];
   if(!config||typeof config.path!=='string'||!config.path.startsWith('/models/rc-flight/')||!config.path.endsWith('.glb'))continue;
   loader.load(config.path,gltf=>{
    if(!alive){release(gltf.scene);return}
    const raw=gltf.scene;
    raw.updateMatrixWorld(true);
    if(config.rotation)raw.rotation.set(...config.rotation);
    raw.updateMatrixWorld(true);
    const from=new THREE.Box3().setFromObject(raw),to=entry.fallback.geometry.boundingBox;
    if(from.isEmpty()||!to){release(raw);return}
    const a=from.getSize(new THREE.Vector3()),b=to.getSize(new THREE.Vector3()),size=Math.max(a.x,a.y,a.z);
    if(!Number.isFinite(size)||size<=0){release(raw);return}
    const scale=Math.max(b.x,b.y,b.z)/size*(config.scale??1);
    if(!Number.isFinite(scale)||scale<=0){release(raw);return}
    // Center and size each slot to the original assembly; explicit corrections remain optional.
    const normalized=new THREE.Group();normalized.add(raw);
    const center=from.getCenter(new THREE.Vector3()),target=to.getCenter(new THREE.Vector3());
    normalized.scale.setScalar(scale);normalized.position.copy(target).sub(center.multiplyScalar(scale));
    if(config.position)normalized.position.add(new THREE.Vector3(...config.position));
    entry.materials=[];
    raw.traverse(o=>{if(o instanceof THREE.Mesh){const clone=(m:THREE.Material)=>{const mat=m.clone();mat.userData.baseOpacity=mat.opacity;mat.userData.baseTransparent=mat.transparent;entry.materials.push(mat);return mat};o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material)}});
    entry.group.add(normalized);entry.asset=normalized;entry.fallback.visible=false;
    onAssetChange();
   },undefined,()=>{/* keep slot fallback */});
  }
 }).catch(()=>{});
 const lost=(e:Event)=>{e.preventDefault();onFailure()};canvas.addEventListener('webglcontextlost',lost);
 return {
  resize(w,h,dpr){if(width===w&&height===h&&pixelRatio===dpr)return;width=w;height=h;pixelRatio=dpr;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix()},
  draw(amount,yaw,pitch,selected,view){
   const anchors:AnchorMap={};
   const target=new THREE.Vector3(...view.target);
   const direction=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
   camera.position.copy(target).addScaledVector(direction,10);camera.lookAt(target);
   const focal=(width>700?9.7:9)*Math.min(width/(6.4+amount*2),height/(4.9+amount*1.15));
   camera.zoom=(focal*2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/Math.max(1,height))*view.zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();
   for(const e of entries){
    const m=e.mesh;
    e.group.position.set(...m.offset).multiplyScalar(amount);
    e.group.visible=amount>=.035||m.part==='kit'||m.part==='prop';
    if(!e.group.visible)continue;
    const fade=view.focus&&m.part!==view.focus?1-.87*view.blend:1;
    e.group.visible=fade>.15;
    e.group.renderOrder=view.focus===m.part?1:0;
    for(const mat of e.materials){const opacity=(mat.userData.baseOpacity??1)*fade;const transparent=opacity<.999||!!mat.userData.baseTransparent;mat.opacity=opacity;if(mat.transparent!==transparent){mat.transparent=transparent;mat.needsUpdate=true}mat.depthWrite=fade>.95}
    if(!e.asset){const mat=e.fallback.material as THREE.MeshStandardMaterial;mat.emissive.setHex(selected===m.part&&amount>.2?0x321308:0x000000);mat.emissiveIntensity=.35}
    if(!anchors[m.part]){const p=e.anchor.clone().add(e.group.position).project(camera);anchors[m.part]=[(p.x+1)*width/2,(1-p.y)*height/2]}
   }
   renderer.render(scene,camera);
   return anchors;
  },
  dispose(){alive=false;controller.abort();canvas.removeEventListener('webglcontextlost',lost);for(const e of entries){release(e.group);scene.remove(e.group)}env?.dispose();pmrem?.dispose();renderer.dispose()}
 };
}
