// Copyright (c) Meta Platforms, Inc. and affiliates.

//! The device explorer's call: one device against every component block,
//! in the cell shape the sandbox's explorer page reads.

use crate::blocks::Blocks;
use crate::device::{Device, InputKind};
use crate::json::{arr, obj, s, Json};
use crate::resolve::{floor_with, pair, Rules};

pub use crate::device::profile;

pub fn analyze(device: &Device, blocks: &Blocks) -> Json {
    let rules = Rules::from_blocks(blocks);
    // Which of this device's inputs meet each floor need: a pointer, voice
    // or scanning meets all three; step keys reach; a select press commits;
    // a back press goes back.
    let by = |need: &str| -> Vec<Json> {
        device
            .inputs
            .iter()
            .filter(|i| match i.kind {
                InputKind::Pointer | InputKind::Touch | InputKind::Voice | InputKind::Scanning => true,
                InputKind::Stepped => need == "reach",
                InputKind::Press => (need == "commit" && i.role == "select") || (need == "back" && i.role == "back"),
                InputKind::Rotary => false,
            })
            .map(|i| s(&i.id))
            .collect()
    };
    let remedy = |need: &str| -> &'static str {
        match need {
            "reach" if device.press("select") => "Run assistive scanning from the select press: it moves focus and activates from one button.",
            "reach" if device.rotary() => "Let the rotary move focus (turn to step through elements).",
            "reach" => "Add a direction pad, a pointer or voice: nothing can aim at an element.",
            "commit" => "Add a select press, or let a pointer, voice or scanning activate.",
            _ => "Add a back press: without one, the person cannot leave.",
        }
    };
    let mut needs = vec![];
    for (need, label) in [("reach", "Reach an element (move focus, point or name it)"), ("commit", "Commit (activate)"), ("back", "Go back (dismiss)")] {
        let b = by(need);
        let met = !b.is_empty();
        needs.push(obj([("need", s(need)), ("label", s(label)), ("met", Json::Bool(met)), ("by", Json::Arr(b)), ("remedy", if met { Json::Null } else { s(remedy(need)) })]));
    }
    // The whole screen: targeting, or a sequential route with accept, next
    // and back.
    let targets = ((device.pointer() || device.touch()) && device.display.is_some()) || device.focus_mover() || device.voice();
    let (screen_ok, screen_reach) = if !device.has_input() {
        (true, "no input: a read-only display".to_string())
    } else if targets {
        (true, "targeted: the device points at, steps to or names elements".to_string())
    } else {
        let (a, n, b) = (device.intent("activate"), device.intent("move-focus"), device.intent("dismiss"));
        let yes = |x: bool| if x { "yes" } else { "no" };
        (a && n && b, format!("sequential: accept {}, next {}, back {}", yes(a), yes(n), yes(b)))
    };
    let mut notes = vec![];
    if device.display.is_none() && !device.audio {
        notes.push(s("No display and no audio: nothing can present a component."));
    } else if device.display.is_none() {
        notes.push(s("Screenless: components present by speech only."));
    }
    let mut cells = vec![];
    for (name, c) in blocks.components() {
        let uses = c.get("uses").is_some();
        let f = floor_with(device, c, uses, Some(&rules));
        let p = pair(device, c, &rules);
        let complete = p.iter().all(|x| !x.picks.is_empty());
        cells.push(obj([
            ("component", s(name)),
            ("reach", s(&f.reach)),
            ("floor", Json::Bool(f.met)),
            ("absent", Json::Bool(f.absent)),
            ("complete", Json::Bool(complete)),
            ("picks", arr(p.iter().map(|x| obj([("slot", s(&x.slot)), ("pick", x.picks.first().map(s).unwrap_or(Json::Null)), ("picks", arr(x.picks.iter().map(s))), ("trace", arr(x.trace.iter().map(s)))])))),
            ("missing", arr(p.iter().filter(|x| x.picks.is_empty()).map(|x| obj([("slot", s(&x.slot)), ("why", arr(x.trace.iter().filter(|t| t.starts_with("drop")).map(s)))])))),
        ]));
    }
    let floor_ok = screen_ok && cells.iter().all(|c| c.bool("floor") != Some(false));
    obj([("device", device.to_json()), ("floor_ok", Json::Bool(floor_ok)), ("screen_reach", s(screen_reach)), ("needs", arr(needs)), ("notes", arr(notes)), ("cells", arr(cells)), ("rules", s(rules.source))])
}
