// Copyright (c) Meta Platforms, Inc. and affiliates.

//! Pairing through axes. A role is a set of independent axes, each with a
//! small set of values. Per role, in axis order: drop the values the device
//! cannot meet, narrow by the rules that require or forbid, add the weights
//! of the rules that prefer, and take the highest score (ties: the declared
//! order). The candidate whose region holds the resulting point names the
//! slot's pick. All of it is data: the `axes: device-axes` block (roles,
//! `dimensions` with their value needs, shared rules, slots, regions) and each component's
//! `axes` list (its role uses, allowed values and own rules).

use crate::cond::{eval, Scope};
use crate::device::Device;
use crate::json::Json;

/// A role's point: one value per axis, or why there is none.
#[derive(Clone, Debug)]
pub enum Outcome {
    Set(String),
    Absent,
    Unresolved,
}

#[derive(Clone, Debug)]
pub struct AxisResult {
    pub axis: String,
    pub outcome: Outcome,
    pub trace: Vec<String>,
}

pub struct RolePoint {
    /// `None`: the role is absent on this device.
    pub axes: Option<Vec<AxisResult>>,
    pub trace: Vec<String>,
}

impl RolePoint {
    pub fn get(&self, axis: &str) -> Option<&str> {
        self.axes.as_ref()?.iter().find(|r| r.axis == axis).and_then(|r| match &r.outcome {
            Outcome::Set(v) => Some(v.as_str()),
            _ => None,
        })
    }
    fn values(&self) -> Vec<(String, String)> {
        self.axes.iter().flatten().filter_map(|r| match &r.outcome {
            Outcome::Set(v) => Some((r.axis.clone(), v.clone())),
            _ => None,
        }).collect()
    }
}

/// Device facts plus the values a role has already set (`axis.<name>`).
struct PointScope<'a> {
    device: &'a dyn Scope,
    point: &'a [(String, String)],
}
impl Scope for PointScope<'_> {
    fn value(&self, src: &str) -> Option<Json> {
        if let Some(a) = src.strip_prefix("axis.") {
            return self.point.iter().find(|(x, _)| x == a).map(|(_, v)| Json::Str(v.clone()));
        }
        self.device.value(src)
    }
}

/// The values a rule names, and what it does with them.
fn effect(rule: &Json) -> Option<(&'static str, Vec<String>, i64)> {
    for k in ["require", "forbid", "prefer"] {
        if let Some(v) = rule.get(k) {
            let w = rule.num("weight").unwrap_or(1.0) as i64;
            return Some((k, v.arr().iter().map(|x| x.text()).collect(), w));
        }
    }
    None
}

fn resolve_axis(block: &Json, role_use: &Json, extra: &[Json], facts: &dyn Scope, axis: &str, point: &[(String, String)]) -> AxisResult {
    let scope = PointScope { device: facts, point };
    let def = block.get("dimensions").or_else(|| block.get("axis")).and_then(|a| a.get(axis));
    let mut trace = vec![];
    if let Some(av) = def.and_then(|d| d.get("available")) {
        if !eval(&scope, av) {
            return AxisResult { axis: axis.into(), outcome: Outcome::Absent, trace: vec![format!("absent: needs {}", crate::resolve::describe(av))] };
        }
    }
    let declared: Vec<String> = role_use
        .path("allow")
        .and_then(|a| a.get(axis))
        .map(|v| v.arr().iter().map(|x| x.text()).collect())
        .unwrap_or_else(|| def.and_then(|d| d.get("values")).map(|v| v.obj().iter().map(|(k, _)| k.clone()).collect()).unwrap_or_default());
    let mut keep: Vec<String> = vec![];
    for v in declared {
        match def.and_then(|d| d.path("values")).and_then(|vs| vs.get(&v)).and_then(|x| x.get("needs")) {
            Some(n) if !eval(&scope, n) => trace.push(format!("drop {v}: needs {}", crate::resolve::describe(n))),
            _ => keep.push(v),
        }
    }
    if keep.is_empty() {
        return AxisResult { axis: axis.into(), outcome: Outcome::Unresolved, trace: { trace.push("nothing feasible".into()); trace } };
    }
    let mut score: Vec<i64> = vec![0; keep.len()];
    let shared = block.get("rules").map(|r| r.arr()).unwrap_or(&[]);
    let own = role_use.get("rules").map(|r| r.arr()).unwrap_or(&[]);
    for r in shared.iter().chain(own.iter()).chain(extra.iter()).filter(|r| r.str("axis") == Some(axis)) {
        if let Some(w) = r.get("when") {
            if !eval(&scope, w) {
                continue;
            }
        }
        let Some((kind, set, weight)) = effect(r) else { continue };
        let why = r.str("why").unwrap_or("");
        match kind {
            "prefer" => {
                for (i, v) in keep.iter().enumerate() {
                    if set.contains(v) {
                        score[i] += weight;
                    }
                }
                if keep.iter().any(|v| set.contains(v)) {
                    trace.push(format!("rule \"{why}\": prefer {} +{weight}", set.join("|")));
                }
            }
            _ => {
                let require = kind == "require";
                let next: Vec<usize> = (0..keep.len()).filter(|&i| set.contains(&keep[i]) == require).collect();
                if next.is_empty() {
                    trace.push(format!("ignored \"{why}\": would leave nothing"));
                } else if next.len() < keep.len() {
                    keep = next.iter().map(|&i| keep[i].clone()).collect();
                    score = next.iter().map(|&i| score[i]).collect();
                    trace.push(format!("rule \"{why}\": keeps {}", keep.join("|")));
                }
            }
        }
    }
    let best = (0..keep.len()).max_by_key(|&i| (score[i], std::cmp::Reverse(i))).unwrap_or(0);
    trace.push(format!("pick {} (score {})", keep[best], score[best]));
    AxisResult { axis: axis.into(), outcome: Outcome::Set(keep[best].clone()), trace }
}

/// The axes of a role, in resolution order.
fn axes_of<'a>(block: &'a Json, role: &str) -> Vec<String> {
    block.path("roles").and_then(|r| r.get(role)).and_then(|r| r.get("axes")).map(|a| a.arr().iter().map(|x| x.text()).collect()).unwrap_or_default()
}

/// The dismissal axes: a layer needs at least one way out.
const WAYS_OUT: &[&str] = &["dismiss-back", "dismiss-outside", "dismiss-drag", "dismiss-close"];

pub fn resolve_role(block: &Json, role_use: &Json, extra: &[Json], facts: &dyn Scope) -> RolePoint {
    if let Some(av) = role_use.get("available") {
        if !eval(&PointScope { device: facts, point: &[] }, av) {
            return RolePoint { axes: None, trace: vec![format!("absent: needs {}", crate::resolve::describe(av))] };
        }
    }
    let role = role_use.str("role").unwrap_or("");
    let mut point: Vec<(String, String)> = vec![];
    let mut out = vec![];
    for axis in axes_of(block, role) {
        let r = resolve_axis(block, role_use, extra, facts, &axis, &point);
        if let Outcome::Set(v) = &r.outcome {
            point.push((axis.clone(), v.clone()));
        }
        out.push(r);
    }
    if role == "layer" && !point.iter().any(|(a, v)| WAYS_OUT.contains(&a.as_str()) && v == "on") {
        if let Some(last) = out.iter_mut().rev().find(|r| WAYS_OUT.contains(&r.axis.as_str()) && !matches!(r.outcome, Outcome::Absent)) {
            last.outcome = Outcome::Unresolved;
            last.trace.push("no way out: no dismissal path is feasible".into());
        }
    }
    RolePoint { axes: Some(out), trace: vec![] }
}

/// The untargeted inputs (no aim: keys, a crank, presses) a value role
/// takes directly, by the intent its mapping uses.
fn direct_claim(device: &Device, role_use: &Json, p: &RolePoint) -> Option<(String, usize)> {
    if role_use.str("role") != Some("value-adjustment") || p.get("capture") != Some("direct") {
        return None;
    }
    let kind = match p.get("mapping")? {
        "relative-continuous" => "adjust-continuous",
        "stepped" if p.get("granularity") == Some("page") => "adjust-page",
        "stepped" => "adjust-step",
        _ => return None,
    };
    let n = device.untargeted_inputs_for(kind);
    (n > 0).then(|| (kind.to_string(), n))
}

/// Every role use of a component, resolved, with the shared allocation of
/// untargeted inputs: an earlier role keeps such an input; a later role that
/// wants it engages to borrow it, or takes another mapping.
pub fn resolve(block: &Json, uses: &[Json], device: &Device, facts: &dyn Scope) -> Vec<(String, RolePoint)> {
    let mut roles: Vec<(String, RolePoint, &Json)> = vec![];
    for u in uses {
        let label = u.str("label").unwrap_or("").to_string();
        let mut p = resolve_role(block, u, &[], facts);
        if let Some((kind, inputs)) = direct_claim(device, u, &p) {
            let holders = roles.iter().filter(|(_, q, qu)| direct_claim(device, qu, q).is_some_and(|(k, _)| k == kind)).count();
            if holders >= inputs {
                let engage = Json::parse(r#"{"axis":"capture","when":{"always":true},"require":["engaged"],"why":"shared untargeted input: engage to borrow it"}"#).unwrap();
                let mut retry = resolve_role(block, u, &[engage], facts);
                if retry.get("capture") != Some("engaged") {
                    let mapping = p.get("mapping").unwrap_or("stepped").to_string();
                    let forbid = Json::parse(&format!(r#"{{"axis":"mapping","when":{{"always":true}},"forbid":["{mapping}"],"why":"shared untargeted input, and engage is not available"}}"#)).unwrap();
                    retry = resolve_role(block, u, &[forbid], facts);
                }
                retry.trace.push("an untargeted input is held by an earlier role".into());
                p = retry;
            }
        }
        roles.push((label, p, u));
    }
    roles.into_iter().map(|(l, p, _)| (l, p)).collect()
}

/// The slot's label and the axes that decide it (all of the role's when the
/// slot names none).
pub fn slot_of(block: &Json, slot: &str) -> Option<(String, Vec<String>)> {
    let s = block.path("slots")?.get(slot)?;
    Some((s.str("label")?.to_string(), s.get("axes").map(|a| a.arr().iter().map(|x| x.text()).collect()).unwrap_or_default()))
}

/// Every axis that decides the slot has a value.
pub fn slot_complete(p: &RolePoint, only: &[String]) -> bool {
    p.axes.iter().flatten().filter(|r| only.is_empty() || only.contains(&r.axis)).all(|r| !matches!(r.outcome, Outcome::Unresolved))
}

/// The trace lines of the axes that decide the slot.
pub fn slot_trace(p: &RolePoint, only: &[String]) -> Vec<String> {
    let mut out = vec![];
    for r in p.axes.iter().flatten().filter(|r| only.is_empty() || only.contains(&r.axis)) {
        let v = match &r.outcome {
            Outcome::Set(v) => v.clone(),
            Outcome::Absent => "absent".into(),
            Outcome::Unresolved => "UNRESOLVED".into(),
        };
        out.push(format!("axis {} = {v}", r.axis));
        out.extend(r.trace.iter().map(|t| format!("  {t}")));
    }
    out.extend(p.trace.iter().cloned());
    out
}

/// The candidate's region holds the point.
pub fn holds(block: &Json, candidate: &str, p: &RolePoint) -> bool {
    let Some(region) = block.path("regions").and_then(|r| r.get(candidate)) else { return false };
    let point = p.values();
    let fits = |r: &Json| r.obj().iter().filter(|(k, _)| k != "or").all(|(axis, ok)| point.iter().any(|(a, v)| a == axis && ok.arr().iter().any(|x| x.as_str() == Some(v))));
    fits(region) || region.get("or").map(|alts| alts.arr().iter().any(fits)).unwrap_or(false)
}
