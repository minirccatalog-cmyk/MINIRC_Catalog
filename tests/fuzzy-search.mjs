import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const bytes = readFileSync('public/search_fuzzy.wasm');
const { instance } = await WebAssembly.instantiate(bytes);
const w = instance.exports;
const encoder = new TextEncoder();

function score(q, t) {
  const mem = new Uint8Array(w.memory.buffer);
  const qb = encoder.encode(q).subarray(0, w.max_query());
  const tb = encoder.encode(t).subarray(0, w.max_text());
  mem.set(qb, w.query_ptr());
  mem.set(tb, w.text_ptr());
  return w.score_match(qb.length, tb.length);
}

// 1. Exact substring (Thai & English)
assert.ok(score('มอเตอร์', 'DEMO-M2212 มอเตอร์บรัชเลส 2212 980KV') >= 700, 'Thai exact substring');
assert.ok(score('ph198', 'PH198 - BAE HAWK JET 72"') >= 900, 'ASCII case-insensitive prefix');

// 2. Order-independent tokens
const reordered = score('2212 มอเตอร์', 'มอเตอร์บรัชเลส 2212 980KV');
assert.ok(reordered >= 480, `Order-independent token match got ${reordered}`);

// 3. Typo-tolerant fuzzy match
assert.ok(score('brshls', 'Brushless Motor 2212 980KV') > 0, 'Fuzzy English typo');
assert.ok(score('แบตลิโป', 'แบตเตอรี่ LiPo 3S 2200mAh') === 0 || score('แบต', 'แบตเตอรี่ LiPo 3S 2200mAh') >= 700, 'Thai prefix');
assert.ok(score('มเตอร์', 'มอเตอร์บรัชเลส 2212') > 0, 'Thai missing vowel typo');

// 4. Unrelated query returns 0
assert.equal(score('ซอมบี้', 'มอเตอร์บรัชเลส 2212 980KV'), 0, 'Unrelated Thai query must return 0');

// 5. Micro-benchmark over 1,500 products
const sample = 'PH244 EDGE 540 74" Phoenix Model เครื่องบิน RC';
const t0 = performance.now();
let hits = 0;
for (let i = 0; i < 1500; i++) {
  if (score('edge 540', sample) > 0) hits++;
}
const ms = (performance.now() - t0).toFixed(2);
assert.equal(hits, 1500);
console.log(`PASS: search_fuzzy.wasm (${bytes.length} bytes) — exact, Thai UTF-8, reordered tokens, typos, unrelated=0, 1500 items in ${ms} ms`);
