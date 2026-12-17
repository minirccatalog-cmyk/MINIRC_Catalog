# Proposed Google Sheets schema
Existing spreadsheet: MINIRC_Catalog_DB. Preserve existing data; initialize only after explicit confirmation. Stable IDs are immutable. Prices in THB unless Currency defined.

| Tab | Columns |
|---|---|
| Products | Product_ID, SKU, Name_TH, Name_EN, Description_TH, Description_EN, Category_ID, Brand_ID, Price, Currency, Availability, Status, Updated_At |
| Categories | Category_ID, Parent_ID, Name_TH, Name_EN, Sort_Order, Status |
| Brands | Brand_ID, Name, Status |
| Specifications | Product_ID, Attribute_ID, Label_TH, Label_EN, Value_TH, Value_EN, Numeric_Value, Unit, Sort_Order |
| Product_Images | Image_ID, Product_ID, Object_Key, Thumbnail_Key, Alt_TH, Alt_EN, Sort_Order, Is_Cover, Storage_Provider, Provider_File_ID |
| Settings | Key, Value |
| Sync_Log | Job_ID, Started_At, Completed_At, Status, Added, Updated, Removed, Error |

Status: draft/published/hidden. Availability: in_stock/out_of_stock/preorder/unknown. Price can be blank if contact required. Product_ID, Category_ID, Brand_ID, Image_ID and Attribute_ID are text identifiers. SKU uniqueness validated before publication. Do not use row number as identity.

Specs support category-specific faceted filters (motor KV, propeller diameter/pitch, connector type). Store both localized labels and typed numeric values where relevant. Images use stable provider asset paths and provider file IDs rather than arbitrary Drive URLs; ImageKit URL transforms generate thumbnails when needed.

Google Sheet is source of truth; D1 and ImageKit do not overwrite product content in Sheets except through validated admin workflows. Set spreadsheet timezone Asia/Bangkok when approved.
