// Copyright (c) Meta Platforms, Inc. and affiliates.

//! Module behavior: one small statechart per module, with its timers, in the
//! shape a module block's `machine` and `timers` take. A block that states
//! its own `machine` replaces the built-in one; a block's `timers` replace
//! the built-in timers of the same name.
//!
//! The page runs these charts with one interpreter (`page/sim.js`); this
//! file runs them too, against each module's traces, so coverage can report
//! traces passing per module. Behaviors are per module, never per component.

use crate::cond::{eval, Scope};
use crate::json::{arr, obj, s, Json};

/// The built-in machines, keyed by module name.
pub fn built_in() -> Vec<(&'static str, Json)> {
    let src = r#"{
 "layer": {
  "machine": {"initial": "closed", "states": {
    "closed": {"on": {"port:open": [{"when": {"set": "port.open"}, "to": "open"}]}},
    "open": {"entry": ["show", "focus:first", "trap-focus"], "exit": ["release-focus", "hide", "focus:opener"],
      "on": {"dismiss-key": [{"do": ["call:onOpenChange(false)"]}],
             "outside-press": [{"when": {"not": {"set": "port.modal"}}, "do": ["call:onOpenChange(false)"]}],
             "press:close-control": [{"do": ["call:onOpenChange(false)"]}],
             "port:open": [{"when": {"unset": "port.open"}, "to": "closed"}]}}}},
  "traces": [
    {"name": "opens, then the back input asks to close", "steps": [["port:open", {"open": true}, ["show", "focus:first"]], ["dismiss-key", {}, ["call:onOpenChange(false)"]], ["port:open", {"open": false}, ["hide", "focus:opener"]]]},
    {"name": "an outside press asks to close unless modal", "steps": [["port:open", {"open": true, "modal": true}, ["show"]], ["outside-press", {}, []]]}
  ]},
 "choice": {
  "machine": {"initial": "idle", "states": {
    "idle": {"entry": ["rove"], "on": {
      "arrow-next": [{"when": {"is": ["port.selectOn", "focus"]}, "do": ["focus:next", "select:focused"]}, {"do": ["focus:next"]}],
      "arrow-prev": [{"when": {"is": ["port.selectOn", "focus"]}, "do": ["focus:prev", "select:focused"]}, {"do": ["focus:prev"]}],
      "activate": [{"when": {"not": {"set": "port.isDisabled"}}, "do": ["select:target"]}],
      "port:value": [{"do": ["rove"]}]}}}},
  "traces": [
    {"name": "arrows choose when selection follows focus", "steps": [["arrow-next", {"selectOn": "focus"}, ["focus:next", "select:focused"]]]},
    {"name": "arrows only move focus otherwise", "steps": [["arrow-next", {"selectOn": "activate"}, ["focus:next"]], ["activate", {}, ["select:target"]]]},
    {"name": "a disabled group chooses nothing", "steps": [["activate", {"isDisabled": true}, []]]}
  ]},
 "roving-focus": {
  "machine": {"initial": "idle", "states": {"idle": {"entry": ["rove"], "on": {
      "arrow-next": [{"do": ["focus:next"]}], "arrow-prev": [{"do": ["focus:prev"]}]}}}},
  "traces": [{"name": "arrows move focus among members", "steps": [["arrow-next", {}, ["focus:next"]], ["arrow-prev", {}, ["focus:prev"]]]}]},
 "disclosure": {
  "machine": {"initial": "closed", "states": {
    "closed": {"entry": ["hide"], "on": {"activate": [{"do": ["call:onOpenChange(true)"]}], "port:open": [{"when": {"set": "port.open"}, "to": "open"}]}},
    "open": {"entry": ["show"], "on": {"activate": [{"do": ["call:onOpenChange(false)"]}], "port:open": [{"when": {"unset": "port.open"}, "to": "closed"}]}}}},
  "traces": [{"name": "activating toggles", "steps": [["activate", {}, ["call:onOpenChange(true)"]], ["port:open", {"open": true}, ["show"]], ["activate", {}, ["call:onOpenChange(false)"]]]}]},
 "reason-tip": {
  "machine": {"initial": "hidden", "states": {
    "hidden": {"on": {"hover-in": [{"when": {"all": [{"set": "port.isDisabled"}, {"set": "port.reason"}]}, "to": "pending"}],
                      "focus-in": [{"when": {"all": [{"set": "port.isDisabled"}, {"set": "port.reason"}]}, "to": "pending"}]}},
    "pending": {"entry": ["start:show-delay"], "on": {"shown": [{"to": "shown"}], "hover-out": [{"to": "hidden", "do": ["stop:show-delay"]}], "focus-out": [{"to": "hidden", "do": ["stop:show-delay"]}]}},
    "shown": {"entry": ["show-tip:reason"], "exit": ["hide-tip"], "on": {"hover-out": [{"to": "hidden"}], "focus-out": [{"to": "hidden"}], "dismiss-key": [{"to": "hidden"}]}}}},
  "timers": {"show-delay": {"after": 500, "fires": "shown"}},
  "traces": [{"name": "a disabled control shows its reason after the delay", "steps": [["hover-in", {"isDisabled": true, "reason": "Locked"}, ["start:show-delay"]], ["shown", {}, ["show-tip:reason"]], ["hover-out", {}, ["hide-tip"]]]},
             {"name": "an enabled control shows nothing", "steps": [["hover-in", {"isDisabled": false, "reason": "Locked"}, []]]}]},
 "truncation-tip": {
  "machine": {"initial": "hidden", "states": {
    "hidden": {"on": {"focus-in": [{"when": {"set": "port.truncated"}, "to": "pending"}],
                      "hover-in": [{"when": {"all": [{"set": "port.truncated"}, {"not": {"set": "port.keyboardOnly"}}]}, "to": "pending"}]}},
    "pending": {"entry": ["start:show-delay"], "on": {"shown": [{"to": "shown"}], "focus-out": [{"to": "hidden", "do": ["stop:show-delay"]}], "hover-out": [{"to": "hidden", "do": ["stop:show-delay"]}]}},
    "shown": {"entry": ["show-tip:text"], "exit": ["hide-tip"], "on": {"focus-out": [{"to": "hidden"}], "hover-out": [{"to": "hidden"}]}}}},
  "timers": {"show-delay": {"after": 500, "fires": "shown"}},
  "traces": [{"name": "truncated text shows in full on keyboard focus", "steps": [["focus-in", {"truncated": true, "keyboardOnly": true}, ["start:show-delay"]], ["shown", {}, ["show-tip:text"]]]},
             {"name": "keyboard-only tips ignore hover", "steps": [["hover-in", {"truncated": true, "keyboardOnly": true}, []]]}]},
 "async-action": {
  "machine": {"initial": "idle", "states": {
    "idle": {"on": {"activate": [{"to": "pending", "do": ["call:action()"]}]}},
    "pending": {"entry": ["busy:on", "start:settle"], "exit": ["busy:off"], "on": {"settled": [{"to": "idle"}], "activate": [{"when": {"set": "port.interruptible"}, "do": ["call:action()"]}]}}}},
  "timers": {"settle": {"after": 800, "fires": "settled"}},
  "traces": [{"name": "pending until the action settles", "steps": [["activate", {}, ["call:action()", "busy:on"]], ["activate", {}, []], ["settled", {}, ["busy:off"]]]}]},
 "live-region": {
  "machine": {"initial": "idle", "states": {"idle": {"on": {"port:message": [{"do": ["announce:port.message"]}]}}}},
  "traces": [{"name": "a new message is announced", "steps": [["port:message", {"message": "Saved"}, ["announce:port.message"]]]}]},
 "dismiss-return": {
  "machine": {"initial": "idle", "states": {"idle": {"on": {"closed": [{"do": ["focus:opener"]}]}}}},
  "traces": [{"name": "closing returns focus to the opener", "steps": [["closed", {}, ["focus:opener"]]]}]},
 "focus-rescue": {
  "machine": {"initial": "idle", "states": {"idle": {"on": {"removed": [{"do": ["focus:first"]}]}}}},
  "traces": [{"name": "focus survives the focused element's removal", "steps": [["removed", {}, ["focus:first"]]]}]},
 "listbox": {
  "machine": {"initial": "idle", "states": {"idle": {"entry": ["rove"], "on": {
      "arrow-next": [{"do": ["focus:next"]}], "arrow-prev": [{"do": ["focus:prev"]}],
      "activate": [{"do": ["select:target"]}]}}}},
  "traces": [{"name": "arrows move the active option; activating chooses it", "steps": [["arrow-next", {}, ["focus:next"]], ["activate", {}, ["select:target"]]]}]},
 "menu": {
  "machine": {"initial": "idle", "states": {"idle": {"entry": ["rove"], "on": {
      "arrow-next": [{"do": ["focus:next"]}], "arrow-prev": [{"do": ["focus:prev"]}],
      "activate": [{"do": ["call:onAction(target)", "call:onOpenChange(false)"]}],
      "dismiss-key": [{"do": ["call:onOpenChange(false)"]}]}}}},
  "traces": [{"name": "choosing an item acts and closes", "steps": [["activate", {}, ["call:onAction(target)", "call:onOpenChange(false)"]]]}]},
 "useMenuPress": {
  "machine": {"initial": "idle", "states": {"idle": {"on": {"activate": [{"do": ["call:onOpenChange(true)"]}]}}}},
  "traces": [{"name": "pressing the trigger opens", "steps": [["activate", {}, ["call:onOpenChange(true)"]]]}]},
 "useMenuHover": {
  "machine": {"initial": "closed", "states": {
    "closed": {"on": {"hover-in": [{"to": "opening"}]}},
    "opening": {"entry": ["start:hover-show"], "on": {"show": [{"to": "open", "do": ["call:onOpenChange(true)"]}], "hover-out": [{"to": "closed", "do": ["stop:hover-show"]}]}},
    "open": {"on": {"hover-out": [{"to": "closing"}]}},
    "closing": {"entry": ["start:hover-hide"], "on": {"hide": [{"to": "closed", "do": ["call:onOpenChange(false)"]}], "hover-in": [{"to": "open", "do": ["stop:hover-hide"]}]}}}},
  "timers": {"hover-show": {"after": 300, "fires": "show"}, "hover-hide": {"after": 300, "fires": "hide"}},
  "traces": [{"name": "hovering opens after a delay and closes after one", "steps": [["hover-in", {}, ["start:hover-show"]], ["show", {}, ["call:onOpenChange(true)"]], ["hover-out", {}, ["start:hover-hide"]], ["hide", {}, ["call:onOpenChange(false)"]]]}]}
}"#;
    let v = Json::parse(src).expect("built-in machines");
    let mut out: Vec<(&'static str, Json)> = vec![];
    for (k, m) in v.obj() {
        let name: &'static str = Box::leak(k.clone().into_boxed_str());
        out.push((name, m.clone()));
    }
    // The menu modules under their earlier names too.
    let alias = |from: &str, to: &'static str, out: &mut Vec<(&'static str, Json)>| {
        if let Some(m) = out.iter().find(|(n, _)| *n == from).map(|(_, m)| m.clone()) {
            out.push((to, m));
        }
    };
    alias("useMenuPress", "menu-press", &mut out);
    alias("useMenuHover", "menu-hover", &mut out);
    out
}

/// A module's behavior: from its block when the block states a machine,
/// else built in. Block timers override built-in timers.
pub struct Behavior {
    pub machine: Json,
    pub timers: Json,
    pub traces: Json,
    /// `block`, `built-in`, or `none`.
    pub source: &'static str,
}

pub fn behavior(name: &str, block: Option<&Json>, read_block_machines: bool) -> Behavior {
    let bi = built_in().into_iter().find(|(n, _)| *n == name).map(|(_, m)| m);
    let block_machine = block.and_then(|b| b.get("machine")).filter(|_| read_block_machines).cloned();
    let mut timers: Vec<(String, Json)> = bi.as_ref().and_then(|m| m.get("timers")).map(|t| t.obj().to_vec()).unwrap_or_default();
    for (k, v) in block.and_then(|b| b.get("timers")).map(|t| t.obj()).unwrap_or(&[]) {
        timers.retain(|(x, _)| x != k);
        timers.push((k.clone(), v.clone()));
    }
    let (machine, source) = match (block_machine, &bi) {
        (Some(m), _) => (m, "block"),
        (None, Some(b)) => (b.get("machine").cloned().unwrap_or(Json::Null), "built-in"),
        (None, None) => (Json::Null, "none"),
    };
    Behavior { machine, timers: Json::Obj(timers), traces: bi.as_ref().and_then(|m| m.get("traces")).cloned().unwrap_or(Json::Arr(vec![])), source }
}

/// The ports a chart reads, as a scope.
struct Ports<'a>(&'a [(String, Json)]);
impl Scope for Ports<'_> {
    fn value(&self, src: &str) -> Option<Json> {
        let k = src.strip_prefix("port.")?;
        self.0.iter().find(|(n, _)| n == k).map(|(_, v)| v.clone()).filter(|v| !v.is_null())
    }
}

/// One step of a chart: the state after `event` and the actions it ran
/// (exit actions, transition actions, then entry actions).
pub fn step(machine: &Json, state: &str, event: &str, ports: &[(String, Json)]) -> (String, Vec<String>) {
    let states = machine.get("states");
    let cur = states.and_then(|x| x.get(state));
    let mut acts = vec![];
    let Some(arms) = cur.and_then(|c| c.path("on").and_then(|o| o.get(event))) else { return (state.to_string(), acts) };
    let arms: Vec<&Json> = match arms {
        Json::Arr(a) => a.iter().collect(),
        one => vec![one],
    };
    let scope = Ports(ports);
    for arm in arms {
        if let Some(w) = arm.get("when") {
            if !eval(&scope, w) {
                continue;
            }
        }
        let to = arm.str("to").map(str::to_string);
        if let Some(to) = &to {
            if to != state {
                acts.extend(cur.and_then(|c| c.get("exit")).map(|e| e.arr().iter().map(|x| x.text()).collect::<Vec<_>>()).unwrap_or_default());
            }
        }
        acts.extend(arm.get("do").map(|d| d.arr().iter().map(|x| x.text()).collect::<Vec<_>>()).unwrap_or_default());
        if let Some(to) = to.filter(|t| t != state) {
            acts.extend(states.and_then(|x| x.get(&to)).and_then(|n| n.get("entry")).map(|e| e.arr().iter().map(|x| x.text()).collect::<Vec<_>>()).unwrap_or_default());
            return (to, acts);
        }
        return (state.to_string(), acts);
    }
    (state.to_string(), acts)
}

/// Runs a module's traces. Each step is `[event, ports, actions]`: the
/// ports change first, and every listed action must run. A step that lists
/// no actions must run none.
pub fn run_traces(b: &Behavior) -> Vec<Json> {
    let mut out = vec![];
    for t in b.traces.arr() {
        let mut state = b.machine.path("initial").map(|x| x.text()).unwrap_or_default();
        let mut ports: Vec<(String, Json)> = vec![];
        let mut ok = true;
        let mut why = String::new();
        for st in t.get("steps").map(|x| x.arr()).unwrap_or(&[]) {
            let a = st.arr();
            let ev = a.first().map(|x| x.text()).unwrap_or_default();
            for (k, v) in a.get(1).map(|x| x.obj()).unwrap_or(&[]) {
                ports.retain(|(n, _)| n != k);
                ports.push((k.clone(), v.clone()));
            }
            let (next, ran) = step(&b.machine, &state, &ev, &ports);
            let want: Vec<String> = a.get(2).map(|x| x.arr().iter().map(|y| y.text()).collect()).unwrap_or_default();
            let pass = if want.is_empty() { ran.is_empty() } else { want.iter().all(|w| ran.contains(w)) };
            if !pass && ok {
                ok = false;
                why = format!("after {ev}: wanted {:?}, ran {:?}", want, ran);
            }
            state = next;
        }
        out.push(obj([("trace", s(t.str("name").unwrap_or(""))), ("pass", Json::Bool(ok)), ("why", if ok { Json::Null } else { s(why) }), ("source", s("own trace"))]));
    }
    out
}

pub fn traces_json(name: &str, b: &Behavior) -> Json {
    let r = run_traces(b);
    let pass = r.iter().filter(|x| x.bool("pass") == Some(true)).count();
    obj([("module", s(name)), ("source", s(b.source)), ("passed", crate::json::num(pass as f64)), ("total", crate::json::num(r.len() as f64)), ("results", arr(r))])
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn every_built_in_trace_passes() {
        for (name, _) in built_in() {
            let b = behavior(name, None, false);
            for r in run_traces(&b) {
                assert_eq!(r.bool("pass"), Some(true), "{name}: {}", r);
            }
        }
    }
    #[test]
    fn block_timers_override() {
        let block = Json::parse(r#"{"timers":{"show-delay":{"after":900,"fires":"shown"}}}"#).unwrap();
        let b = behavior("reason-tip", Some(&block), false);
        assert_eq!(b.timers.path("show-delay.after").and_then(|x| x.as_num()), Some(900.0));
    }
}
