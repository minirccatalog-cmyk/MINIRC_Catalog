import { getPaginationItems, parsePageInput, scrollToListTop } from '../src/shared/pagination.js';

function makeEl(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

/**
 * Renders the shared Responsive Hybrid Pagination into the given container element.
 * Desktop: |‹ ‹ 1 … 6 7 8 … 48 › ›| + Jump to Page
 * Mobile:  |‹ ‹ [7/48 ▾] › ›| with inline jump popover
 */
export function renderHybridPagination(container, { page, totalPages, totalItems, onChange, scrollTarget }) {
  if (!container) return;
  container.replaceChildren();
  const maxPage = Math.max(1, Math.floor(Number(totalPages) || 1));
  const cur = Math.max(1, Math.min(maxPage, Math.floor(Number(page) || 1)));

  const go = (next) => {
    const target = Math.max(1, Math.min(maxPage, Math.floor(next)));
    if (target === cur) return;
    onChange(target);
    scrollToListTop(scrollTarget || null, 68);
  };

  if (maxPage <= 1) {
    const only = makeEl('span', 'hp-summary', `หน้า 1 / 1 · ${Number(totalItems || 0).toLocaleString('th-TH')} รายการ`);
    container.append(only);
    return;
  }

  // Desktop layout
  const desk = makeEl('div', 'hp-desktop');
  const summary = makeEl('span', 'hp-summary', `หน้า ${cur} / ${maxPage} · ${Number(totalItems || 0).toLocaleString('th-TH')} รายการ`);
  const controls = makeEl('div', 'hp-controls');

  const btnFirst = makeEl('button', 'hp-btn hp-icon', '|‹');
  btnFirst.type = 'button';
  btnFirst.title = 'หน้าแรก';
  btnFirst.setAttribute('aria-label', 'หน้าแรก');
  btnFirst.disabled = cur <= 1;
  btnFirst.onclick = () => go(1);

  const btnPrev = makeEl('button', 'hp-btn hp-prevnext', '‹ ก่อนหน้า');
  btnPrev.type = 'button';
  btnPrev.disabled = cur <= 1;
  btnPrev.onclick = () => go(cur - 1);

  const nums = makeEl('div', 'hp-numbers');
  for (const item of getPaginationItems(cur, maxPage)) {
    if (item === '...') {
      nums.append(makeEl('span', 'hp-ellipsis', '…'));
    } else {
      const b = makeEl('button', 'hp-btn hp-num' + (item === cur ? ' is-current' : ''), String(item));
      b.type = 'button';
      if (item === cur) b.setAttribute('aria-current', 'page');
      b.onclick = () => go(item);
      nums.append(b);
    }
  }

  const btnNext = makeEl('button', 'hp-btn hp-prevnext', 'ถัดไป ›');
  btnNext.type = 'button';
  btnNext.disabled = cur >= maxPage;
  btnNext.onclick = () => go(cur + 1);

  const btnLast = makeEl('button', 'hp-btn hp-icon', '›|');
  btnLast.type = 'button';
  btnLast.title = 'หน้าสุดท้าย';
  btnLast.setAttribute('aria-label', 'หน้าสุดท้าย');
  btnLast.disabled = cur >= maxPage;
  btnLast.onclick = () => go(maxPage);

  controls.append(btnFirst, btnPrev, nums, btnNext, btnLast);

  const jumpForm = makeEl('form', 'hp-jump');
  const jumpLabel = makeEl('label');
  jumpLabel.append(makeEl('span', '', 'ไปหน้า'));
  const jumpInput = makeEl('input');
  jumpInput.type = 'text';
  jumpInput.inputMode = 'numeric';
  jumpInput.pattern = '[0-9]*';
  jumpInput.value = String(cur);
  jumpInput.setAttribute('aria-label', 'ไปหน้า');
  jumpInput.oninput = () => {
    jumpInput.value = jumpInput.value.replace(/\D+/g, '');
  };
  jumpLabel.append(jumpInput);
  const jumpBtn = makeEl('button', 'hp-btn hp-go', 'ไป');
  jumpBtn.type = 'submit';
  jumpForm.append(jumpLabel, jumpBtn);
  jumpForm.onsubmit = (e) => {
    e.preventDefault();
    const parsed = parsePageInput(jumpInput.value, maxPage);
    if (parsed !== null) go(parsed);
  };

  desk.append(summary, controls, jumpForm);

  // Mobile Compact Segmented Pagination: |‹ ‹ [7/48 ▾] › ›|
  const mob = makeEl('div', 'hp-mobile');
  const seg = makeEl('div', 'hp-seg');

  const mFirst = makeEl('button', '', '|‹');
  mFirst.type = 'button';
  mFirst.disabled = cur <= 1;
  mFirst.setAttribute('aria-label', 'หน้าแรก');
  mFirst.onclick = () => go(1);

  const mPrev = makeEl('button', '', '‹');
  mPrev.type = 'button';
  mPrev.disabled = cur <= 1;
  mPrev.setAttribute('aria-label', 'ก่อนหน้า');
  mPrev.onclick = () => go(cur - 1);

  const mMid = makeEl('button', 'hp-seg-mid', `${cur}/${maxPage} ▾`);
  mMid.type = 'button';
  mMid.setAttribute('aria-expanded', 'false');

  const mNext = makeEl('button', '', '›');
  mNext.type = 'button';
  mNext.disabled = cur >= maxPage;
  mNext.setAttribute('aria-label', 'ถัดไป');
  mNext.onclick = () => go(cur + 1);

  const mLast = makeEl('button', '', '›|');
  mLast.type = 'button';
  mLast.disabled = cur >= maxPage;
  mLast.setAttribute('aria-label', 'หน้าสุดท้าย');
  mLast.onclick = () => go(maxPage);

  seg.append(mFirst, mPrev, mMid, mNext, mLast);

  const pop = makeEl('form', 'hp-mobile-pop hidden');
  pop.append(makeEl('span', '', `ไปหน้า (1–${maxPage})`));
  const row = makeEl('div', 'hp-mobile-pop-row');
  const pInput = makeEl('input');
  pInput.type = 'text';
  pInput.inputMode = 'numeric';
  pInput.pattern = '[0-9]*';
  pInput.value = String(cur);
  pInput.oninput = () => {
    pInput.value = pInput.value.replace(/\D+/g, '');
  };
  const pGo = makeEl('button', 'hp-go-primary', 'ไป');
  pGo.type = 'submit';
  row.append(pInput, pGo);
  pop.append(row);

  mMid.onclick = () => {
    const open = pop.classList.toggle('hidden');
    mMid.setAttribute('aria-expanded', String(!open));
    if (!open) {
      pInput.value = String(cur);
      pInput.focus();
      pInput.select();
    }
  };
  pop.onsubmit = (e) => {
    e.preventDefault();
    const parsed = parsePageInput(pInput.value, maxPage);
    if (parsed !== null) go(parsed);
  };

  mob.append(seg, pop);
  container.append(desk, mob);
}

window.renderHybridPagination = renderHybridPagination;
