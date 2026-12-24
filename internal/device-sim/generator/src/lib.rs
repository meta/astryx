// Copyright (c) Meta Platforms, Inc. and affiliates.

//! A crude web generator: device facets become a device simulator, and
//! contract blocks become basic working components inside it, paired to the
//! device with a trace of why. Coverage says how much of each contract it
//! honors.
//!
//! The crate has no dependencies. It builds as a native CLI (`device-sim`)
//! and as a wasm module the page can call (`wasm.rs`).

pub mod axes;
pub mod blocks;
pub mod cond;
pub mod coverage;
pub mod device;
pub mod explorer;
pub mod gen;
pub mod json;
pub mod modules;
pub mod resolve;
#[cfg(target_arch = "wasm32")]
pub mod wasm;

use blocks::Blocks;
use coverage::{status, Tally};
use device::Device;
use gen::{instance, opener, Ctx, Host};
use json::{arr, num, obj, s, Json};
use resolve::Rules;
use std::collections::BTreeMap;

pub struct Options<'a> {
    pub platform: &'a str,
    /// The components shown live on the page; coverage covers every block.
    pub demo: Vec<String>,
    pub read_block_machines: bool,
}

/// One component rendered for one device, with a host around it when it is
/// a layer (an opener that opens it).
pub fn demo(blocks: &Blocks, rules: &Rules, device: &Device, name: &str, opts: &Options) -> (Json, Json) {
    let ctx = Ctx { blocks, device, rules, platform: opts.platform, read_block_machines: opts.read_block_machines };
    let host = Host { ctx: &ctx, next_id: std::cell::Cell::new(0) };
    let mut tally = Tally::new(name);
    let comp = blocks.component(name);
    let is_layer = comp.is_some_and(|c| c.path("provides.layer").is_some() || c.path("uses.layer").is_some());
    let tree = instance(&host, name, vec![], &[], &mut tally);
    let open = if is_layer { opener(&host, name, &mut Tally::new("")) } else { None };
    let cov = tally.to_json();
    (obj([("component", s(name)), ("tree", tree), ("opener", open.unwrap_or(Json::Null))]), cov)
}

/// Everything the page shows: devices, live demos, coverage and the module
/// trace results.
pub fn site(blocks: &Blocks, devices: &[Device], opts: &Options) -> Json {
    let rules = Rules::from_blocks(blocks);
    let names: Vec<String> = blocks.components().map(|(n, _)| n.to_string()).collect();
    let mut demos = vec![];
    let mut per_comp: BTreeMap<String, Json> = BTreeMap::new();
    let mut per_dev = vec![];
    let mut roll = vec![];
    let mut unknown: BTreeMap<String, usize> = BTreeMap::new();
    let mut unwired: BTreeMap<String, usize> = BTreeMap::new();
    let mut not_honored: BTreeMap<String, usize> = BTreeMap::new();
    let mut slot_gaps: BTreeMap<String, usize> = BTreeMap::new();
    for (di, d) in devices.iter().enumerate() {
        let mut cells = vec![];
        let (mut ok, mut partial, mut unsupported, mut absent) = (0, 0, 0, 0);
        for n in &names {
            let (inst, cov) = demo(blocks, &rules, d, n, opts);
            let tree = inst.get("tree").cloned().unwrap_or(Json::Null);
            let (st, why) = status(&tree, &cov);
            match st.as_str() {
                "resolves" => ok += 1,
                "partial" => partial += 1,
                "absent" => absent += 1,
                _ => unsupported += 1,
            }
            for p in tree.get("picks").map(|x| x.arr()).unwrap_or(&[]) {
                if di == 0 {
                    for u in p.get("unknown").map(|x| x.arr()).unwrap_or(&[]) {
                        *unknown.entry(u.text()).or_default() += 1;
                    }
                }
                if p.get("picks").map(|x| x.arr().is_empty()).unwrap_or(false) {
                    *slot_gaps.entry(format!("{} on {}", p.str("slot").unwrap_or(""), d.id)).or_default() += 1;
                }
            }
            if di == 0 {
                for m in cov.path("modules.unwired").map(|x| x.arr()).unwrap_or(&[]) {
                    *unwired.entry(m.text()).or_default() += 1;
                }
                let comp = blocks.component(n).cloned().unwrap_or(Json::Null);
                let props = blocks.props(&comp);
                for p in cov.path("props.not_honored").map(|x| x.arr()).unwrap_or(&[]) {
                    let ty = props.iter().find(|(k, _)| *k == p.text()).and_then(|(_, v)| v.str("type")).unwrap_or("?");
                    let head = ty.split(['[', '(', '{']).next().unwrap_or(ty).to_string();
                    *not_honored.entry(head).or_default() += 1;
                }
                per_comp.insert(n.clone(), cov.clone());
            }
            cells.push((n.clone(), obj([("status", s(&st)), ("why", arr(why.into_iter().map(Json::Str))), ("reach", tree.path("floor.reach").cloned().unwrap_or(Json::Null))])));
            if opts.demo.contains(n) {
                demos.push(obj([("device", s(&d.id)), ("demo", inst)]));
            }
        }
        let total = names.len().max(1);
        roll.push(obj([
            ("device", s(&d.id)),
            ("name", s(&d.name)),
            ("resolves", num(ok as f64)),
            ("partial", num(partial as f64)),
            ("floor_unsupported", num(unsupported as f64)),
            ("absent", num(absent as f64)),
            ("total", num(total as f64)),
            ("working_share", num(((ok as f64) / (total as f64) * 1000.0).round() / 10.0)),
        ]));
        per_dev.push((d.id.clone(), Json::Obj(cells)));
    }
    // Contract elements over every block.
    let mut t = BTreeMap::<&str, f64>::new();
    for c in per_comp.values() {
        for (k, path) in [
            ("parts", "parts.total"),
            ("parts_drawn", "parts.drawn"),
            ("parts_name_only", "parts.name_only"),
            ("parts_absent", "parts.absent"),
            ("parts_by_options", "parts.by_options"),
            ("props", "props.total"),
            ("props_honored", "props.honored"),
            ("modules", "modules.total"),
            ("modules_wired", "modules.wired"),
            ("timers", "modules.timers"),
            ("statecharts_from_blocks", "modules.statecharts_from_blocks"),
            ("theme_targets", "visuals.theme_targets"),
        ] {
            *t.entry(k).or_default() += c.path(path).and_then(|x| x.as_num()).unwrap_or(0.0);
        }
        *t.entry("outcomes_applied").or_default() += if c.path("outcome.role_and_name").and_then(|x| x.as_bool()) == Some(true) { 1.0 } else { 0.0 };
    }
    let top = |m: BTreeMap<String, usize>, n: usize| {
        let mut v: Vec<(String, usize)> = m.into_iter().collect();
        v.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
        arr(v.into_iter().take(n).map(|(k, c)| obj([("name", s(k)), ("count", num(c as f64))])))
    };
    // Module behavior and traces, for every module a block uses.
    let mut mods: Vec<String> = vec![];
    for (_, c) in blocks.components() {
        for (m, _) in c.get("uses").map(|u| u.obj()).unwrap_or(&[]) {
            if !mods.contains(m) {
                mods.push(m.clone());
            }
        }
    }
    mods.sort();
    // Rows: the owner record's rows the build shim lists for each module
    // block (`_rows`). Records carry no trace tables yet, so a row counts as
    // covered only when a trace names it.
    let traces: Vec<Json> = mods
        .iter()
        .map(|m| {
            let b = modules::behavior(m, blocks.module(m), opts.read_block_machines);
            let mut j = modules::traces_json(m, &b);
            let rows: Vec<String> = blocks.module(m).and_then(|x| x.get("_rows")).map(|r| r.arr().iter().map(|x| x.text()).collect()).unwrap_or_default();
            let named: Vec<String> = b.traces.arr().iter().flat_map(|t| t.get("rows").map(|r| r.arr().iter().map(|x| x.text()).collect::<Vec<_>>()).unwrap_or_default()).collect();
            let covered = rows.iter().filter(|r| named.contains(r)).count();
            if let Json::Obj(kv) = &mut j {
                kv.push(("rows".into(), obj([("total", num(rows.len() as f64)), ("covered", num(covered as f64)), ("record", blocks.list.iter().find(|x| x.str("kind") == Some("module") && x.str("name") == Some(m.as_str())).and_then(|x| x.get("file")).cloned().unwrap_or(Json::Null))])));
            }
            j
        })
        .collect();
    let totals = Json::Obj(t.into_iter().map(|(k, v)| (k.to_string(), num(v))).collect());
    obj([
        ("generator", obj([("name", s("device-sim")), ("version", s(env!("CARGO_PKG_VERSION"))), ("platform", s(opts.platform)), ("rules", s(rules.source))])),
        ("devices", arr(devices.iter().map(|d| d.to_json()))),
        ("demos", arr(demos)),
        ("coverage", obj([
            ("components", Json::Obj(per_comp.into_iter().collect())),
            ("devices", Json::Obj(per_dev)),
            ("rollup", arr(roll)),
            ("totals", totals),
            ("blocks", num(names.len() as f64)),
            ("missing", obj([
                ("unwired_modules", top(unwired, 20)),
                ("candidates_without_requirements", top(unknown, 20)),
                ("prop_types_not_honored", top(not_honored, 12)),
                ("slots_with_no_fit", top(slot_gaps, 20)),
                ("vocabulary", arr([
                    s("module statecharts: none in blocks (built-in per module; AST-150 gap)"),
                    s("traces: none in records (per-module own traces; AST-150 FR11 gap)"),
                    s("visual rows: by design not in blocks (theme tokens through part targets)"),
                    s("constraints: no block states one"),
                    s("axes and preference rules: not in blocks (pairing ranks by fit and effort; the contracts resolver's axis rules differ on some picks)"),
                ])),
            ])),
            ("modules", arr(traces)),
        ])),
    ])
}

/// A short text summary of the coverage, for the CLI.
pub fn summary(site: &Json) -> String {
    let c = site.get("coverage").cloned().unwrap_or(Json::Null);
    let t = c.get("totals").cloned().unwrap_or(Json::Null);
    let g = |k: &str| t.num(k).unwrap_or(0.0);
    let mut out = format!(
        "device-sim: {} component blocks, rules {}\n  parts drawn {}/{} (name-only gaps {}, absent {}, by options {})\n  props honored {}/{}\n  modules wired {}/{} (statecharts from blocks {}, timers {})\n  outcomes applied {}, theme targets {}\n",
        c.num("blocks").unwrap_or(0.0),
        site.path("generator.rules").map(|x| x.text()).unwrap_or_default(),
        g("parts_drawn"),
        g("parts"),
        g("parts_name_only"),
        g("parts_absent"),
        g("parts_by_options"),
        g("props_honored"),
        g("props"),
        g("modules_wired"),
        g("modules"),
        g("statecharts_from_blocks"),
        g("timers"),
        g("outcomes_applied"),
        g("theme_targets"),
    );
    for r in c.get("rollup").map(|x| x.arr()).unwrap_or(&[]) {
        out.push_str(&format!(
            "  {:<26} resolves {:>3}  partial {:>3}  floor-unsupported {:>3}  absent {:>3}  working {}%\n",
            r.str("name").unwrap_or(""),
            r.num("resolves").unwrap_or(0.0),
            r.num("partial").unwrap_or(0.0),
            r.num("floor_unsupported").unwrap_or(0.0),
            r.num("absent").unwrap_or(0.0),
            r.num("working_share").unwrap_or(0.0)
        ));
    }
    let tr: Vec<String> = c.get("modules").map(|m| m.arr().iter().map(|x| format!("{} {}/{}", x.str("module").unwrap_or(""), x.num("passed").unwrap_or(0.0), x.num("total").unwrap_or(0.0))).collect()).unwrap_or_default();
    out.push_str(&format!("  module traces: {}\n", tr.join(", ")));
    for (k, label) in [("unwired_modules", "top unwired modules"), ("candidates_without_requirements", "top candidates without requirements"), ("prop_types_not_honored", "prop types not honored")] {
        let v: Vec<String> = c.path(&format!("missing.{k}")).map(|m| m.arr().iter().take(8).map(|x| format!("{} ({})", x.str("name").unwrap_or(""), x.num("count").unwrap_or(0.0))).collect()).unwrap_or_default();
        out.push_str(&format!("  {label}: {}\n", v.join(", ")));
    }
    out
}

#[cfg(test)]
mod tests {
    #[test]
    fn source_names_no_component() {
        // Behaviors and emitters are per module and per rule: no source file
        // may name a component. The names come from the blocks the build
        // extracts; without them, a fixed sample stands in.
        let names: Vec<String> = match std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../__generated__/blocks.json")) {
            Ok(src) => crate::blocks::Blocks::parse(&src).map(|b| b.components().map(|(n, _)| n.to_string()).collect()).unwrap_or_default(),
            Err(_) => ["Button", "RadioList", "Dialog"].iter().map(|x| x.to_string()).collect(),
        };
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/src");
        for e in std::fs::read_dir(dir).unwrap() {
            let p = e.unwrap().path();
            let full = std::fs::read_to_string(&p).unwrap();
            let src = full.split("#[cfg(test)]").next().unwrap_or("");
            // Names Rust itself uses (`Iterator::Item`) are not components here.
            for n in names.iter().filter(|n| !matches!(n.as_str(), "Item" | "Option" | "Result" | "String" | "Box" | "Vec")) {
                let hit = src.match_indices(n.as_str()).any(|(i, _)| {
                    let before = src[..i].chars().last().map(|c| c.is_alphanumeric() || c == '_').unwrap_or(false);
                    let after = src[i + n.len()..].chars().next().map(|c| c.is_alphanumeric() || c == '_').unwrap_or(false);
                    !before && !after
                });
                assert!(!hit, "{} names the component {n}", p.display());
            }
        }
    }
}
