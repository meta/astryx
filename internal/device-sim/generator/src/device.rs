// Copyright (c) Meta Platforms, Inc. and affiliates.

//! A device as facets: the inputs it has and the outputs it presents on.
//! Devices are invented from facets, never named products.

use crate::cond::Scope;
use crate::json::{arr, num, obj, s, Json};

#[derive(Clone, Debug, PartialEq)]
pub enum InputKind {
    /// A pointer that aims (mouse, trackpad). `fine` and `hover` say how.
    Pointer,
    /// Touch on the screen: coarse aim, no hover.
    Touch,
    /// Stepped keys: arrows or a direction pad (`dims` 1 or 2).
    Stepped,
    /// A rotary input: a crank, crown or wheel.
    Rotary,
    /// A press with a role (`select`, `back`, `more`, or a reserved one).
    Press,
    /// Speech: names elements and says commands.
    Voice,
    /// Assistive scanning: one switch steps and selects.
    Scanning,
}

#[derive(Clone, Debug)]
pub struct Input {
    pub id: String,
    pub kind: InputKind,
    pub fine: bool,
    pub hover: bool,
    pub dims: u8,
    pub role: String,
    /// The keyboard keys this input answers to in the simulator.
    pub keys: Vec<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Color {
    Full,
    Gray,
    OneBit,
}

#[derive(Clone, Debug)]
pub struct Display {
    pub width: u32,
    pub height: u32,
    pub round: bool,
    pub color: Color,
    pub slow: bool,
    /// Physical width and viewing distance: legible text follows the
    /// visual angle, not pixels.
    pub width_mm: u32,
    pub viewing_cm: u32,
    /// `emissive`, `reflective` or `additive` (see-through).
    pub light: String,
}

/// Comfortable height of one line and advance of one character, in degrees
/// of visual angle.
const LINE_DEG: f64 = 0.5;
const CHAR_DEG: f64 = 0.25;

impl Display {
    /// Comfortable lines and characters per line at the default text size.
    pub fn legible(&self) -> (u32, u32) {
        let d = self.viewing_cm as f64 * 10.0;
        let w = self.width_mm as f64;
        let h = w * self.height as f64 / self.width.max(1) as f64;
        let angle = |side: f64| 2.0 * (side / (2.0 * d)).atan().to_degrees();
        let scale = if self.light == "additive" { 2.0 } else { 1.0 };
        ((angle(h) / (LINE_DEG * scale)) as u32, (angle(w) / (CHAR_DEG * scale)) as u32)
    }
}

#[derive(Clone, Debug)]
pub struct Device {
    pub id: String,
    pub name: String,
    pub inputs: Vec<Input>,
    pub display: Option<Display>,
    pub audio: bool,
}

impl Device {
    fn any(&self, k: InputKind) -> bool {
        self.inputs.iter().any(|i| i.kind == k)
    }
    pub fn pointer(&self) -> bool {
        self.any(InputKind::Pointer)
    }
    pub fn touch(&self) -> bool {
        self.any(InputKind::Touch)
    }
    pub fn hover(&self) -> bool {
        self.inputs.iter().any(|i| i.kind == InputKind::Pointer && i.hover)
    }
    pub fn keys(&self) -> bool {
        self.any(InputKind::Stepped)
    }
    /// A keyboard that types (a stepped input with two dimensions on a
    /// device that also has a fine pointer, the desktop case).
    pub fn typing(&self) -> bool {
        self.inputs.iter().any(|i| i.kind == InputKind::Stepped && i.keys.iter().any(|k| k == "type"))
    }
    pub fn rotary(&self) -> bool {
        self.any(InputKind::Rotary)
    }
    pub fn voice(&self) -> bool {
        self.any(InputKind::Voice)
    }
    pub fn scanning(&self) -> bool {
        self.any(InputKind::Scanning)
    }
    pub fn press(&self, role: &str) -> bool {
        self.inputs.iter().any(|i| i.kind == InputKind::Press && i.role == role)
    }
    /// Something that moves focus from element to element.
    pub fn focus_mover(&self) -> bool {
        self.keys() || self.rotary() || self.scanning()
    }
    /// Something that commits (activates) the targeted element.
    pub fn select(&self) -> bool {
        self.pointer() || self.touch() || self.voice() || self.scanning() || self.press("select")
    }
    /// Something that goes back (dismisses).
    pub fn back(&self) -> bool {
        self.press("back") || self.voice() || self.scanning()
    }
    /// Whether some input produces this intent: a pointer activates, sets
    /// values, scrolls, presses and (when it can) hovers; stepped keys move
    /// focus; a select press activates and presses, a back press dismisses;
    /// a rotary adjusts, scrolls and moves focus; speech activates, runs
    /// named actions, sets values and dismisses; scanning moves focus,
    /// activates, dismisses, runs named actions and presses.
    pub fn intent(&self, k: &str) -> bool {
        self.inputs.iter().any(|i| {
            let list: &[&str] = match i.kind {
                InputKind::Pointer | InputKind::Touch if i.hover => &["activate", "set-value", "scroll", "press", "hover"],
                InputKind::Pointer | InputKind::Touch => &["activate", "set-value", "scroll", "press"],
                InputKind::Stepped if i.keys.iter().any(|x| x == "type") => &["move-focus", "adjust-page", "set-value"],
                InputKind::Stepped => &["move-focus"],
                InputKind::Press if i.role == "select" => &["activate", "press"],
                InputKind::Press if i.role == "back" => &["dismiss"],
                InputKind::Press => &[],
                InputKind::Rotary => &["adjust-continuous", "scroll", "move-focus"],
                InputKind::Voice => &["activate", "named-action", "set-value", "dismiss"],
                InputKind::Scanning => &["move-focus", "activate", "dismiss", "named-action", "press"],
            };
            list.contains(&k)
        })
    }
    /// Inputs with no aim on the output (keys, a crank, presses) that
    /// produce this intent: each reaches one claimant at a time.
    pub fn untargeted_inputs_for(&self, k: &str) -> usize {
        self.inputs.iter().filter(|i| !matches!(i.kind, InputKind::Pointer | InputKind::Touch)).filter(|i| Device { inputs: vec![(*i).clone()], ..self.clone() }.intent(k)).count()
    }
    pub fn has_input(&self) -> bool {
        !self.inputs.is_empty()
    }
    pub fn width(&self) -> u32 {
        self.display.as_ref().map(|d| d.width).unwrap_or(0)
    }

    pub fn to_json(&self) -> Json {
        obj([
            ("id", s(&self.id)),
            ("name", s(&self.name)),
            (
                "inputs",
                arr(self.inputs.iter().map(|i| {
                    obj([
                        ("id", s(&i.id)),
                        ("kind", s(kind_name(&i.kind))),
                        ("fine", Json::Bool(i.fine)),
                        ("hover", Json::Bool(i.hover)),
                        ("dims", num(i.dims)),
                        ("role", s(&i.role)),
                        ("keys", arr(i.keys.iter().map(s))),
                    ])
                })),
            ),
            (
                "display",
                match &self.display {
                    None => Json::Null,
                    Some(d) => obj([
                        ("width", num(d.width)),
                        ("height", num(d.height)),
                        ("shape", s(if d.round { "round" } else { "rect" })),
                        ("color", s(match d.color {
                            Color::Full => "full",
                            Color::Gray => "gray",
                            Color::OneBit => "one-bit",
                        })),
                        ("refresh", s(if d.slow { "slow" } else { "fast" })),
                    ]),
                },
            ),
            ("audio", Json::Bool(self.audio)),
            ("facts", self.facts()),
        ])
    }

    /// The device sources conditions read, as one object.
    pub fn facts(&self) -> Json {
        let b = Json::Bool;
        let typing = self.typing();
        let aims = self.pointer() || self.touch();
        let fine = self.inputs.iter().any(|i| i.kind == InputKind::Pointer && i.fine);
        // A coarse pointer is a finger on the surface.
        let coarse = self.touch() || self.inputs.iter().any(|i| i.kind == InputKind::Pointer && !i.fine);
        let first_coarse = self.inputs.iter().find(|i| matches!(i.kind, InputKind::Pointer | InputKind::Touch)).is_some_and(|i| i.kind == InputKind::Touch || !i.fine);
        let room = self.display.as_ref().map(|d| d.legible());
        let see_through = self.display.as_ref().is_some_and(|d| d.light == "additive");
        let one_bit = self.display.as_ref().is_some_and(|d| d.color == Color::OneBit);
        let intent = |k: &str| self.intent(k);
        let mut kv = vec![
            // Any pointer, touch included, as the pairing vocabulary counts it.
            ("pointer", b(aims)),
            ("pointer.fine", b(fine)),
            ("pointer.coarse", b(coarse)),
            ("fine-pointer", b(fine)),
            ("coarse-pointer", b(aims && !fine)),
            ("direct-contact", b(coarse)),
            ("primary-coarse", b(first_coarse)),
            ("hold-to-activate", b(aims || self.press("select"))),
            ("continuous-relative", b(self.rotary())),
            ("more-input", b(self.press("more"))),
            ("types-characters", b(typing)),
            ("room-for-a-layer", b(room.is_some_and(|(l, c)| c >= 32 && l >= 8))),
            ("room-for-one-thing", b(room.is_some_and(|(l, c)| c < 32 || l < 8))),
            ("compact", b(room.is_some_and(|(_, c)| c < 80))),
            ("see-through", b(see_through)),
            ("head-worn", b(see_through)),
            ("one-bit", b(one_bit)),
            ("low-color", b(one_bit)),
            ("slow-refresh", b(self.display.as_ref().is_some_and(|d| d.slow))),
            ("round", b(self.display.as_ref().is_some_and(|d| d.round))),
            ("emissive", b(self.display.as_ref().is_some_and(|d| d.light == "emissive"))),
            ("intent.move-focus", b(intent("move-focus"))),
            ("intent.activate", b(intent("activate"))),
            ("intent.dismiss", b(intent("dismiss"))),
            ("intent.adjust-step", b(intent("adjust-step"))),
            ("intent.adjust-continuous", b(intent("adjust-continuous"))),
            ("intent.adjust-page", b(intent("adjust-page"))),
            ("intent.set-value", b(intent("set-value"))),
            ("intent.named-action", b(intent("named-action"))),
            ("intent.hover", b(intent("hover"))),
            ("intent.press", b(intent("press"))),
            ("intent.scroll", b(intent("scroll"))),
            ("language", b(self.voice())),
            ("assistive-tech", b(self.scanning())),
            ("haptics", b(false)),
            ("touch", b(self.touch())),
            ("hover", b(self.hover())),
            ("keys", b(self.keys())),
            ("typing", b(typing)),
            ("rotary", b(self.rotary())),
            ("voice", b(self.voice())),
            ("scanning", b(self.scanning())),
            ("focus-mover", b(self.focus_mover())),
            ("select", b(self.select())),
            ("back", b(self.back())),
            ("display", b(self.display.is_some())),
            ("audio", b(self.audio)),
        ];
        if let Some(d) = &self.display {
            kv.push(("display.color", s(match d.color {
                Color::Full => "full",
                Color::Gray => "gray",
                Color::OneBit => "one-bit",
            })));
            kv.push(("display.width", num(d.width)));
            kv.push(("display.height", num(d.height)));
            let (lines, cols) = d.legible();
            kv.push(("display.legible-columns", num(cols)));
            kv.push(("display.legible-lines", num(lines)));
            kv.push(("display.screen-columns", num(cols)));
            kv.push(("display.screen-lines", num(lines)));
            kv.push(("display.light", s(&d.light)));
            kv.push(("display.refresh", s(if d.slow { "slow" } else { "fast" })));
        }
        Json::Obj(kv.into_iter().map(|(k, v)| (k.to_string(), v)).collect())
    }
}

impl Scope for Device {
    fn value(&self, src: &str) -> Option<Json> {
        let key = src.strip_prefix("device.")?;
        let f = self.facts();
        let v = f.get(key)?.clone();
        (v != Json::Bool(false)).then_some(v)
    }
}

fn kind_name(k: &InputKind) -> &'static str {
    match k {
        InputKind::Pointer => "pointer",
        InputKind::Touch => "touch",
        InputKind::Stepped => "stepped",
        InputKind::Rotary => "rotary",
        InputKind::Press => "press",
        InputKind::Voice => "voice",
        InputKind::Scanning => "scanning",
    }
}

/// Builds a device from JSON. It takes the input shape the device explorer
/// already uses (`inputs`, `display`, `audio`) and a `facets` shorthand.
pub fn profile(spec: &Json) -> Result<Device, String> {
    if let Some(f) = spec.get("facets") {
        return from_facets(spec, f);
    }
    let mut inputs = vec![];
    for (n, i) in spec.get("inputs").map(|x| x.arr()).unwrap_or(&[]).iter().enumerate() {
        let id = i.str("id").filter(|x| !x.trim().is_empty()).map(str::to_string).unwrap_or(format!("input {}", n + 1));
        if inputs.iter().any(|x: &Input| x.id == id) {
            return Err(format!("two inputs are named {id}"));
        }
        let kind = match i.str("kind").ok_or("an input needs a kind")? {
            "pointer" => InputKind::Pointer,
            "touch" => InputKind::Touch,
            "stepped" | "keys" | "dpad" => InputKind::Stepped,
            "rotary" | "crank" => InputKind::Rotary,
            "press" => InputKind::Press,
            "voice" => InputKind::Voice,
            "scanning" | "switch" => InputKind::Scanning,
            other => return Err(format!("unknown input kind {other}")),
        };
        let keys = i.get("keys").map(|k| k.arr().iter().map(|x| x.text()).collect()).unwrap_or_else(|| default_keys(&kind, i.str("role").unwrap_or("select")));
        inputs.push(Input {
            id,
            fine: i.str("precision") == Some("fine") || i.bool("fine").unwrap_or(false),
            hover: i.bool("hover").unwrap_or(false),
            dims: i.num("dims").unwrap_or(2.0) as u8,
            role: i.str("role").unwrap_or("select").to_string(),
            kind,
            keys,
        });
    }
    let display = match spec.get("display") {
        Some(d @ Json::Obj(_)) => Some(Display {
            width: d.num("width").unwrap_or(390.0).max(1.0) as u32,
            height: d.num("height").unwrap_or(844.0).max(1.0) as u32,
            round: d.str("shape") == Some("round"),
            color: match d.str("color") {
                Some("1bit") | Some("one-bit") => Color::OneBit,
                Some("gray") => Color::Gray,
                _ => Color::Full,
            },
            slow: d.str("refresh") == Some("slow"),
            width_mm: d.num("width_mm").unwrap_or(70.0).max(1.0) as u32,
            viewing_cm: d.num("viewing_cm").unwrap_or(30.0).max(1.0) as u32,
            light: d.str("light").unwrap_or("emissive").to_string(),
        }),
        _ => None,
    };
    Ok(Device {
        id: spec.str("id").unwrap_or("custom").to_string(),
        name: spec.str("name").filter(|x| !x.trim().is_empty()).unwrap_or("Custom device").to_string(),
        inputs,
        audio: spec.bool("audio").unwrap_or(display.is_none()),
        display,
    })
}

fn default_keys(kind: &InputKind, role: &str) -> Vec<String> {
    let v: &[&str] = match kind {
        InputKind::Stepped => &["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"],
        InputKind::Rotary => &["wheel", "[", "]"],
        InputKind::Press if role == "select" => &["Enter", " "],
        InputKind::Press if role == "back" => &["Escape", "Backspace"],
        InputKind::Scanning => &[" "],
        _ => &[],
    };
    v.iter().map(|x| x.to_string()).collect()
}

/// The device explorer's facet keys: pointer none|fine|coarse, keys
/// none|2d, buttons none|select|select+back, rotary 0|1, voice 0|1,
/// scanning 0|1, screen none|small-round|small-square|phone|large-far|see-through.
fn from_facets(spec: &Json, f: &Json) -> Result<Device, String> {
    let mut inputs = vec![];
    let mut add = |kind: InputKind, id: &str, fine: bool, hover: bool, role: &str| {
        let keys = default_keys(&kind, role);
        inputs.push(Input { id: id.into(), kind, fine, hover, dims: 2, role: role.into(), keys });
    };
    match f.str("pointer") {
        Some("fine") => add(InputKind::Pointer, "pointer", true, true, "select"),
        Some("coarse") => add(InputKind::Touch, "touch", false, false, "select"),
        Some("touch") => add(InputKind::Touch, "touch", false, false, "select"),
        _ => {}
    }
    if f.str("keys") == Some("2d") {
        add(InputKind::Stepped, "direction pad", false, false, "select");
    }
    match f.str("buttons") {
        Some("select") => add(InputKind::Press, "select", false, false, "select"),
        Some("select+back") => {
            add(InputKind::Press, "select", false, false, "select");
            add(InputKind::Press, "back", false, false, "back");
        }
        _ => {}
    }
    if f.num("rotary").unwrap_or(0.0) > 0.0 || f.bool("rotary") == Some(true) {
        add(InputKind::Rotary, "rotary", false, false, "select");
    }
    if f.num("voice").unwrap_or(0.0) > 0.0 || f.bool("voice") == Some(true) {
        add(InputKind::Voice, "voice", false, false, "select");
    }
    if f.num("scanning").unwrap_or(0.0) > 0.0 || f.bool("scanning") == Some(true) {
        add(InputKind::Scanning, "switch", false, false, "select");
    }
    let screen = |round: bool, w: u32, h: u32, mm: u32, cm: u32, light: &str| Some(Display { width: w, height: h, round, color: Color::Full, slow: false, width_mm: mm, viewing_cm: cm, light: light.into() });
    let display = match f.str("screen").unwrap_or("phone") {
        "none" => None,
        "small-round" => screen(true, 396, 396, 33, 30, "emissive"),
        "small-square" => screen(false, 200, 200, 30, 35, "reflective"),
        "desktop" => screen(false, 1440, 900, 340, 60, "emissive"),
        "large-far" => screen(false, 1920, 1080, 1210, 300, "emissive"),
        "see-through" => screen(false, 600, 600, 20, 100, "additive"),
        _ => screen(false, 390, 844, 70, 30, "emissive"),
    };
    Ok(Device {
        id: spec.str("id").unwrap_or("facets").to_string(),
        name: spec.str("name").unwrap_or("Facet device").to_string(),
        inputs,
        // Speech output always: a screenless device presents by speech.
        audio: true,
        display,
    })
}

/// The invented devices version 1 runs on.
pub fn presets() -> Vec<Device> {
    let src = r#"[
 {"id":"desktop","name":"Pointer desktop","display":{"width":1024,"height":640,"width_mm":340,"viewing_cm":60,"color":"full"},"audio":true,
  "inputs":[{"id":"mouse","kind":"pointer","precision":"fine","hover":true},
            {"id":"keyboard","kind":"stepped","dims":2,"keys":["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","type"]},
            {"id":"enter","kind":"press","role":"select","keys":["Enter"," "]},
            {"id":"escape","kind":"press","role":"back","keys":["Escape"]}]},
 {"id":"phone","name":"Touch phone","display":{"width":390,"height":740,"width_mm":70,"viewing_cm":30,"color":"full"},"audio":true,
  "inputs":[{"id":"screen","kind":"touch"}]},
 {"id":"tv","name":"Direction-pad TV","display":{"width":1280,"height":720,"width_mm":1210,"viewing_cm":300,"color":"full"},"audio":true,
  "inputs":[{"id":"direction pad","kind":"stepped","dims":2},
            {"id":"ok","kind":"press","role":"select"},
            {"id":"back","kind":"press","role":"back"}]},
 {"id":"crank","name":"Crank handheld","display":{"width":400,"height":240,"width_mm":56,"viewing_cm":30,"color":"one-bit","refresh":"slow","light":"reflective"},"audio":false,
  "inputs":[{"id":"crank","kind":"rotary"},
            {"id":"A","kind":"press","role":"select"},
            {"id":"B","kind":"press","role":"back"}]},
 {"id":"speaker","name":"Screenless voice speaker","display":null,"audio":true,
  "inputs":[{"id":"voice","kind":"voice"}]},
 {"id":"sign","name":"Read-only display sign","display":{"width":800,"height":480,"width_mm":160,"viewing_cm":80,"color":"gray","refresh":"slow","light":"reflective"},"audio":false,
  "inputs":[]}
]"#;
    Json::parse(src).unwrap().arr().iter().map(|d| profile(d).unwrap()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn presets_parse() {
        let p = presets();
        assert_eq!(p.len(), 6);
        assert!(p[2].focus_mover() && p[2].back() && !p[2].pointer());
        assert!(p[4].display.is_none() && p[4].voice());
        let f = profile(&Json::parse(r#"{"facets":{"pointer":"none","keys":"2d","buttons":"select+back","screen":"large-far"}}"#).unwrap()).unwrap();
        assert!(f.keys() && f.back() && !f.pointer());
    }
}
