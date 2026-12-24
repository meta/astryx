// Copyright (c) Meta Platforms, Inc. and affiliates.

//! Coverage: how much of each contract the crude generator turns into a
//! working component, per component, per device and rolled up.

use crate::json::{arr, num, obj, s, Json};
use std::collections::BTreeMap;

/// Counts for one top-level component. Calls naming another component (a
/// child instance) are ignored, so each component is counted once.
#[derive(Default)]
pub struct Tally {
    pub top: String,
    pub parts: BTreeMap<String, usize>,
    pub props_used: Vec<String>,
    pub props_total: Vec<String>,
    pub modules: Vec<(String, String, usize)>,
    pub outcome: Option<bool>,
    pub targets: usize,
}

impl Tally {
    pub fn new(top: &str) -> Tally {
        Tally { top: top.to_string(), ..Default::default() }
    }
    fn mine(&self, name: &str) -> bool {
        self.top == name
    }
    pub fn part(&mut self, name: &str, what: &str) {
        if self.mine(name) {
            *self.parts.entry(what.to_string()).or_default() += 1;
        }
    }
    pub fn prop_used(&mut self, name: &str, src: &str) {
        if !self.mine(name) {
            return;
        }
        if let Some(p) = src.strip_prefix("prop.").or_else(|| src.strip_prefix("prop:")) {
            let p = p.split('.').next().unwrap_or(p).to_string();
            if !self.props_used.contains(&p) {
                self.props_used.push(p);
            }
        }
    }
    pub fn props_total(&mut self, name: &str, props: &[(String, Json)]) {
        if self.mine(name) {
            self.props_total = props.iter().map(|(n, _)| n.clone()).collect();
        }
    }
    /// A module the top component uses: where its behavior came from
    /// (`block`, `built-in`, `none`) and how many timers it runs.
    pub fn module(&mut self, name: &str, m: &str, source: &str, timers: &Json) {
        if self.mine(name) && !self.modules.iter().any(|(x, _, _)| x == m) {
            self.modules.push((m.to_string(), source.to_string(), timers.obj().len()));
        }
    }
    pub fn outcome(&mut self, name: &str, applied: bool) {
        if self.mine(name) {
            self.outcome = Some(applied);
        }
    }
    pub fn token(&mut self, name: &str, _applied: bool) {
        if self.mine(name) {
            self.targets += 1;
        }
    }

    pub fn to_json(&self) -> Json {
        let honored: Vec<&String> = self.props_total.iter().filter(|p| self.props_used.contains(p)).collect();
        let wired = self.modules.iter().filter(|(_, src, _)| src != "none").count();
        let total_parts: usize = self.parts.values().sum();
        obj([
            ("parts", obj([
                ("total", num(total_parts as f64)),
                ("drawn", num(*self.parts.get("drawn").unwrap_or(&0) as f64)),
                ("name_only", num(*self.parts.get("gap: name-only part").unwrap_or(&0) as f64)),
                ("absent", num(*self.parts.get("absent: filler unset").unwrap_or(&0) as f64)),
                ("by_options", num(*self.parts.get("realized by options").unwrap_or(&0) as f64)),
            ])),
            ("props", obj([("total", num(self.props_total.len() as f64)), ("honored", num(honored.len() as f64)), ("not_honored", arr(self.props_total.iter().filter(|p| !self.props_used.contains(p)).map(s)))])),
            ("modules", obj([
                ("total", num(self.modules.len() as f64)),
                ("wired", num(wired as f64)),
                ("unwired", arr(self.modules.iter().filter(|(_, src, _)| src == "none").map(|(m, _, _)| s(m)))),
                ("statecharts_from_blocks", num(self.modules.iter().filter(|(_, src, _)| src == "block").count() as f64)),
                ("timers", num(self.modules.iter().map(|(_, _, t)| *t).sum::<usize>() as f64)),
            ])),
            ("outcome", obj([("role_and_name", Json::Bool(self.outcome.unwrap_or(false)))])),
            ("visuals", obj([("theme_targets", num(self.targets as f64)), ("composition_rows", num(0.0)), ("note", s("blocks state no visual rows; parts take role defaults from theme tokens"))])),
            ("constraints", obj([("stated", num(0.0)), ("checked", num(0.0))])),
        ])
    }
}

/// One component on one device: resolves, partial or floor-unsupported.
pub fn status(inst: &Json, cov: &Json) -> (String, Vec<String>) {
    let mut why = vec![];
    if inst.path("floor.absent").and_then(|x| x.as_bool()) == Some(true) {
        return ("absent".into(), vec![inst.path("floor.reach").map(|x| x.text()).unwrap_or_default()]);
    }
    let floor_met = inst.path("floor.met").and_then(|x| x.as_bool()).unwrap_or(false);
    if !floor_met {
        let unmet: Vec<String> = inst.path("floor.needs").map(|n| n.arr().iter().filter(|x| x.bool("met") == Some(false)).map(|x| format!("{} unmet: {}", x.str("need").unwrap_or(""), x.str("remedy").unwrap_or(""))).collect()).unwrap_or_default();
        return ("floor-unsupported".into(), unmet);
    }
    for p in inst.get("picks").map(|x| x.arr()).unwrap_or(&[]) {
        if p.get("picks").map(|x| x.arr().is_empty()).unwrap_or(true) {
            let unknown = p.get("unknown").map(|x| x.arr().len()).unwrap_or(0);
            why.push(if unknown > 0 { format!("{}: no candidate with a stated requirement fits", p.str("slot").unwrap_or("")) } else { format!("{}: no candidate fits this device", p.str("slot").unwrap_or("")) });
        }
    }
    for m in cov.path("modules.unwired").map(|x| x.arr()).unwrap_or(&[]) {
        why.push(format!("module {} has no behavior", m.text()));
    }
    if why.is_empty() {
        ("resolves".into(), why)
    } else {
        ("partial".into(), why)
    }
}
