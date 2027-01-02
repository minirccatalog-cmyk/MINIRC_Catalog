# Current Google Sheets data model

D1 is the normal primary database; Sheets is mirror/backup and supported fallback, with direct Sheet edits reconciled by the mirror process. Source: `apps-script/Setup.gs`, `PublicBoard.gs`, `AdminEmails.gs`, `backend/schema.sql` and migrations. This describes code, not a live sheet inspection.

| Tab | Columns (in order) |
|---|---|
| Products | Product_ID, SKU, Name_TH, Name_EN, Description_TH, Description_EN, Category_ID, Brand_ID, Price, Currency, Availability, Status, Updated_At, Video_URL |
| Categories | Category_ID, Parent_ID, Name_TH, Name_EN, Sort_Order, Status |
| Brands | Brand_ID, Name, Status |
| Specifications | Product_ID, Attribute_ID, Label_TH, Label_EN, Value_TH, Value_EN, Numeric_Value, Unit, Sort_Order |
| Product_Images | Image_ID, Product_ID, Object_Key, Thumbnail_Key, Alt_TH, Alt_EN, Sort_Order, Is_Cover, Storage_Provider, Provider_File_ID |
| Settings | Key, Value |
| Sync_Log | Job_ID, Started_At, Completed_At, Status, Added, Updated, Removed, Error |
| Board_Posts | Post_ID, Kind, Title_TH, Title_EN, Body_TH, Body_EN, Image_Key, Image_File_ID, Media_URL, Link_SKU, Expires_At, Pinned, Status, Created_At, Updated_At |
| Admin_Emails | Email, Added_By, Created_At |

Stable IDs are not row numbers. Product statuses draft/published/hidden; availability in_stock/out_of_stock/preorder/unknown. Blank price means contact shop. Localized fields are bilingual; price is THB unless currency specifies otherwise. Settings includes site/shop information; board types announcement/new_arrival/promo/video/tutorial/technical and draft/published.

Schema initialization preserves existing rows and detects incompatible headers. Changes to fields must update D1 schema/migrations, Sheet headers, snapshot API, types, admin and storefront consumers together as applicable. Historical migration numbers 009 occur in two separately named files (shop info and video mirror); retain exact filenames and their history.

See [reconciliation](D1_FIRST_FIELD_LEVEL_PLAN.md).
