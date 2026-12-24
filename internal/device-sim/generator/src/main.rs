// Copyright (c) Meta Platforms, Inc. and affiliates.

//! `device-sim --blocks <blocks.json> --out <dir> [--page <page dir>]
//! [--devices <devices.json>] [--demo A,B,C] [--platform web]`
//!
//! Writes `<dir>/site.json` (devices, demos, coverage) and, with `--page`,
//! a self-contained `<dir>/index.html`, and prints the coverage summary.

use device_sim::blocks::Blocks;
use device_sim::json::Json;
use std::fs;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let arg = |k: &str| args.iter().position(|a| a == k).and_then(|i| args.get(i + 1)).cloned();
    let blocks_path = arg("--blocks").unwrap_or_else(|| "__generated__/blocks.json".into());
    let out = arg("--out").unwrap_or_else(|| "__generated__".into());
    let src = fs::read_to_string(&blocks_path).unwrap_or_else(|e| panic!("read {blocks_path}: {e}"));
    let blocks = Blocks::parse(&src).unwrap_or_else(|e| panic!("parse {blocks_path}: {e}"));
    let devices = match arg("--devices") {
        Some(p) => Json::parse(&fs::read_to_string(&p).expect("devices")).expect("devices json").arr().iter().map(|d| device_sim::device::profile(d).expect("device")).collect(),
        None => device_sim::device::presets(),
    };
    let demo: Vec<String> = arg("--demo").map(|d| d.split(',').map(|x| x.trim().to_string()).filter(|x| !x.is_empty()).collect()).unwrap_or_default();
    let platform = arg("--platform").unwrap_or_else(|| "web".into());
    let opts = device_sim::Options { platform: &platform, demo, read_block_machines: !args.iter().any(|a| a == "--no-block-machines") };
    let site = device_sim::site(&blocks, &devices, &opts);
    fs::create_dir_all(&out).expect("out dir");
    let json = site.to_string();
    fs::write(format!("{out}/site.json"), &json).expect("write site.json");
    if let Some(page) = arg("--page") {
        let html = fs::read_to_string(format!("{page}/index.html")).expect("page index.html");
        let js = fs::read_to_string(format!("{page}/sim.js")).expect("page sim.js");
        let css = fs::read_to_string(format!("{page}/sim.css")).expect("page sim.css");
        let tokens = fs::read_to_string(format!("{out}/tokens.json")).unwrap_or_else(|_| "{}".into());
        let blocks_inline = if args.iter().any(|a| a == "--inline-blocks") { src.replace('<', "\\u003c") } else { "null".into() };
        let page = html
            .replace("/*SIM_CSS*/", &css)
            .replace("/*SIM_JS*/", &js)
            .replace("/*SIM_DATA*/null", &json)
            .replace("/*SIM_TOKENS*/null", &tokens.replace('<', "\\u003c"))
            .replace("/*SIM_BLOCKS*/null", &blocks_inline);
        fs::write(format!("{out}/index.html"), page).expect("write index.html");
    }
    print!("{}", device_sim::summary(&site));
}
