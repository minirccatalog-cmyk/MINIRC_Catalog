// Dependency-free field-level LWW decision engine for the future D1-first sync.
// Values and verified hashes stay in JS; only flags and trusted timestamps enter WASM.
#![no_std]
use core::panic::PanicInfo;
#[panic_handler]
fn panic(_: &PanicInfo) -> ! { loop { core::hint::spin_loop(); } }
const D1_CHANGED:u32=1;
const SHEET_CHANGED:u32=2;
const SAME_VALUE:u32=4;
const D1_VERIFIED:u32=8;
const SHEET_VERIFIED:u32=16;
const CAPACITY:usize=4096;
#[repr(C)]
#[derive(Clone, Copy)]
struct Cell { d1_ms:u64, sheet_ms:u64, flags:u32, result:u32 }
const ZERO:Cell=Cell{d1_ms:0,sheet_ms:0,flags:0,result:0};
static mut CELLS:[Cell;CAPACITY]=[ZERO;CAPACITY];

/// 0 unchanged, 1 D1, 2 Sheet, 3 identical change, 4 unresolved conflict.
#[unsafe(no_mangle)]
pub extern "C" fn decide(flags:u32,d1_ms:u64,sheet_ms:u64)->u32{
    let d=flags&D1_CHANGED!=0;
    let s=flags&SHEET_CHANGED!=0;
    match (d,s) {
        (false,false)=>0,
        (true,false)=>1,
        (false,true)=>2,
        (true,true)=>{
            if flags&SAME_VALUE!=0 {return 3;}
            if flags&(D1_VERIFIED|SHEET_VERIFIED)!=(D1_VERIFIED|SHEET_VERIFIED)
               || d1_ms==0 || sheet_ms==0 || d1_ms==sheet_ms {return 4;}
            if d1_ms>sheet_ms {1} else {2}
        }
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn buffer_ptr()->*mut u8 { core::ptr::addr_of_mut!(CELLS).cast::<u8>() }
#[unsafe(no_mangle)]
pub extern "C" fn capacity()->u32 { CAPACITY as u32 }
#[unsafe(no_mangle)]
pub extern "C" fn merge_batch(count:u32)->u32 {
    if count as usize>CAPACITY {return 0;}
    let p=buffer_ptr().cast::<Cell>();
    for i in 0..count as usize {
        // The host owns this fixed-size buffer during this synchronous call.
        unsafe {
            let cell=p.add(i);
            (*cell).result=decide((*cell).flags,(*cell).d1_ms,(*cell).sheet_ms);
        }
    }
    count
}
