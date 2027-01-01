import type {Catalog,Localized,Product} from './types';
export type Snapshot=Catalog&{schemaVersion:1;total:number;brands:string[];categoryBrands:Record<string,string[]>;source?:string};
type Params={q:string;category:string;brand:string;stock:boolean;video:boolean;max:string;sort:string;spec:string;lang:'th'|'en';page:number};
let pending:Promise<Snapshot|null>|null=null, checked=0;
let resolved:Snapshot|null=null;
export function getCachedCatalogSnapshot(){return Date.now()-checked<300000?resolved:null}
export function loadCatalogSnapshot(force=false):Promise<Snapshot|null>{
 if(import.meta.env.DEV)return Promise.resolve(null);
 if(!force&&pending&&Date.now()-checked<300000)return pending;
 checked=Date.now();
 resolved=null;
 const task=(async()=>{try{
  for(const path of ['/api/snapshot/catalog.json','/catalog-snapshot.json']){
   try{const r=await fetch(path,{cache:'no-cache',signal:AbortSignal.timeout(8000)});
   if(!r.ok)continue;
   const s=await r.json();
   if(path==='/catalog-snapshot.json'&&(!Number.isFinite(Date.parse(s.verifiedAt))||Date.now()-Date.parse(s.verifiedAt)>24*3600000))continue;
   if(s.schemaVersion!==1||!Array.isArray(s.products)||!Array.isArray(s.categories)||s.total!==s.products.length||!Array.isArray(s.brands)||!s.categoryBrands)continue;
   return s as Snapshot;}catch{}
  }
  return null;
 }catch{return null}})();
 pending=task;void task.then(s=>{if(pending===task)resolved=s});return task;
}
type Selection={snapshot:Snapshot;key:string;items:Product[];facets:{label:Localized;values:Localized[]}[]};
let selection:Selection|null=null;
export function snapshotPage(s:Snapshot,p:Params,pageSize:number){
 const key=JSON.stringify([p.q,p.category,p.brand,p.stock,p.video,p.max,p.sort,p.spec,p.lang]);
 if(selection?.snapshot!==s||selection.key!==key){
 const q=p.q.trim().toLowerCase(),max=p.max.trim()===''?null:Number(p.max),cats=new Map(s.categories.map(c=>[c.id,c.parent]));
 const [label,value]=p.spec.split('|||');
 const items=s.products.filter(x=>(!p.category||x.category===p.category||cats.get(x.category)===p.category)&&(!p.brand||x.brand===p.brand)&&(!p.stock||x.availability==='in_stock')&&(!p.video||!!x.videoUrl?.trim())&&(max===null||(x.price!==null&&x.price<=max))&&(!label||!value||x.specs.some(z=>z.label.en===label&&z.value.en===value))&&(!q||[x.name.th,x.name.en,x.sku,x.brand,...x.specs.flatMap(z=>[z.value.th,z.value.en])].some(t=>t.toLowerCase().includes(q))));
 const byId=(a:Product,b:Product)=>a.id<b.id?-1:a.id>b.id?1:0;
 if(p.sort==='price-asc')items.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity)||byId(a,b));
 if(p.sort==='price-desc')items.sort((a,b)=>(b.price??-Infinity)-(a.price??-Infinity)||byId(a,b));
 if(p.sort==='name')items.sort((a,b)=>a.name[p.lang].localeCompare(b.name[p.lang],p.lang)||byId(a,b));
 const facets=new Map<string,{label:Localized;values:Localized[]}>();
 if(p.category)for(const x of s.products){if(x.category!==p.category&&cats.get(x.category)!==p.category)continue;for(const z of x.specs){let f=facets.get(z.label.en);if(!f){f={label:z.label,values:[]};facets.set(z.label.en,f)}if(!f.values.some(v=>v.en===z.value.en))f.values.push(z.value)}}
 selection={snapshot:s,key,items,facets:[...facets.values()]};
 }
 const {items,facets}=selection;
 return {revision:s.revision,total:items.length,categories:s.categories,brands:s.brands,categoryBrands:s.categoryBrands,facets,products:items.slice((p.page-1)*pageSize,p.page*pageSize),source:'snapshot',pageSize};
}
