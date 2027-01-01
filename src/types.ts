export type Lang='th'|'en';
export type Localized={th:string;en:string};
export type Product={id:string;sku:string;name:Localized;description:Localized;category:string;brand:string;price:number|null;currency:string;availability:string;videoUrl?:string;specs:{label:Localized;value:Localized}[];images:{url:string;thumb?:string;alt?:Localized}[];demoTile?:number};
export type Category={id:string;name:Localized;parent?:string|null};
export type Catalog={revision:number;products:Product[];categories:Category[];demo?:boolean};
export type SiteSettings={heroImageKey?:string;heroImageUrl:string;heroTitle:Localized;heroSubtitle:Localized;updatedAt?:string};
export type BoardPost={id:string;kind:'announcement'|'new_arrival'|'promo'|'video'|'tutorial'|'technical';title:Localized;body:Localized;imageUrl?:string;imageThumb?:string;mediaUrl?:string;linkSku?:string;expiresAt?:string;pinned?:boolean;status?:'draft'|'published';createdAt?:string;updatedAt?:string};
export type ShopDownload={name:string;kind:'simulator'|'manual';provider:string;url:string;description:Localized};
export type ShopCombo={id:string;name:string;parts:Localized[];searchTerms:string[]};
export type ShopInfo={
  contact:{lineId:string;lineUrl:string;facebookName:string;facebookUrl:string;phonePrimary:string;phoneBackup:string};
  hours:{weekdays:Localized;saturday:Localized;sunday:Localized;note:Localized};
  location:{shopName:string;address:Localized;mapUrl:string;directionsUrl:string;mapEmbed:string;note:Localized};
  downloads:ShopDownload[];
  combos:ShopCombo[];
  dataSourceMode?:'auto'|'d1'|'sheet';
};
export type BoardData={site:SiteSettings;shopInfo?:ShopInfo;posts:BoardPost[]};
