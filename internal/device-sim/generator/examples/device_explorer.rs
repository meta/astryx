// Copyright (c) Meta Platforms, Inc. and affiliates.

//! Writes the sandbox device explorer's table: every device in a small
//! facet grid, analyzed against a few component blocks, as one JSON file.
//!
//!   cargo run --release --example device_explorer -- <out.json> <blocks.json>
//!
//! A device's key is its facet values joined by `|`, in the order of
//! `facets`. Text repeats a lot, so every string is stored once in
//! `strings`, every slot choice once in `choices`, every component result
//! once in `cells` and every device-level result once in `whole`; the
//! rest refer to them by index.

use std::collections::HashMap;

use device_sim::blocks::Blocks;
use device_sim::explorer::{analyze, profile};
use device_sim::json::{arr, num, obj, s, Json};

const COMPONENTS: &[&str] = &["Button", "TextInput", "Dialog", "BottomSheet", "Slider"];

const POINTER: &[&str] = &["none", "fine", "coarse"];
const KEYS: &[&str] = &["none", "2d"];
const BUTTONS: &[&str] = &["none", "select", "select+back"];
const SWITCH: &[&str] = &["0", "1"];
const SCREEN: &[&str] = &["none", "small-round", "small-square", "phone", "desktop", "large-far", "see-through"];

/// Each distinct value once, referenced by its index.
#[derive(Default)]
struct Table {
    items: Vec<Json>,
    index: HashMap<String, usize>,
}

impl Table {
    fn id(&mut self, value: Json) -> Json {
        let next = self.items.len();
        let id = *self.index.entry(value.to_string()).or_insert(next);
        if id == next {
            self.items.push(value);
        }
        num(id as f64)
    }
}

fn display(screen: &str) -> Json {
    // (shape, width, height, width mm, viewing cm, light)
    let d = match screen {
        "small-round" => ("round", 396.0, 396.0, 33.0, 30.0, "emissive"),
        "small-square" => ("rect", 200.0, 200.0, 30.0, 35.0, "reflective"),
        "phone" => ("rect", 390.0, 844.0, 70.0, 30.0, "emissive"),
        "desktop" => ("rect", 1440.0, 900.0, 330.0, 60.0, "emissive"),
        "large-far" => ("rect", 1920.0, 1080.0, 1210.0, 300.0, "emissive"),
        "see-through" => ("rect", 600.0, 600.0, 20.0, 100.0, "additive"),
        _ => return Json::Null,
    };
    obj([
        ("shape", s(d.0)),
        ("width", num(d.1)),
        ("height", num(d.2)),
        ("width_mm", num(d.3)),
        ("viewing_cm", num(d.4)),
        ("light", s(d.5)),
        ("color", s("full")),
        ("refresh", s("fast")),
    ])
}

fn device(f: &[&str; 7]) -> Json {
    let [pointer, keys, buttons, rotary, voice, scanning, screen] = *f;
    let mut inputs = Vec::new();
    match pointer {
        "fine" => inputs.push(obj([("id", s("mouse")), ("kind", s("pointer")), ("precision", s("fine")), ("hover", Json::Bool(true))])),
        "coarse" => inputs.push(obj([("id", s("touch")), ("kind", s("pointer")), ("precision", s("coarse")), ("hover", Json::Bool(false))])),
        _ => {}
    }
    if keys == "2d" {
        inputs.push(obj([("id", s("arrow keys")), ("kind", s("stepped")), ("dims", num(2.0))]));
    }
    if buttons != "none" {
        inputs.push(obj([("id", s("select button")), ("kind", s("press")), ("role", s("select"))]));
    }
    if buttons == "select+back" {
        inputs.push(obj([("id", s("back button")), ("kind", s("press")), ("role", s("back"))]));
    }
    if rotary == "1" {
        inputs.push(obj([("id", s("dial")), ("kind", s("rotary"))]));
    }
    if voice == "1" {
        inputs.push(obj([("id", s("voice")), ("kind", s("voice"))]));
    }
    if scanning == "1" {
        inputs.push(obj([("id", s("switch")), ("kind", s("scanning"))]));
    }
    obj([
        ("name", s("Explorer device")),
        ("inputs", Json::Arr(inputs)),
        ("display", display(screen)),
        // Speech output always: a screenless device presents by speech.
        ("audio", Json::Bool(true)),
    ])
}

/// A text list: an array of strings, or one string as a one-item list.
fn texts(j: Option<&Json>, strings: &mut Table) -> Json {
    match j {
        Some(Json::Arr(items)) => Json::Arr(items.iter().cloned().map(|t| strings.id(t)).collect()),
        Some(Json::Null) | None => Json::Arr(vec![]),
        Some(one) => Json::Arr(vec![strings.id(one.clone())]),
    }
}

fn text(j: Option<&Json>, strings: &mut Table) -> Json {
    strings.id(j.cloned().unwrap_or(Json::Null))
}

fn compact(cell: &Json, strings: &mut Table, choices: &mut Table) -> Json {
    let picks = cell
        .get("picks")
        .map(|x| x.arr().to_vec())
        .unwrap_or_default()
        .iter()
        .map(|p| {
            let c = obj([("slot", text(p.get("slot"), strings)), ("pick", text(p.get("pick"), strings)), ("trace", texts(p.get("trace"), strings))]);
            choices.id(c)
        })
        .collect();
    let missing = cell
        .get("missing")
        .map(|x| x.arr().to_vec())
        .unwrap_or_default()
        .iter()
        .map(|m| obj([("slot", text(m.get("slot"), strings)), ("why", texts(m.get("why"), strings))]))
        .collect();
    obj([
        ("component", text(cell.get("component"), strings)),
        ("reach", text(cell.get("reach"), strings)),
        ("floor", cell.get("floor").cloned().unwrap_or(Json::Bool(false))),
        ("complete", cell.get("complete").cloned().unwrap_or(Json::Bool(false))),
        ("choices", Json::Arr(picks)),
        ("missing", Json::Arr(missing)),
    ])
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let (Some(out), Some(blocks_path)) = (args.first(), args.get(1)) else {
        eprintln!("usage: device_explorer <out.json> <blocks.json>");
        std::process::exit(2);
    };
    let source = std::fs::read_to_string(blocks_path).unwrap_or_else(|e| panic!("{blocks_path}: {e}"));
    let blocks = Blocks::parse(&source).expect("blocks");
    let (mut strings, mut choices, mut cells, mut wholes) = (Table::default(), Table::default(), Table::default(), Table::default());
    let mut devices: Vec<(String, Json)> = Vec::new();
    for &p in POINTER {
        for &k in KEYS {
            for &b in BUTTONS {
                for &r in SWITCH {
                    for &v in SWITCH {
                        for &sc in SWITCH {
                            for &d in SCREEN {
                                let f = [p, k, b, r, v, sc, d];
                                let dev = profile(&device(&f)).expect("profile");
                                let a = analyze(&dev, &blocks);
                                let all = a.get("cells").map(|c| c.arr().to_vec()).unwrap_or_default();
                                let mut ids = Vec::new();
                                for name in COMPONENTS {
                                    let cell = all.iter().find(|c| c.str("component") == Some(*name)).unwrap_or_else(|| panic!("no block for {name}"));
                                    let c = compact(cell, &mut strings, &mut choices);
                                    ids.push(cells.id(c));
                                }
                                let needs: Vec<Json> = a
                                    .get("needs")
                                    .map(|x| x.arr().to_vec())
                                    .unwrap_or_default()
                                    .iter()
                                    .map(|n| {
                                        obj([
                                            ("need", text(n.get("need"), &mut strings)),
                                            ("met", n.get("met").cloned().unwrap_or(Json::Bool(false))),
                                            ("by", texts(n.get("by"), &mut strings)),
                                            ("remedy", text(n.get("remedy"), &mut strings)),
                                        ])
                                    })
                                    .collect();
                                let floor_ok = needs.iter().all(|n| n.bool("met") == Some(true));
                                let whole = obj([
                                    ("floor_ok", Json::Bool(floor_ok)),
                                    ("screen_reach", text(a.get("screen_reach"), &mut strings)),
                                    ("needs", Json::Arr(needs)),
                                    ("notes", texts(a.get("notes"), &mut strings)),
                                ]);
                                let w = wholes.id(whole);
                                devices.push((f.join("|"), obj([("c", Json::Arr(ids)), ("d", w)])));
                            }
                        }
                    }
                }
            }
        }
    }
    let list = |xs: &[&str]| arr(xs.iter().map(|x| s(*x)));
    let facets = obj([("pointer", list(POINTER)), ("keys", list(KEYS)), ("buttons", list(BUTTONS)), ("rotary", list(SWITCH)), ("voice", list(SWITCH)), ("scanning", list(SWITCH)), ("screen", list(SCREEN))]);
    let count = devices.len();
    let doc = obj([
        ("source", obj([("contracts", s("contract blocks in docs")), ("op", s("internal/device-sim/generator"))])),
        ("facets", facets),
        ("components", list(COMPONENTS)),
        ("devices", Json::Obj(devices)),
        ("strings", Json::Arr(strings.items)),
        ("choices", Json::Arr(choices.items)),
        ("cells", Json::Arr(cells.items)),
        ("whole", Json::Arr(wholes.items)),
    ]);
    std::fs::write(out, doc.to_string()).expect("write");
    eprintln!("device explorer: {count} devices -> {out}");
}
