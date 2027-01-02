# MINI RC Catalog

แคตตาล็อกสินค้าเครื่องบินบังคับและอะไหล่สองภาษา (ไทย/อังกฤษ) พร้อมระบบจัดการร้านค้า สร้างด้วย Svelte 5, TypeScript และ Vite 6

- หน้าร้าน: https://minirc-catalog.vercel.app/
- Admin: https://minirc-catalog.vercel.app/admin/
- ระบบปัจจุบันอ้างอิง source revision `58d2982` (2027-01-02); ไม่ใช่การรับรองสถานะของทุกบริการบน Production

## ระบบหลัก

- Storefront และ Admin เป็น Svelte แยกสอง entry points; ธีม Liquid Glass และ Obsidian.
- Cloudflare Worker + D1 เป็นระบบข้อมูลหลัก; KV Snapshot และ static JSON ลดการอ่าน D1; Google Sheets เป็น mirror และ fallback.
- ImageKit จัดเก็บและส่งภาพ WebP; Rust/WASM ใช้ fuzzy search และการตัดสินใจ merge ระดับฟิลด์.
- ค้นหา/กรอง/จัดเรียงและแบ่งหน้าจาก Snapshot ในเบราว์เซอร์ (35 รายการ desktop, 36 mobile); API fallback ใช้ขนาดหน้าเดิมตาม response.
- กระดานอัปเดต, ประกาศปักหมุด, วิดีโอสินค้า, ศูนย์ดาวน์โหลด, Combo Set, แผนที่และช่องทางติดต่อร้าน.
- แสดงราคา/ติดต่อร้านโดยตรง; ไม่ระบุระบบตะกร้า, checkout หรือ order tracking เป็นฟีเจอร์ปัจจุบัน เพราะไม่พบโมดูลดังกล่าวใน revision ที่ตรวจ.
- เครดิตหน้าร้านคงที่: Designed & Developed by PHANToM.

## Development

```sh
npm install
npm run dev -- --port 5178 --strictPort
npm run build
npm run preview -- --port 4178 --strictPort
```

Admin ที่รัน local อาจต้องใช้สภาพแวดล้อม API ที่เหมาะสม; การรัน Vite อย่างเดียวไม่ยืนยันว่าหน้า Admin ใช้งานครบ. ดู [การทดสอบ](docs/quality/TESTING.md).

## เอกสาร

เริ่มที่ [Documentation index](docs/README.md). ทุกคนที่แก้โปรเจกต์ต้องอ่าน [AGENTS.md](AGENTS.md) และตรวจความสอดคล้องของเอกสารก่อนปิดงาน.
