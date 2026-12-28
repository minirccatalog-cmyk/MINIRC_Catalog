// Dependency-free Unicode-aware fuzzy search scorer compiled to WASM (no_std).
// Handles exact substrings, order-independent tokens, Thai/UTF-8 text without spaces,
// and typo-tolerant bounded subsequence scoring.
#![no_std]
use core::panic::PanicInfo;

#[panic_handler]
fn panic(_: &PanicInfo) -> ! {
    loop {
        core::hint::spin_loop();
    }
}

const MAX_QUERY: usize = 256;
const MAX_TEXT: usize = 1024;
const MAX_CHARS: usize = 256;

static mut QUERY_BUF: [u8; MAX_QUERY] = [0; MAX_QUERY];
static mut TEXT_BUF: [u8; MAX_TEXT] = [0; MAX_TEXT];
static mut Q_CHARS: [u32; 96] = [0; 96];
static mut T_CHARS: [u32; MAX_CHARS] = [0; MAX_CHARS];

#[unsafe(no_mangle)]
pub extern "C" fn query_ptr() -> *mut u8 {
    core::ptr::addr_of_mut!(QUERY_BUF).cast::<u8>()
}

#[unsafe(no_mangle)]
pub extern "C" fn text_ptr() -> *mut u8 {
    core::ptr::addr_of_mut!(TEXT_BUF).cast::<u8>()
}

#[unsafe(no_mangle)]
pub extern "C" fn max_query() -> u32 {
    MAX_QUERY as u32
}

#[unsafe(no_mangle)]
pub extern "C" fn max_text() -> u32 {
    MAX_TEXT as u32
}

#[inline]
fn lower_ascii(c: u32) -> u32 {
    if c >= b'A' as u32 && c <= b'Z' as u32 {
        c + 32
    } else {
        c
    }
}

#[inline]
fn is_sep(c: u32) -> bool {
    c == b' ' as u32
        || c == b'\t' as u32
        || c == b'-' as u32
        || c == b'_' as u32
        || c == b'/' as u32
        || c == b'.' as u32
        || c == b',' as u32
        || c == b'(' as u32
        || c == b')' as u32
}

unsafe fn decode_utf8(src: *const u8, len: usize, dst: *mut u32, max_out: usize) -> usize {
    let mut i = 0usize;
    let mut n = 0usize;
    while i < len && n < max_out {
        let b0 = *src.add(i);
        let cp = if b0 < 0x80 {
            i += 1;
            b0 as u32
        } else if (b0 & 0xE0) == 0xC0 && i + 1 < len {
            let b1 = *src.add(i + 1) as u32;
            i += 2;
            (((b0 & 0x1F) as u32) << 6) | (b1 & 0x3F)
        } else if (b0 & 0xF0) == 0xE0 && i + 2 < len {
            let b1 = *src.add(i + 1) as u32;
            let b2 = *src.add(i + 2) as u32;
            i += 3;
            (((b0 & 0x0F) as u32) << 12) | ((b1 & 0x3F) << 6) | (b2 & 0x3F)
        } else if (b0 & 0xF8) == 0xF0 && i + 3 < len {
            let b1 = *src.add(i + 1) as u32;
            let b2 = *src.add(i + 2) as u32;
            let b3 = *src.add(i + 3) as u32;
            i += 4;
            (((b0 & 0x07) as u32) << 18) | ((b1 & 0x3F) << 12) | ((b2 & 0x3F) << 6) | (b3 & 0x3F)
        } else {
            i += 1;
            b0 as u32
        };
        *dst.add(n) = lower_ascii(cp);
        n += 1;
    }
    n
}

unsafe fn find_subslice(q: *const u32, qlen: usize, t: *const u32, tlen: usize) -> Option<usize> {
    if qlen == 0 || qlen > tlen {
        return None;
    }
    let last = tlen - qlen;
    let mut i = 0usize;
    while i <= last {
        let mut ok = true;
        let mut j = 0usize;
        while j < qlen {
            if *t.add(i + j) != *q.add(j) {
                ok = false;
                break;
            }
            j += 1;
        }
        if ok {
            return Some(i);
        }
        i += 1;
    }
    None
}

unsafe fn subseq_score(q: *const u32, qlen: usize, t: *const u32, tlen: usize) -> u32 {
    if qlen == 0 || tlen == 0 {
        return 0;
    }
    let mut qi = 0usize;
    let mut ti = 0usize;
    let mut matched = 0u32;
    let mut consecutive = 0u32;
    let mut score = 0u32;
    let mut last_pos = 0usize;

    while qi < qlen && ti < tlen {
        if *q.add(qi) == *t.add(ti) {
            if matched > 0 && ti == last_pos + 1 {
                consecutive += 1;
                score += 18 + consecutive * 6;
            } else {
                consecutive = 0;
                score += 10;
            }
            if ti == 0 || is_sep(*t.add(ti - 1)) {
                score += 12;
            }
            last_pos = ti;
            matched += 1;
            qi += 1;
        }
        ti += 1;
    }

    // Require strong match coverage to avoid noisy hits
    let min_need = if qlen <= 2 { qlen as u32 } else { ((qlen * 3 + 3) / 4) as u32 };
    if matched < min_need {
        return 0;
    }
    // Bonus when all characters matched in order
    if matched == qlen as u32 {
        score += 40;
    }
    // Slight penalty for very long gap / spread
    let span = last_pos + 1;
    if span > qlen * 3 {
        let penalty = (span - qlen * 3) as u32;
        score = score.saturating_sub(penalty);
    }
    if score > 450 { 450 } else { score }
}

/// Scores how well QUERY_BUF[0..q_bytes] matches TEXT_BUF[0..t_bytes].
/// Returns 0 for no match, or 1..=1000 (higher = better match).
#[unsafe(no_mangle)]
pub extern "C" fn score_match(q_bytes: u32, t_bytes: u32) -> u32 {
    let q_n = (q_bytes as usize).min(MAX_QUERY);
    let t_n = (t_bytes as usize).min(MAX_TEXT);
    if q_n == 0 || t_n == 0 {
        return 0;
    }
    unsafe {
        let q_ptr = core::ptr::addr_of_mut!(Q_CHARS).cast::<u32>();
        let t_ptr = core::ptr::addr_of_mut!(T_CHARS).cast::<u32>();
        let qlen = decode_utf8(query_ptr(), q_n, q_ptr, 96);
        let tlen = decode_utf8(text_ptr(), t_n, t_ptr, MAX_CHARS);
        if qlen == 0 || tlen == 0 {
            return 0;
        }

        // 1. Exact full query substring match
        if let Some(pos) = find_subslice(q_ptr, qlen, t_ptr, tlen) {
            let bonus = if pos == 0 {
                200
            } else if is_sep(*t_ptr.add(pos - 1)) {
                120
            } else if pos < 16 {
                60
            } else {
                0
            };
            let len_bonus = if qlen == tlen { 100 } else { 0 };
            let s = 700 + bonus + len_bonus;
            return if s > 1000 { 1000 } else { s };
        }

        // 2. Tokenized matching (handles "2212 มอเตอร์" matching "มอเตอร์ 2212")
        let mut start = 0usize;
        let mut token_count = 0u32;
        let mut token_hits = 0u32;
        let mut token_score = 0u32;

        while start < qlen {
            while start < qlen && is_sep(*q_ptr.add(start)) {
                start += 1;
            }
            if start >= qlen {
                break;
            }
            let mut end = start;
            while end < qlen && !is_sep(*q_ptr.add(end)) {
                end += 1;
            }
            let t_sub_len = end - start;
            token_count += 1;
            if let Some(pos) = find_subslice(q_ptr.add(start), t_sub_len, t_ptr, tlen) {
                token_hits += 1;
                token_score += if pos == 0 || is_sep(*t_ptr.add(pos - 1)) { 150 } else { 110 };
            } else {
                let fs = subseq_score(q_ptr.add(start), t_sub_len, t_ptr, tlen);
                if fs >= 60 {
                    token_hits += 1;
                    token_score += fs / 3;
                }
            }
            start = end;
        }

        if token_count > 1 && token_hits == token_count {
            let s = 480 + token_score.min(300);
            return if s > 780 { 780 } else { s };
        }

        // 3. Single-query or fallback fuzzy subsequence match
        subseq_score(q_ptr, qlen, t_ptr, tlen)
    }
}
