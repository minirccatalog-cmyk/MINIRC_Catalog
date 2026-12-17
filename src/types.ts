export type Lang='th'|'en';
export type Localized={th:string;en:string};
export type Product={id:string;sku:string;name:Localized;description:Localized;category:string;brand:string;price:number|null;currency:string;availability:string;specs:{label:Localized;value:Localized}[];images:{url:string;thumb?:string;alt?:Localized}[];demoTile?:number};
export type Category={id:string;name:Localized;parent?:string|null};
export type Catalog={revision:number;products:Product[];categories:Category[];demo?:boolean};
