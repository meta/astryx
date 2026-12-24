// Copyright (c) Meta Platforms, Inc. and affiliates.

//! The crude resolver: whether a device meets a component's floor, and which
//! candidate each of the component's offered role slots takes, with a trace
//! line for every decision.
//!
//! A slot's candidates and their requirements come from the
//! `pairing: device-candidates` block when one exists; otherwise from the
//! built-in table below, which states the same requirements as conditions
//! over `device.*` sources.

use crate::cond::{eval, Scope};
use crate::device::Device;
use crate::json::{arr, obj, s, Json};

/// How a slot resolves: `union` keeps every candidate the device supports
/// (all of them stay live); `pick` takes the first supported one in the
/// block's order.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Mode {
    Union,
    Pick,
}

/// Candidate requirements and slot modes.
pub struct Rules {
    pub slots: Vec<(String, Mode)>,
    pub candidates: Vec<(String, Json)>,
    /// The parts a candidate presents for the person to use, when picked.
    pub presents: Vec<(String, Vec<String>)>,
    /// Rank: higher fit first, then lower effort (actions per task), then
    /// the component's own order.
    pub rank: Vec<(String, (u8, u8))>,
    /// The `axes: device-axes` block, when the blocks carry one.
    pub axes: Option<Json>,
    /// Where the rules came from: `blocks` or `built-in`.
    pub source: &'static str,
}

impl Rules {
    pub fn mode(&self, slot: &str) -> Mode {
        self.slots.iter().find(|(s, _)| s == slot).map(|(_, m)| *m).unwrap_or(Mode::Pick)
    }
    fn rank_key(&self, candidate: &str) -> (std::cmp::Reverse<u8>, u8) {
        let (fit, effort) = self.rank.iter().find(|(c, _)| c == candidate).map(|(_, r)| *r).unwrap_or((0, u8::MAX));
        (std::cmp::Reverse(fit), effort)
    }
    pub fn presents(&self, candidate: &str) -> &[String] {
        self.presents.iter().find(|(c, _)| c == candidate).map(|(_, p)| p.as_slice()).unwrap_or(&[])
    }
    pub fn needs(&self, candidate: &str) -> Option<&Json> {
        self.candidates.iter().find(|(c, _)| c == candidate).map(|(_, n)| n)
    }
    /// The rules the blocks state: the pairing table and the axes.
    pub fn from_blocks(blocks: &crate::blocks::Blocks) -> Rules {
        let mut r = Rules::from_block(blocks.pairing());
        r.axes = blocks.axes().cloned();
        r
    }
    /// The rules a `pairing: device-candidates` block states, over the
    /// built-in ones it does not mention.
    pub fn from_block(block: Option<&Json>) -> Rules {
        let mut r = built_in();
        let Some(b) = block else { return r };
        r.source = "blocks";
        for (slot, m) in b.get("slots").map(|x| x.obj()).unwrap_or(&[]) {
            let mode = if m.as_str() == Some("union") { Mode::Union } else { Mode::Pick };
            r.slots.retain(|(s, _)| s != slot);
            r.slots.push((slot.clone(), mode));
        }
        for (c, v) in b.get("candidates").map(|x| x.obj()).unwrap_or(&[]) {
            if let Some(n) = v.get("needs") {
                r.candidates.retain(|(x, _)| x != c);
                r.candidates.push((c.clone(), n.clone()));
            }
            r.rank.retain(|(x, _)| x != c);
            r.rank.push((c.clone(), (v.num("fit").unwrap_or(0.0) as u8, v.num("effort").map(|e| e as u8).unwrap_or(u8::MAX))));
            if let Some(p) = v.get("presents") {
                r.presents.retain(|(x, _)| x != c);
                r.presents.push((c.clone(), p.arr().iter().map(|x| x.text()).collect()));
            }
        }
        r
    }
}

/// The built-in candidate table, in the block's own condition form.
pub fn built_in() -> Rules {
    let union = ["activation", "dismissal", "text-entry", "tip-trigger", "value-adjustment", "date-pick", "row-actions", "scroll-input", "zoom", "pan", "scrub", "chat-send", "palette-open"];
    let slots = union.iter().map(|x| (x.to_string(), Mode::Union)).collect();
    let set = |x: &str| format!(r#"{{"set":"device.{x}"}}"#);
    let any = |xs: &[&str]| format!(r#"{{"any":[{}]}}"#, xs.iter().map(|x| set(x)).collect::<Vec<_>>().join(","));
    let color_not_1bit = r#"{"not":{"is":["device.display.color","one-bit"]}}"#.to_string();
    let wide = r#"{"is":["device.display.wide","true"]}"#.to_string();
    let all = |xs: &[String]| format!(r#"{{"all":[{}]}}"#, xs.join(","));
    let not = |x: String| format!(r#"{{"not":{x}}}"#);
    let aim = set("pointer");
    let table: Vec<(&str, String)> = vec![
        // activation
        ("direct-press", aim.clone()),
        ("focus-activate", all(&[set("focus-mover"), set("select")])),
        ("spoken-name", set("voice")),
        // press feedback
        ("hover-overlay+press-overlay", all(&[set("hover"), set("display"), color_not_1bit.clone()])),
        ("press-overlay", all(&[aim.clone(), set("display"), color_not_1bit.clone()])),
        ("press-invert", all(&[set("select"), set("display")])),
        ("activate-flash", set("display")),
        ("earcon", set("audio")),
        // focus indication
        ("focus-ring-on-keys", all(&[set("focus-mover"), set("display"), color_not_1bit.clone()])),
        ("focus-invert", all(&[set("focus-mover"), set("display")])),
        ("no-focus-indication", not(all(&[set("focus-mover"), set("display")]))),
        // presentation of a layer
        ("centered-modal", all(&[set("display"), wide.clone()])),
        ("anchored-popover", all(&[set("pointer.fine"), set("display"), wide.clone()])),
        ("edge-panel", all(&[set("display"), wide.clone()])),
        ("bottom-sheet", all(&[set("touch"), set("display")])),
        ("lens-card", all(&[set("display"), not(wide.clone())])),
        ("full-screen-focus", set("display")),
        ("spoken", all(&[not(set("display")), set("audio")])),
        // dismissal
        ("back-input", set("back")),
        ("outside-press", aim.clone()),
        ("close-control", all(&[set("display"), any(&["pointer", "touch", "focus-mover"]), set("select")])),
        ("drag-to-dismiss", set("touch")),
        // focus scope
        ("focus-region", set("display")),
        ("conversation-turn", all(&[set("voice"), not(set("display"))])),
        ("menu-scope", all(&[set("display"), any(&["pointer", "touch", "focus-mover"])])),
        // text entry
        ("physical-keys", set("typing")),
        ("touch-keyboard", set("touch")),
        ("dictation", set("voice")),
        ("character-wheel", set("rotary")),
        ("scan-keyboard", set("scanning")),
        ("grid-keyboard", all(&[set("keys"), set("select")])),
        ("handwriting", all(&[set("touch"), set("display")])),
        ("handoff", r#""always""#.to_string()),
        // tips
        ("tip-hover-focus", all(&[set("hover"), set("focus-mover")])),
        ("tip-hover", set("hover")),
        ("tip-focus", set("focus-mover")),
        ("tip-tap", set("touch")),
        ("tip-long-press", set("touch")),
        ("tip-always", all(&[set("display"), wide.clone()])),
        ("tip-described-only", r#""always""#.to_string()),
        ("tip-overlay", set("display")),
        ("tip-inline", set("display")),
        ("tip-announced", set("audio")),
        // values and dates
        ("rotary", set("rotary")),
        ("step-keys", set("keys")),
        ("engage-then-step", all(&[set("keys"), set("select")])),
        ("page-keys", set("typing")),
        ("spoken-set", set("voice")),
        ("assistive-adjust", r#""always""#.to_string()),
        ("date-point", aim.clone()),
        ("date-grid-keys", set("keys")),
        ("date-rotary", set("rotary")),
        ("date-spoken", set("voice")),
        ("date-scan", set("scanning")),
        ("date-choices", set("display")),
        // row actions
        ("assistive-actions", r#""always""#.to_string()),
        ("swipe-reveal", set("touch")),
        ("more-input", set("select")),
        ("actions-control", all(&[set("display"), set("select")])),
        ("spoken-actions", set("voice")),
    ];
    Rules {
        slots,
        candidates: table.into_iter().map(|(c, n)| (c.to_string(), Json::parse(&n).expect("built-in rule"))).collect(),
        presents: vec![("close-control".into(), vec!["close-control".into()]), ("drag-to-dismiss".into(), vec!["handle".into()])],
        rank: vec![],
        axes: None,
        source: "built-in",
    }
}

/// A device's facts, plus the derived `display.wide` the rules use.
struct Facts<'a>(&'a Device);
impl Scope for Facts<'_> {
    fn value(&self, src: &str) -> Option<Json> {
        if src == "device.display.wide" {
            return (self.0.width() >= 600).then(|| Json::Str("true".into()));
        }
        self.0.value(src)
    }
}

/// One slot's result.
pub struct Choice {
    pub slot: String,
    pub picks: Vec<String>,
    pub trace: Vec<String>,
    /// Candidates the rules don't know (missing vocabulary).
    pub unknown: Vec<String>,
}

/// Resolves every slot the component offers. A slot whose role the
/// component declares in its `axes` resolves through the axes (the region
/// that holds the role's point names the pick); any other slot ranks the
/// candidates the device supports by fit, then effort, then the component's
/// order. A `pick` slot takes one candidate; a `union` slot keeps every
/// supported one, the preferred first. A slot whose role is absent on the
/// device is left out.
pub fn pair(device: &Device, component: &Json, rules: &Rules) -> Vec<Choice> {
    let facts = Facts(device);
    let uses: Vec<Json> = component.get("axes").map(|a| a.arr().to_vec()).unwrap_or_default();
    let points = match (&rules.axes, uses.is_empty()) {
        (Some(block), false) => crate::axes::resolve(block, &uses, device, &facts),
        _ => vec![],
    };
    let mut out = vec![];
    for (slot, cands) in component.get("offers").map(|x| x.obj()).unwrap_or(&[]) {
        let ranked = ranked_choice(&facts, slot, cands, rules);
        let via = rules.axes.as_ref().and_then(|block| {
            let (label, only) = crate::axes::slot_of(block, slot)?;
            let p = points.iter().find(|(l, _)| *l == label).map(|(_, p)| p)?;
            Some((block, only, p))
        });
        let Some((block, only, p)) = via else {
            out.push(ranked);
            continue;
        };
        if p.axes.is_none() {
            continue;
        }
        let mut trace = crate::axes::slot_trace(p, &only);
        if !crate::axes::slot_complete(p, &only) {
            trace.push("no candidate: an axis has no feasible value".into());
            out.push(Choice { slot: slot.clone(), picks: vec![], trace, unknown: ranked.unknown });
            continue;
        }
        // Several regions can hold one point: a candidate the device can
        // drive comes first, then rank.
        let held: Vec<String> = cands.arr().iter().map(|c| c.text()).filter(|c| crate::axes::holds(block, c, p)).collect();
        let (mut drivable, mut other): (Vec<String>, Vec<String>) = held.into_iter().partition(|c| rules.needs(c).is_some_and(|n| eval(&facts, n)));
        drivable.sort_by_key(|c| rules.rank_key(c));
        other.sort_by_key(|c| rules.rank_key(c));
        let Some(first) = drivable.into_iter().chain(other).next() else {
            out.push(ranked);
            continue;
        };
        trace.push(format!("region: {first} holds the axis point"));
        let mut picks = vec![first.clone()];
        if rules.mode(slot) == Mode::Union {
            picks.extend(ranked.picks.iter().filter(|c| **c != first).cloned());
        }
        out.push(Choice { slot: slot.clone(), picks, trace, unknown: ranked.unknown });
    }
    out
}

/// One slot by ranking the candidates the device supports.
fn ranked_choice(facts: &Facts, slot: &str, cands: &Json, rules: &Rules) -> Choice {
    let mode = rules.mode(slot);
    let mut ch = Choice { slot: slot.to_string(), picks: vec![], trace: vec![], unknown: vec![] };
    let mut kept: Vec<String> = vec![];
    for c in cands.arr() {
        let c = c.text();
        match rules.needs(&c) {
            None => {
                ch.trace.push(format!("drop {c}: no requirement stated for it"));
                ch.unknown.push(c);
            }
            Some(n) if eval(facts, n) => {
                ch.trace.push(format!("fits {c}: device has {}", describe(n)));
                kept.push(c);
            }
            Some(n) => ch.trace.push(format!("drop {c}: needs {}", describe(n))),
        }
    }
    kept.sort_by_key(|c| rules.rank_key(c));
    match (mode, kept.first()) {
        (_, None) => ch.trace.push("nothing fits".into()),
        (Mode::Pick, Some(first)) => {
            ch.trace.push(format!("pick {first}: best fit, then least effort"));
            ch.picks.push(first.clone());
        }
        (Mode::Union, Some(first)) => {
            ch.trace.push(format!("keep all {} (union); preferred {first}", kept.len()));
            ch.picks = kept.clone();
        }
    }
    ch
}

/// A condition in short words: `pointer or touch`, `not 1bit`.
pub fn describe(c: &Json) -> String {
    match c {
        Json::Str(s) => s.clone(),
        Json::Obj(kv) if kv.len() == 1 => {
            let (k, v) = &kv[0];
            let w = |x: &Json| describe(x);
            match k.as_str() {
                "set" => v.text().trim_start_matches("device.").to_string(),
                "unset" => format!("no {}", v.text().trim_start_matches("device.")),
                "is" => {
                    let a = v.arr();
                    format!("{} {}", a.first().map(|x| x.text()).unwrap_or_default().trim_start_matches("device."), a.get(1).map(|x| x.text()).unwrap_or_default())
                }
                "min" | "below" => {
                    let a = v.arr();
                    let src = a.first().map(|x| x.text()).unwrap_or_default();
                    format!("{} {} {}", src.trim_start_matches("device."), if k == "min" { ">=" } else { "<" }, a.get(1).map(|x| x.text()).unwrap_or_default())
                }
                "always" => "nothing".into(),
                "all" => v.arr().iter().map(w).collect::<Vec<_>>().join(" and "),
                "any" => format!("({})", v.arr().iter().map(w).collect::<Vec<_>>().join(" or ")),
                "not" => format!("not {}", w(v)),
                _ => k.clone(),
            }
        }
        other => other.to_string(),
    }
}

/// The floor. A component is reached by targeting (point, step, name or
/// scan) with something that activates and a way back (a back input, or a
/// pointer when the component's dismissal pairs); or, with no targeting,
/// through the context route (its sequential form, accepted by a press). An
/// interactive component on a device with no input is not generated
/// (absent), and a component with nothing to act on is only presented.
pub struct Floor {
    pub met: bool,
    pub reach: String,
    pub needs: Vec<Json>,
    pub absent: bool,
}

/// Roles a person never acts on: they only need to be presented.
const DISPLAY_ROLES: &[&str] = &["generic", "presentation", "image", "separator", "progress-bar", "status", "heading", "article", "region", "list", "list-item", "group", "row-group", "row", "cell", "column-header", "table", "navigation", "tooltip"];

pub fn floor(device: &Device, component: &Json, uses_modules: bool) -> Floor {
    floor_with(device, component, uses_modules, None)
}

pub fn floor_with(device: &Device, component: &Json, uses_modules: bool, rules: Option<&Rules>) -> Floor {
    let role = component.path("outcome.role").map(|x| x.text()).unwrap_or_default();
    let interactive = !DISPLAY_ROLES.contains(&role.as_str()) || component.get("offers").is_some() || uses_modules;
    let presents = device.display.is_some() || device.audio;
    let need = |id: &str, met: bool, by: Vec<String>, remedy: &str| obj([("need", s(id)), ("met", Json::Bool(met)), ("by", arr(by.into_iter().map(Json::Str))), ("remedy", if met { Json::Null } else { s(remedy) })]);
    if !interactive {
        let n = vec![need("present", presents, vec![], "Add a display or speech output.")];
        return Floor { met: presents, reach: if presents { "displayed: nothing to act on".into() } else { "absent: nothing can present it".into() }, needs: n, absent: !presents };
    }
    if !device.has_input() {
        return Floor { met: true, reach: "absent: no input: interactive components are not generated (read-only display)".into(), needs: vec![], absent: true };
    }
    let mut ways: Vec<String> = vec![];
    // A pointer targets only what a screen shows.
    let points = (device.pointer() || device.touch()) && device.display.is_some();
    if points {
        ways.push("pointer".into());
    }
    for i in &device.inputs {
        match i.kind {
            crate::device::InputKind::Stepped => ways.push(if i.dims >= 2 { "focus2d".into() } else { "focus1d".into() }),
            crate::device::InputKind::Rotary => ways.push("focus1d".into()),
            crate::device::InputKind::Voice => ways.push("name".into()),
            crate::device::InputKind::Scanning => ways.push("scan".into()),
            _ => {}
        }
    }
    ways.dedup();
    let activates = device.intent("activate");
    if !ways.is_empty() {
        // A way back: the device's own, or a pointer when the component's
        // dismissal pairs (or it has no dismissal to pair).
        let back = device.intent("dismiss")
            || ((device.pointer() || device.touch())
                && match (component.path("offers.dismissal"), rules) {
                    (None, _) => true,
                    (Some(_), Some(r)) => pair(device, component, r).iter().find(|c| c.slot == "dismissal").map(|c| !c.picks.is_empty()).unwrap_or(true),
                    (Some(_), None) => true,
                });
        let needs = vec![
            need("reach", true, ways.clone(), ""),
            need("commit", activates, vec![], "Add a select press, or let a pointer, voice or scanning activate."),
            need("back", back, vec![], "Add a back input: without one, the person cannot leave."),
        ];
        return Floor { met: activates && back, reach: format!("targeted: {}", ways.join(", ")), needs, absent: false };
    }
    // No targeting: the context route. Back alone never commits.
    let accepts = device.intent("activate");
    let seq = component.path("outcome.sequential").map(|x| x.text()).unwrap_or_default();
    let needs = vec![need("reach", false, vec![], "Add a direction pad, a pointer, voice or scanning: nothing can aim at an element.")];
    if !accepts {
        return Floor { met: false, reach: "unreachable: no targeting and nothing accepts (back alone never commits)".into(), needs, absent: false };
    }
    if seq.is_empty() {
        return Floor { met: false, reach: "unreachable: no sequential form for the context route".into(), needs, absent: false };
    }
    Floor { met: true, reach: format!("context route: {seq}, accept by activate"), needs, absent: false }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::device::presets;
    fn comp() -> Json {
        Json::parse(r#"{"outcome":{"role":"button","sequential":"confirm"},"offers":{"activation":["direct-press","focus-activate","spoken-name"],"focus-indication":["focus-ring-on-keys","focus-invert","no-focus-indication"],"mystery":["warp-drive"]}}"#).unwrap()
    }
    #[test]
    fn pairs_per_device() {
        let d = presets();
        let r = built_in();
        let tv = pair(&d[2], &comp(), &r);
        assert_eq!(tv[0].picks, vec!["focus-activate"]);
        assert_eq!(tv[1].picks, vec!["focus-ring-on-keys"]);
        let crank = pair(&d[3], &comp(), &r);
        assert_eq!(crank[1].picks, vec!["focus-invert"], "1-bit display inverts");
        let phone = pair(&d[1], &comp(), &r);
        assert_eq!(phone[1].picks, vec!["no-focus-indication"]);
        assert_eq!(phone[2].unknown, vec!["warp-drive"]);
        assert!(floor(&d[4], &comp(), false).met, "voice names, activates and dismisses");
        // A select press and a dial with no screen: the dial aims, but
        // nothing goes back.
        let dial = crate::device::profile(&Json::parse(r#"{"facets":{"pointer":"none","keys":"none","buttons":"select","rotary":1,"voice":0,"scanning":0,"screen":"none"}}"#).unwrap()).unwrap();
        assert!(!floor(&dial, &comp(), false).met);
        let none = crate::device::profile(&Json::parse(r#"{"facets":{"pointer":"none","keys":"none","buttons":"none","rotary":0,"voice":0,"scanning":0,"screen":"phone"}}"#).unwrap()).unwrap();
        let f = floor(&none, &comp(), false);
        assert!(f.met && f.absent);
    }
}
