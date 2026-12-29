import assert from 'node:assert/strict';
import { getPaginationItems, parsePageInput } from '../src/shared/pagination.js';

// Small page counts show all pages without ellipsis
assert.deepEqual(getPaginationItems(1, 5), [1, 2, 3, 4, 5]);
assert.deepEqual(getPaginationItems(4, 7), [1, 2, 3, 4, 5, 6, 7]);

// Large page counts collapse with ellipses cleanly
assert.deepEqual(getPaginationItems(1, 48), [1, 2, '...', 48]);
assert.deepEqual(getPaginationItems(7, 48), [1, '...', 6, 7, 8, '...', 48]);
assert.deepEqual(getPaginationItems(48, 48), [1, '...', 47, 48]);
assert.deepEqual(getPaginationItems(3, 48), [1, 2, 3, 4, '...', 48]);
assert.deepEqual(getPaginationItems(46, 48), [1, '...', 45, 46, 47, 48]);

// parsePageInput validates and clamps safely
assert.equal(parsePageInput('7', 48), 7);
assert.equal(parsePageInput('0', 48), 1);
assert.equal(parsePageInput('999', 48), 48);
assert.equal(parsePageInput('abc', 48), null);
assert.equal(parsePageInput('', 48), null);

console.log('PASS: shared responsive hybrid pagination helpers (getPaginationItems & parsePageInput).');
