// Copyright (c) Meta Platforms, Inc. and affiliates.

//! The wasm entry points. The page writes a UTF-8 JSON request into memory
//! from `alloc`, calls an entry, and reads the reply: a little-endian u32
//! length, then the JSON bytes.

use crate::blocks::Blocks;
use crate::json::{s, Json};
use std::cell::RefCell;

thread_local! {
    static BLOCKS: RefCell<Option<Blocks>> = const { RefCell::new(None) };
    static OUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut v = Vec::<u8>::with_capacity(len);
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}

fn input(ptr: *mut u8, len: usize) -> String {
    let v = unsafe { Vec::from_raw_parts(ptr, len, len) };
    String::from_utf8(v).unwrap_or_default()
}

fn reply(j: Json) -> *const u8 {
    OUT.with(|o| {
        let body = j.to_string().into_bytes();
        let mut out = (body.len() as u32).to_le_bytes().to_vec();
        out.extend(body);
        *o.borrow_mut() = out;
        o.borrow().as_ptr()
    })
}

/// Loads the blocks (`{blocks: [...]}`) once.
#[no_mangle]
pub extern "C" fn load_blocks(ptr: *mut u8, len: usize) -> *const u8 {
    match Blocks::parse(&input(ptr, len)) {
        Ok(b) => {
            let n = b.components().count();
            BLOCKS.with(|x| *x.borrow_mut() = Some(b));
            reply(crate::json::obj([("components", crate::json::num(n as f64))]))
        }
        Err(e) => reply(crate::json::obj([("error", s(e))])),
    }
}

/// `{device, components?}` → the site data for that one device.
#[no_mangle]
pub extern "C" fn generate(ptr: *mut u8, len: usize) -> *const u8 {
    let req = Json::parse(&input(ptr, len)).unwrap_or(Json::Null);
    let r = BLOCKS.with(|b| {
        let b = b.borrow();
        let Some(blocks) = b.as_ref() else { return crate::json::obj([("error", s("call load_blocks first"))]) };
        let device = match crate::device::profile(req.get("device").unwrap_or(&Json::Null)) {
            Ok(d) => d,
            Err(e) => return crate::json::obj([("error", s(e))]),
        };
        let demo: Vec<String> = req.get("components").map(|c| c.arr().iter().map(|x| x.text()).collect()).unwrap_or_default();
        let opts = crate::Options { platform: req.str("platform").unwrap_or("web"), demo, read_block_machines: req.bool("block_machines").unwrap_or(true) };
        crate::site(blocks, &[device], &opts)
    });
    reply(r)
}

/// `{device}` → the explorer's cells for that device.
#[no_mangle]
pub extern "C" fn analyze(ptr: *mut u8, len: usize) -> *const u8 {
    let req = Json::parse(&input(ptr, len)).unwrap_or(Json::Null);
    let r = BLOCKS.with(|b| {
        let b = b.borrow();
        let Some(blocks) = b.as_ref() else { return crate::json::obj([("error", s("call load_blocks first"))]) };
        match crate::device::profile(req.get("device").unwrap_or(&req)) {
            Ok(d) => crate::explorer::analyze(&d, blocks),
            Err(e) => crate::json::obj([("error", s(e))]),
        }
    });
    reply(r)
}
