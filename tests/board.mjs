import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { getPublicBoard, boardRpc } from '../backend/board.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync('backend/schema.sql', 'utf8'));

// Verify migration_005 cleanly drops a legacy orders table and sets up board tables.
db.exec("CREATE TABLE orders (id TEXT PRIMARY KEY); INSERT INTO orders(id) VALUES ('old-1');");
db.exec(readFileSync('backend/migration_005_board_and_cleanup.sql', 'utf8'));
const ordersTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='orders'").get();
assert.equal(ordersTable, undefined, 'orders table must be dropped');

const env = {
  IMAGEKIT_URL_ENDPOINT: 'https://ik.imagekit.io/minirccatalog',
  DB: {
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async first() { return db.prepare(sql).get(...args) ?? null; },
        async all() { return { results: db.prepare(sql).all(...args) }; },
        async run() { return { success: true, meta: db.prepare(sql).run(...args) }; },
      };
    },
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(await s.all());
      return out;
    },
  },
};

// Default site settings
const initial = await getPublicBoard(env);
assert.equal(initial.site.heroImageUrl, '/hero-banner.jpg');
assert.equal(initial.site.heroTitle.th, 'MINI RC');
assert.deepEqual(initial.posts, []);

// Save site title/subtitle
const savedSite = await boardRpc('adminSiteSave', [{
  heroTitleTh: 'มินิอาร์ซี ช้อป',
  heroTitleEn: 'MINI RC SHOP',
  heroSubtitleTh: 'ศูนย์รวมอุปกรณ์ RC',
  heroSubtitleEn: 'All RC parts',
}], env);
assert.equal(savedSite.heroTitle.th, 'มินิอาร์ซี ช้อป');
assert.equal(savedSite.heroTitle.en, 'MINI RC SHOP');

// Create draft post (hidden from public) and published post (visible)
const draft = await boardRpc('adminPostSave', [{
  kind: 'announcement',
  status: 'draft',
  titleTh: 'ฉบับร่างยังไม่เผยแพร่',
  bodyTh: 'ข้อความลับ',
}], env);
assert.equal(draft.ok, true);

const pub1 = await boardRpc('adminPostSave', [{
  kind: 'new_arrival',
  status: 'published',
  pinned: false,
  titleTh: 'สินค้าใหม่ล็อตแรก',
  mediaUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  linkSku: 'DEMO-M2212',
}], env);
await assert.rejects(() => boardRpc('adminPostSave', [{
  kind: 'announcement',
  status: 'published',
  titleTh: 'bad url',
  mediaUrl: 'javascript:alert(1)',
}], env));
const pubPinned = await boardRpc('adminPostSave', [{
  kind: 'promo',
  status: 'published',
  pinned: true,
  titleTh: 'โปรโมชั่นปักหมุด',
  expiresAt: '2099-12-31',
}], env);
const expired = await boardRpc('adminPostSave', [{
  kind: 'announcement',
  status: 'published',
  titleTh: 'ประกาศหมดอายุแล้ว',
  expiresAt: '2020-01-01',
}], env);
await assert.rejects(() => boardRpc('adminPostSave', [{
  kind: 'announcement',
  status: 'published',
  titleTh: 'bad expiry',
  expiresAt: 'not-a-date',
}], env));

const pubBoard = await getPublicBoard(env);
assert.equal(pubBoard.posts.length, 2, 'only published posts visible');
assert.equal(pubBoard.posts[0].id, pubPinned.post.id, 'pinned post comes first');
assert.equal(pubBoard.posts[1].id, pub1.post.id);
assert.equal(pubBoard.posts[1].linkSku, 'DEMO-M2212');
assert.equal(pubBoard.posts[1].mediaUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');

// Admin sees all 4 posts (draft + expired + 2 published)
const adminList = await boardRpc('adminPostList', [], env);
assert.equal(adminList.posts.length, 4);

// Delete draft and expired
await boardRpc('adminPostRemove', [draft.post.id], env);
await boardRpc('adminPostRemove', [expired.post.id], env);
const afterDel = await boardRpc('adminPostList', [], env);
assert.equal(afterDel.posts.length, 2);

for (const kind of ['video','tutorial','technical']) {
 const saved=await boardRpc('adminPostSave',[{kind,status:'published',titleTh:kind}],env);
 assert.equal(saved.post.kind,kind);
}
const content=await getPublicBoard(env);
for (const kind of ['video','tutorial','technical']) assert.ok(content.posts.some(p=>p.kind===kind));
console.log('PASS: board.js site_settings, board_posts CRUD, pinned order, draft visibility, and orders table removal.');
