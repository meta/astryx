// Copyright (c) Meta Platforms, Inc. and affiliates.

//! Parity with the contracts resolver over the device explorer's facet
//! grid. `oracle-grid.json` holds the contracts resolver's answers for
//! every device in the grid (facts, legibility, and per component the
//! floor, absence and each slot's pick). This crate must give the same
//! answers from the blocks the build extracts.

use device_sim::blocks::Blocks;
use device_sim::cond::Scope;
use device_sim::json::Json;
use device_sim::resolve::{floor_with, pair, Rules};

fn read(path: &str) -> Option<String> {
    std::fs::read_to_string(format!("{}/{path}", env!("CARGO_MANIFEST_DIR"))).ok()
}

/// Every difference, as one line each.
pub fn differences(oracle: &Json, blocks: &Blocks) -> Vec<String> {
    let rules = Rules::from_blocks(blocks);
    let facts: Vec<String> = oracle.get("facts").unwrap().arr().iter().map(|x| x.text()).collect();
    let comps: Vec<String> = oracle.get("components").unwrap().arr().iter().map(|x| x.text()).collect();
    let slots: Vec<String> = oracle.get("slots").unwrap().arr().iter().map(|x| x.text()).collect();
    let cands: Vec<String> = oracle.get("candidates").unwrap().arr().iter().map(|x| x.text()).collect();
    let keys = ["pointer", "keys", "buttons", "rotary", "voice", "scanning", "screen"];
    let mut out = vec![];
    for (key, row) in oracle.get("devices").unwrap().obj() {
        let vals: Vec<&str> = key.split('|').collect();
        let facets = Json::Obj(keys.iter().zip(&vals).map(|(k, v)| (k.to_string(), if matches!(*k, "rotary" | "voice" | "scanning") { Json::Num(v.parse().unwrap()) } else { Json::Str(v.to_string()) })).collect());
        let d = device_sim::device::profile(&Json::Obj(vec![("facets".into(), facets)])).unwrap();
        let r = row.arr();
        let mask = r[0].as_num().unwrap() as u64;
        for (i, f) in facts.iter().enumerate() {
            let want = mask >> i & 1 == 1;
            let got = d.value(&format!("device.{f}")).is_some();
            if want != got {
                out.push(format!("{key} fact {f}: oracle {want}, here {got}"));
            }
        }
        let legible = d.display.as_ref().map(|x| x.legible());
        let want_leg = r[1].arr().iter().map(|x| x.as_num().unwrap() as u32).collect::<Vec<_>>();
        if legible.map(|(l, c)| vec![l, c]).unwrap_or_default() != want_leg {
            out.push(format!("{key} legible: oracle {want_leg:?}, here {legible:?}"));
        }
        for (ci, cell) in r[2].text().split("; ").enumerate() {
            let name = &comps[ci];
            let Some(c) = blocks.component(name) else {
                out.push(format!("{key} {name}: no block"));
                continue;
            };
            let mut parts = cell.split(' ');
            let flags = parts.next().unwrap_or("");
            let f = floor_with(&d, c, c.get("uses").is_some(), Some(&rules));
            if flags.starts_with('F') != f.met || (flags.as_bytes().get(1) == Some(&b'A')) != f.absent {
                out.push(format!("{key} {name} floor: oracle {flags}, here met {} absent {} ({})", f.met, f.absent, f.reach));
            }
            let mine = pair(&d, c, &rules);
            let mut seen = vec![];
            for p in parts {
                let (s, k) = p.split_once(':').unwrap();
                let slot = &slots[s.parse::<usize>().unwrap()];
                let want = if k == "-" { None } else { Some(cands[k.parse::<usize>().unwrap()].clone()) };
                seen.push(slot.clone());
                let got = mine.iter().find(|x| &x.slot == slot);
                let got_pick = got.and_then(|x| x.picks.first().cloned());
                if got.is_none() || got_pick != want {
                    out.push(format!("{key} {name} {slot}: oracle {want:?}, here {}", got.map(|_| format!("{got_pick:?}")).unwrap_or("absent".into())));
                }
            }
            for x in &mine {
                if !seen.contains(&x.slot) {
                    out.push(format!("{key} {name} {}: oracle absent, here {:?}", x.slot, x.picks.first()));
                }
            }
        }
    }
    out
}

#[test]
fn matches_the_contracts_resolver_on_the_grid() {
    let Some(blocks) = read("../__generated__/blocks.json") else {
        eprintln!("parity: run the build first (node internal/device-sim/build.mjs) to extract the blocks");
        return;
    };
    let blocks = Blocks::parse(&blocks).unwrap();
    let oracle = Json::parse(&read("tests/oracle-grid.json").unwrap()).unwrap();
    let diffs = differences(&oracle, &blocks);
    eprintln!("parity: {} devices, {} differences", oracle.get("devices").map(|d| d.obj().len()).unwrap_or(0), diffs.len());
    for d in diffs.iter().take(40) {
        eprintln!("{d}");
    }
    assert!(diffs.is_empty(), "{} differences from the contracts resolver", diffs.len());
}
