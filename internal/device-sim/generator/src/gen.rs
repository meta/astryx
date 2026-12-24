// Copyright (c) Meta Platforms, Inc. and affiliates.

//! The generator: a component block becomes a render tree the page turns
//! into DOM, plus the module wiring and the device's picks.
//!
//! Every rule here reads contract data: parts in drawing order, their
//! element per condition, role, fillers, marks, reflected states and theme
//! targets; the outcome's role and name; the modules a component uses and
//! the offers the device pairs. No rule names a component.

use crate::blocks::Blocks;
use crate::cond::{eval, sources, Scope};
use crate::coverage::Tally;
use crate::device::Device;
use crate::json::{arr, num, obj, s, Json};
use crate::modules;
use crate::resolve::{floor_with, pair, Rules};

pub struct Ctx<'a> {
    pub blocks: &'a Blocks,
    pub device: &'a Device,
    pub rules: &'a Rules,
    /// `web` or `react-native`: which `class` props pass through.
    pub platform: &'a str,
    pub read_block_machines: bool,
}

/// Props as a scope (`prop.x`, and context fields a block reads).
struct Props<'a>(&'a [(String, Json)]);
impl Scope for Props<'_> {
    fn value(&self, src: &str) -> Option<Json> {
        let key = src.strip_prefix("prop.").or_else(|| src.strip_prefix("view."))?;
        let mut it = key.splitn(2, '.');
        let head = it.next()?;
        let v = self.0.iter().find(|(n, _)| n == head).map(|(_, v)| v.clone())?;
        match it.next() {
            Some(rest) => v.path(rest).cloned(),
            None => Some(v),
        }
        .filter(|v| !v.is_null())
    }
}

/// ARIA's spelling of a contract role; `None` for roles with no ARIA role.
pub fn aria_role(r: &str) -> Option<String> {
    match r {
        "" | "generic" | "presentation" => None,
        other => Some(other.replace('-', "")),
    }
}

/// The DOM tag for a contract element.
fn tag_of(e: &str) -> &'static str {
    match e {
        "button" => "button",
        "link" => "a",
        "inline" => "span",
        "input" => "input",
        "text-area" => "textarea",
        "heading" => "h2",
        "list" => "ul",
        "list-item" => "li",
        "image" => "img",
        "label" => "label",
        "navigation" => "nav",
        "section" => "section",
        _ => "div",
    }
}

/// Whether an element already is a role, so the role needs no attribute.
fn native(tag: &str, role: &str) -> bool {
    matches!((tag, role), ("button", "button") | ("a", "link") | ("input", "radio") | ("input", "checkbox") | ("input", "text-box") | ("input", "switch"))
}

/// A demo value for a prop the instance does not set: the block's default,
/// or text for required words.
fn demo_value(comp: &str, name: &str, p: &Json) -> Option<Json> {
    if let Some(d) = p.get("default") {
        return Some(d.clone());
    }
    let ty = p.str("type").unwrap_or("");
    if p.bool("required") == Some(true) {
        return Some(match ty {
            "boolean" => Json::Bool(false),
            "number" | "integer" => num(0.0),
            _ if ty.starts_with("enum[") => s(ty[5..].split([',', ']']).next().unwrap_or("")),
            _ if name == "label" || name == "title" => s(words(comp)),
            // A required value starts empty: nothing chosen yet.
            _ => s(""),
        });
    }
    None
}

/// `SomeName` → `Some name`; `startContent` → `Start content`.
pub fn words(id: &str) -> String {
    let mut out = String::new();
    for (i, c) in id.chars().enumerate() {
        if c.is_uppercase() && i > 0 {
            out.push(' ');
            out.extend(c.to_lowercase());
        } else if c == '_' || c == '-' {
            out.push(' ');
        } else if i == 0 {
            out.extend(c.to_uppercase());
        } else {
            out.push(c);
        }
    }
    out
}

/// Part names as ids.
fn slug(x: &str) -> String {
    x.chars().map(|c| if c.is_ascii_alphanumeric() { c.to_ascii_lowercase() } else { '-' }).collect()
}

/// The prop type a filler shows as.
fn filler_kind(ty: &str) -> &'static str {
    let head = ty.split(['[', '(', '{']).next().unwrap_or("");
    match head {
        "text" | "string" | "number" | "integer" | "named" => "text",
        "content" => "content",
        "icon" => "icon",
        "boolean" => "flag",
        _ => "other",
    }
}

/// What a host composition puts inside a component's content: the option
/// component a module binds, the sub-components of the same family, and,
/// for a component that reads then acts, one action.
pub struct Host<'a> {
    pub ctx: &'a Ctx<'a>,
    pub next_id: std::cell::Cell<usize>,
}

impl Host<'_> {
    fn id(&self, base: &str) -> String {
        let n = self.next_id.get() + 1;
        self.next_id.set(n);
        format!("{}-{n}", slug(base))
    }
}

/// Renders one component instance. `props` are the ones the host sets;
/// `ctxs` are the host contexts above it (provider id per context name).
pub fn instance(host: &Host, name: &str, set: Vec<(String, Json)>, ctxs: &[(String, String)], tally: &mut Tally) -> Json {
    let ctx = host.ctx;
    let Some(comp) = ctx.blocks.component(name) else {
        return obj([("gap", s(format!("no contract block for {name}")))]);
    };
    let id = host.id(name);
    let all_props = ctx.blocks.props(comp);
    let mut props: Vec<(String, Json)> = set.clone();
    for (n, p) in &all_props {
        if props.iter().any(|(x, _)| x == n) {
            continue;
        }
        if p.str("class").is_some_and(|c| c != ctx.platform) {
            continue;
        }
        if let Some(v) = demo_value(name, n, p) {
            props.push((n.clone(), v));
        }
    }
    let scope = Props(&props);
    let outcome = comp.get("outcome").cloned().unwrap_or(Json::Null);
    let role = outcome.str("role").unwrap_or("generic").to_string();
    let parts: Vec<(String, Json)> = comp.get("parts").map(|p| p.obj().to_vec()).unwrap_or_default();
    let uses: Vec<(String, Json)> = comp.get("uses").map(|u| u.obj().to_vec()).unwrap_or_default();
    let option_comp: Option<String> = uses.iter().find_map(|(_, u)| u.path("bind.option").map(|x| x.text())).map(|t| t.trim_start_matches("const:").trim_start_matches("text:").to_string());
    let option_role = option_comp.as_deref().and_then(|o| ctx.blocks.component(o)).and_then(|c| c.path("outcome.role")).map(|x| x.text());

    // Which part carries the component's role: a part stating the role, a
    // part whose element is the role natively, or the first part.
    let elem_of = |p: &Json| -> Option<String> {
        let e = p.get("element")?;
        match e {
            Json::Str(x) => Some(x.clone()),
            Json::Obj(kv) => kv.iter().find(|(k, _)| eval(&scope, &Json::Str(k.clone()))).map(|(_, v)| v.text()),
            _ => None,
        }
    };
    let role_part: String = parts
        .iter()
        .find(|(_, p)| p.str("role") == Some(role.as_str()) || p.get("role_by").is_some())
        .or_else(|| parts.iter().find(|(_, p)| elem_of(p).is_some_and(|e| native(tag_of(&e), &role))))
        .map(|(n, _)| n.clone())
        .unwrap_or_else(|| parts.first().map(|(n, _)| n.clone()).unwrap_or_default());
    let root_name = parts.iter().find(|(n, _)| n == "root").or(parts.first()).map(|(n, _)| n.clone()).unwrap_or_default();

    // Labels and descriptions inside the component.
    let label_part = parts.iter().find(|(_, p)| p.get("marks").is_some_and(|m| m.arr().iter().any(|x| x.as_str() == Some("labels")))).map(|(n, _)| n.clone()).or_else(|| parts.iter().find(|(_, p)| matches!(p.str("filled_by"), Some("label") | Some("title"))).map(|(n, _)| n.clone()));
    let describe_parts: Vec<String> = parts.iter().filter(|(_, p)| p.get("marks").is_some_and(|m| m.arr().iter().any(|x| x.as_str() == Some("describes")))).map(|(n, _)| n.clone()).collect();
    let provides: Vec<String> = comp.get("provides").map(|p| p.obj().iter().map(|(k, _)| k.clone()).collect()).unwrap_or_default();

    // Pairing.
    let picks = pair(ctx.device, comp, ctx.rules);
    let fl = floor_with(ctx.device, comp, !uses.is_empty(), Some(ctx.rules));
    let pick_classes: Vec<String> = picks.iter().flat_map(|p| p.picks.iter().map(move |c| format!("pick-{}-{}", p.slot, c))).collect();

    // Modules.
    let mut wiring = vec![];
    for (m, u) in &uses {
        let b = modules::behavior(m, ctx.blocks.module(m), ctx.read_block_machines);
        let binds: Vec<Json> = u
            .get("bind")
            .map(|x| x.obj())
            .unwrap_or(&[])
            .iter()
            .map(|(port, src)| {
                let src = src.text();
                let v = crate::cond::source(&scope, &src);
                obj([("port", s(port)), ("source", s(&src)), ("value", v.unwrap_or(Json::Null))])
            })
            .collect();
        tally.module(name, m, b.source, &b.timers);
        wiring.push(obj([
            ("module", s(m)),
            ("part", s(u.str("part").unwrap_or(&root_name))),
            ("binds", arr(binds)),
            ("event_parts", u.get("event_parts").cloned().unwrap_or(Json::Null)),
            ("machine", b.machine.clone()),
            ("timers", b.timers.clone()),
            ("source", s(b.source)),
        ]));
    }

    // Parts, in drawing order.
    let mut nodes = vec![];
    for (pname, p) in &parts {
        let filled = p.str("filled_by");
        let has_data = p.obj().iter().any(|(k, _)| k != "filled_by");
        let pid = format!("{id}-{}", slug(pname));
        // A part an option component realizes (the group's radio).
        if let (Some(r), Some(orole)) = (p.str("role"), option_role.as_deref()) {
            if r == orole && filled.is_none() {
                tally.part(name, "realized by options");
                continue;
            }
        }
        // A name-only part is a visible gap, unless it carries the role.
        if p.obj().is_empty() && *pname != role_part {
            tally.part(name, "gap: name-only part");
            nodes.push(obj([("gap", s(format!("{pname}: name-only part")))]));
            continue;
        }
        // A filler prop the instance leaves unset: the part is absent.
        let fill_prop = filled.and_then(|f| all_props.iter().find(|(n, _)| n == f));
        let fill_val = filled.and_then(|f| Props(&props).value(&format!("prop.{f}")));
        if filled.is_some() && fill_val.is_none() && filled != Some("children") {
            tally.part(name, "absent: filler unset");
            continue;
        }
        let elem = elem_of(p);
        let tag = elem.as_deref().map(tag_of).unwrap_or(if p.get("target").is_some() || has_data || filled.is_some() { "div" } else { "div" });
        let mut a: Vec<(String, Json)> = vec![("id".into(), s(&pid)), ("data-part".into(), s(pname))];
        let mut reflect: Vec<Json> = vec![];
        if let Some(t) = p.str("target") {
            a.push(("class".into(), s(format!("astryx-{t}"))));
            a.push(("data-target".into(), s(t)));
            tally.token(name, true);
        }
        if tag == "a" {
            a.push(("href".into(), s("#")));
        }
        if tag == "button" {
            a.push(("type".into(), s("button")));
        }
        if tag == "input" {
            let ty = match role.as_str() {
                "radio" => "radio",
                "checkbox" | "switch" => "checkbox",
                _ => "text",
            };
            a.push(("type".into(), s(ty)));
        }
        // Role and name on the role part.
        let is_role_part = *pname == role_part;
        if let Some(rb) = p.get("role_by") {
            reflect.push(obj([("attr", s("role")), ("role_by", rb.clone())]));
        } else if let Some(r) = p.str("role") {
            if let Some(ar) = aria_role(r).filter(|_| !native(tag, r)) {
                a.push(("role".into(), s(ar)));
            }
        } else if is_role_part {
            if let Some(ar) = aria_role(&role).filter(|_| !native(tag, &role)) {
                a.push(("role".into(), s(ar)));
            }
        }
        if is_role_part {
            tally.outcome(name, aria_role(&role).is_some() || role == "generic");
            match outcome.str("name").unwrap_or("unnamed") {
                "visible-label" => match &label_part {
                    Some(lp) if lp != pname => a.push(("aria-labelledby".into(), s(format!("{id}-{}", slug(lp))))),
                    _ if provides.iter().any(|x| x == "layer") => a.push(("aria-labelledby".into(), s(format!("{id}-labels-layer")))),
                    _ => {}
                },
                "label-prop" => {
                    if let Some(l) = Props(&props).value("prop.label") {
                        a.push(("aria-label".into(), s(l.text())));
                    }
                }
                "own" => {
                    if let Some(k) = comp.str("own_name") {
                        a.push(("aria-label".into(), s(words(k.rsplit('.').nth(1).unwrap_or(k)))));
                    }
                }
                _ => {}
            }
            let mut desc: Vec<String> = describe_parts.iter().filter(|d| *d != pname).map(|d| format!("{id}-{}", slug(d))).collect();
            for (cx, prov) in ctxs {
                if cx == "choice" {
                    desc.push(format!("{prov}-describes-choice"));
                }
            }
            if !desc.is_empty() {
                a.push(("aria-describedby".into(), s(desc.join(" "))));
            }
            // The role part carries the module states the root reflects
            // when an element is the role natively (a radio's checked).
            if pname != &root_name {
                if let Some(rp) = parts.iter().find(|(n, _)| *n == root_name).map(|(_, p)| p) {
                    for (state, c) in rp.get("reflects").map(|x| x.obj()).unwrap_or(&[]) {
                        reflect.push(obj([("attr", s(if tag == "input" && state == "checked" { "checked".to_string() } else { format!("aria-{state}") })), ("when", c.clone())]));
                    }
                }
            }
            a.push(("data-role-part".into(), Json::Bool(true)));
        }
        if p.get("labels_provider").is_some() || p.get("describes_provider").is_some() {
            let (k, attr) = if let Some(x) = p.get("labels_provider") { (x.text(), "labels") } else { (p.str("describes_provider").unwrap_or("").to_string(), "describes") };
            if let Some((_, prov)) = ctxs.iter().find(|(c, _)| *c == k) {
                a.retain(|(n, _)| n != "id");
                a.push(("id".into(), s(format!("{prov}-{attr}-{k}"))));
            } else if attr == "describes" {
                a.retain(|(n, _)| n != "id");
                a.push(("id".into(), s(format!("{id}-describes-{k}"))));
            }
        }
        // Reflected states (on the root they stay; a native role part took
        // its copy above).
        let moved_to_role_part = pname == &root_name && role_part != root_name && parts.iter().find(|(n, _)| *n == role_part).and_then(|(_, rp)| elem_of(rp)).is_some_and(|e| native(tag_of(&e), &role));
        if !moved_to_role_part {
            for (state, c) in p.get("reflects").map(|x| x.obj()).unwrap_or(&[]) {
                reflect.push(obj([("attr", s(format!("aria-{state}"))), ("when", c.clone())]));
                let mut used = vec![];
                sources(c, &mut used);
                for u in used {
                    tally.prop_used(name, &u);
                }
            }
        }
        for d in p.get("data").map(|x| x.arr()).unwrap_or(&[]) {
            reflect.push(obj([("attr", s(format!("data-{}", d.str("name").unwrap_or("x")))), ("from", s(d.str("from").unwrap_or("")))]));
        }
        if let Some(e) = p.get("element") {
            let mut used = vec![];
            for (k, _) in e.obj() {
                sources(&Json::Str(k.clone()), &mut used);
            }
            for u in used {
                tally.prop_used(name, &u);
            }
        }
        // Content.
        let mut children = vec![];
        let mut text = Json::Null;
        if let Some(f) = filled {
            tally.prop_used(name, &format!("prop.{f}"));
            let kind = fill_prop.and_then(|(_, fp)| fp.str("type")).map(filler_kind).unwrap_or("text");
            match kind {
                "content" if f == "children" => {
                    let mut down = ctxs.to_vec();
                    for pr in &provides {
                        down.push((pr.clone(), id.clone()));
                    }
                    if uses.iter().any(|(m, _)| m == "choice") {
                        down.push(("choice".into(), id.clone()));
                    }
                    children = host_children(host, name, comp, option_comp.as_deref(), &down, tally);
                }
                "icon" => text = s("◆"),
                "flag" => {}
                _ => text = s(fill_val.map(|v| v.text()).unwrap_or_default()),
            }
        }
        if tag == "input" {
            text = Json::Null;
        }
        let mods: Vec<Json> = uses.iter().filter(|(_, u)| u.str("part").unwrap_or(&root_name) == pname).map(|(m, _)| s(m)).collect();
        tally.part(name, "drawn");
        nodes.push(obj([
            ("tag", s(tag)),
            ("part", s(pname)),
            ("attrs", Json::Obj(a)),
            ("reflect", arr(reflect)),
            ("text", text),
            ("children", arr(children)),
            ("modules", arr(mods)),
            ("filled", filled.map(s).unwrap_or(Json::Null)),
        ]));
    }
    // A component with a `root` part draws its other parts inside it; parts
    // inside an interactive root are inline.
    if let Some(ri) = nodes.iter().position(|n| n.str("part") == Some("root")) {
        let rest: Vec<Json> = nodes.iter().enumerate().filter(|(i, _)| *i != ri).map(|(_, n)| n.clone()).collect();
        let root_tag = nodes[ri].str("tag").unwrap_or("div").to_string();
        let mut root = nodes[ri].clone();
        if let Json::Obj(kv) = &mut root {
            if let Some((_, Json::Arr(kids))) = kv.iter_mut().find(|(k, _)| k == "children") {
                for mut n in rest {
                    if matches!(root_tag.as_str(), "button" | "a") {
                        if let Json::Obj(nk) = &mut n {
                            if let Some((_, t)) = nk.iter_mut().find(|(k, _)| k == "tag") {
                                if t.as_str() == Some("div") {
                                    *t = s("span");
                                }
                            }
                        }
                    }
                    kids.push(n);
                }
            }
        }
        nodes = vec![root];
    }
    // A pick that presents parts the block does not draw (a close control,
    // a sheet's handle) adds them inside the role part.
    for ch in &picks {
        for c in &ch.picks {
            for part in ctx.rules.presents(c) {
                if let Some(Json::Obj(n)) = nodes.iter_mut().find(|n| n.str("part") == Some(role_part.as_str())) {
                    if let Some((_, Json::Arr(kids))) = n.iter_mut().find(|(k, _)| k == "children") {
                        let control = part.contains("control");
                        kids.push(obj([
                            ("tag", s(if control { "button" } else { "div" })),
                            ("part", s(part)),
                            ("attrs", obj([("type", if control { s("button") } else { Json::Null }), ("aria-label", if control { s(words(part)) } else { Json::Null }), ("data-presents", s(c))])),
                            ("reflect", arr([])),
                            ("text", if control { s("×") } else { Json::Null }),
                            ("children", arr([])),
                            ("modules", arr([])),
                        ]));
                    }
                }
            }
        }
    }
    // Honored props: web-only ones pass through on the web.
    for (n, p) in &all_props {
        if p.str("class") == Some(ctx.platform) {
            tally.prop_used(name, &format!("prop.{n}"));
        }
    }
    for (_, u) in &uses {
        for (_, src) in u.get("bind").map(|x| x.obj()).unwrap_or(&[]) {
            tally.prop_used(name, &src.text());
        }
    }
    if outcome.str("name") == Some("label-prop") {
        tally.prop_used(name, "prop.label");
    }
    tally.props_total(name, &all_props);

    obj([
        ("component", s(name)),
        ("id", s(&id)),
        ("role", s(&role)),
        ("role_part", s(&role_part)),
        ("props", Json::Obj(props)),
        ("parts", arr(nodes)),
        ("modules", arr(wiring)),
        ("provides", arr(provides.iter().map(s))),
        ("reads", comp.get("reads").cloned().unwrap_or(Json::Null)),
        ("sequential", s(outcome.str("sequential").unwrap_or(""))),
        ("picks", arr(picks.iter().map(|p| obj([("slot", s(&p.slot)), ("picks", arr(p.picks.iter().map(s))), ("trace", arr(p.trace.iter().map(s))), ("unknown", arr(p.unknown.iter().map(s)))])))),
        ("pick_classes", arr(pick_classes.into_iter().map(Json::Str))),
        ("floor", obj([("met", Json::Bool(fl.met)), ("absent", Json::Bool(fl.absent)), ("reach", s(&fl.reach)), ("needs", arr(fl.needs))])),
    ])
}

/// The content a host puts in a component's `children` slot.
fn host_children(host: &Host, name: &str, comp: &Json, option: Option<&str>, ctxs: &[(String, String)], tally: &mut Tally) -> Vec<Json> {
    let ctx = host.ctx;
    let mut out = vec![];
    if let Some(o) = option {
        for i in 1..=3 {
            let props = vec![("value".to_string(), s(i.to_string())), ("label".to_string(), s(format!("Option {i}")))];
            out.push(obj([("instance", instance(host, o, props, ctxs, tally))]));
        }
        return out;
    }
    // Family members: blocks in the same record folder that read a context
    // this component provides.
    let folder = ctx.blocks.folder(name);
    let provides: Vec<String> = comp.get("provides").map(|p| p.obj().iter().map(|(k, _)| k.clone()).collect()).unwrap_or_default();
    for (m, b) in ctx.blocks.components() {
        if m == name || ctx.blocks.folder(m) != folder {
            continue;
        }
        let reads_ours = b.get("reads").map(|r| r.obj().iter().any(|(k, _)| provides.contains(k))).unwrap_or(false);
        if reads_ours {
            // A part that labels the provider gets words, so the label exists.
            let set: Vec<(String, Json)> = b
                .get("parts")
                .map(|p| p.obj())
                .unwrap_or(&[])
                .iter()
                .filter(|(_, p)| p.get("labels_provider").is_some())
                .filter_map(|(_, p)| p.str("filled_by"))
                .map(|f| (f.to_string(), s(format!("{} title", words(name)))))
                .collect();
            out.push(obj([("instance", instance(host, m, set, ctxs, tally))]));
        }
    }
    out.push(obj([("text", s("Content goes here."))]));
    if comp.path("outcome.sequential").map(|x| x.text()).as_deref() == Some("read-then-actions") {
        if let Some(action) = ctx.blocks.action_component() {
            out.push(obj([("instance", instance(host, &action, vec![("label".into(), s("OK"))], ctxs, tally)), ("closes", Json::Bool(true))]));
        }
    }
    out
}

/// A layer component needs an opener on the host page: one action that
/// opens it.
pub fn opener(host: &Host, layer_name: &str, tally: &mut Tally) -> Option<Json> {
    let action = host.ctx.blocks.action_component()?;
    Some(instance(host, &action, vec![("label".into(), s(format!("Open {}", words(layer_name).to_lowercase())))], &[], tally))
}
