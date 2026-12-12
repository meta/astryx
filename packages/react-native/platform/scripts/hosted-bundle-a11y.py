#!/usr/bin/env python3
# Copyright (c) Meta Platforms, Inc. and affiliates.

"""Reads an iOS Simulator accessibility dump (`idb ui describe-all --json`) for check-hosted-bundle-render.sh.

Commands (each reads the dump file named first; frames are points, the tap target is the element's centre):
  labels  <dump>                      every labelled element: "type<TAB>label<TAB>value<TAB>id", top to bottom
  button  <dump> <label or testID>    "x y" of the button with that exact label or accessibility id, or nothing (exit 1)
  app-pid <dump>                      the pid of the frontmost application in the dump (its Application node), or nothing
  verdict <dump> <project name> <expected heading>
                                      one line: PASS <heading>, FAIL <why> or PENDING <what is on screen>; exit 0/1/2
  selftest                            the verdict rules against the screens the gate meets

The Preview route's screens (the doc app's src/preview/PreviewRoute.tsx, strings.ts). The verdict reads their
testIDs first (idb reports a testID as AXUniqueId; they survive copy changes and localisation): the error panels'
controls `preview-error-*` (bundle or runtime), `preview-refused`, `preview-missing`, `preview-disconnected`,
`preview-unavailable`, `preview-no-target` are FAIL; the confirmation's `preview-confirm-*` and `preview-loading` are
PENDING; the project's PASS is its own heading on screen with none of those. The headings are the fallback for a
build without the ids: the system prompt "Open in “Astryx”?" (Open), the confirmation "Open “<name>”?" (Open
project), then the project's first frame — or an error screen: "<name> stopped with an error" (the project threw),
"Couldn’t open <name>" / "Couldn’t reach <address>" (the bundle did not load), "This address cannot be opened"
(policy), "<name> needs Astryx build N or later" (refused), "This project needs …" (a missing module), "Disconnected".
"""
import json
import sys

ERROR_HEADINGS = (
    " stopped with an error",
    "Couldn’t open ",
    "Couldn't open ",
    "Couldn’t reach ",
    "Couldn't reach ",
    "This address cannot be opened",
    " needs Astryx build ",
    "This project needs ",
    "Disconnected",
)

# The Preview route's testID prefixes (AXUniqueId in the dump) that mean the project is not running.
ERROR_IDS = ("preview-error-", "preview-refused", "preview-missing", "preview-disconnected", "preview-unavailable", "preview-no-target")
PENDING_IDS = ("preview-confirm-", "preview-loading")


def walk(node, out):
    if isinstance(node, list):
        for item in node:
            walk(item, out)
        return
    if not isinstance(node, dict):
        return
    label = node.get("AXLabel") or ""
    value = node.get("AXValue") or ""
    ident = node.get("AXUniqueId") or ""
    kind = node.get("type") or node.get("role") or ""
    frame = node.get("frame") or {}
    if label or value or ident:
        out.append({"type": kind, "label": label, "value": value, "id": ident, "frame": frame})
    for child in node.get("children") or []:
        walk(child, out)


def elements(dump_path):
    with open(dump_path, encoding="utf-8") as handle:
        data = json.load(handle)
    out = []
    walk(data, out)
    out.sort(key=lambda e: (e["frame"].get("y", 0), e["frame"].get("x", 0)))
    return out


def centre(frame):
    return int(frame.get("x", 0) + frame.get("width", 0) / 2), int(frame.get("y", 0) + frame.get("height", 0) / 2)


def verdict(items, name, expected):
    """PASS when the project's heading is on screen and no error panel is; FAIL on an error panel (by testID, else by
    heading); PENDING otherwise (the confirmation, the loading curtain, or nothing yet)."""
    headings = [e for e in items if e["type"] == "Heading"]
    texts = [e for e in items if e["type"] in ("StaticText", "Heading")]
    error_ids = [e["id"] for e in items if e["id"].startswith(ERROR_IDS)]
    if error_ids:
        heading = headings[0]["label"] if headings else ""
        details = [t["label"] for t in texts if t["label"] and t["label"] != heading and t["label"] not in ("Try again, or check the project’s code.",)]
        return 1, "FAIL error screen (%s): %s%s" % (", ".join(sorted(set(error_ids))[:3]), heading or "no heading", (" — " + " | ".join(details[:3])) if details else "")
    for heading in headings:
        label = heading["label"]
        if any(marker in label for marker in ERROR_HEADINGS) and (name in label or label.startswith("Couldn") or label.startswith("This ") or label == "Disconnected"):
            details = [t["label"] for t in texts if t is not heading and t["label"] and t["label"] not in ("Try again, or check the project’s code.",)]
            return 1, "FAIL error screen: %s%s" % (label, (" — " + " | ".join(details[:3])) if details else "")
    if any(e["id"].startswith(PENDING_IDS) for e in items):
        return 2, "PENDING %s" % ", ".join(sorted(set(e["id"] for e in items if e["id"].startswith(PENDING_IDS)))[:4])
    if any(e["label"] == expected for e in items):
        return 0, "PASS %s" % expected
    shown = ", ".join("%s %r" % (e["type"], e["label"][:60]) for e in items[:6] if e["label"])
    return 2, "PENDING %s" % (shown or "no labelled element")


def selftest():
    def fake(*pairs):
        return [{"type": p[0], "label": p[1], "value": "", "id": p[2] if len(p) > 2 else "", "frame": {}} for p in pairs]

    cases = [
        (fake(("Application", "Astryx"), ("Heading", "Hosted smoke"), ("Button", "Hello"), ("Button", "Astryx tools", "preview-nub")), "Hosted smoke", "Hosted smoke", 0),
        # By testID first: the error panel's controls, whatever the copy says.
        (fake(("Heading", "Something went wrong"), ("Button", "Retry", "preview-error-reload"), ("Button", "Leave", "preview-error-exit")), "Hosted smoke", "Hosted smoke", 1),
        (fake(("Heading", "Hosted smoke"), ("Button", "Close", "preview-disconnected-close")), "Hosted smoke", "Hosted smoke", 1),
        (fake(("Heading", "Open “Hosted smoke”?"), ("Button", "Go", "preview-confirm-open")), "Hosted smoke", "Hosted smoke", 2),
        (fake(("Heading", "Hosted smoke"), ("ProgressIndicator", "Loading Hosted smoke", "preview-loading")), "Hosted smoke", "Hosted smoke", 2),
        (fake(("Heading", "Disconnected"), ("StaticText", "The project is stopped. Reconnect to load it again.")), "Hosted smoke", "Hosted smoke", 1),
        (fake(("Application", "Astryx"), ("Heading", "Hosted smoke stopped with an error"), ("StaticText", "Try again, or check the project’s code."), ("Button", "Details"), ("StaticText", "undefined is not a function")), "Hosted smoke", "Hosted smoke", 1),
        (fake(("Heading", "Couldn’t open Hosted smoke"), ("StaticText", "Make sure its development server is running and this device can reach it.")), "Hosted smoke", "Hosted smoke", 1),
        (fake(("Heading", "Couldn’t reach 127.0.0.1:8089")), "Hosted smoke", "Hosted smoke", 1),
        (fake(("Heading", "This address cannot be opened")), "Hosted smoke", "Hosted smoke", 1),
        (fake(("Heading", "Hosted smoke needs Astryx build " "61 or later")), "Hosted smoke", "Hosted smoke", 1),
        (fake(("Application", "Astryx"), ("Heading", "Open “Hosted smoke”?"), ("Button", "Open project")), "Hosted smoke", "Hosted smoke", 2),
        (fake(("Application", "Astryx"), ("StaticText", "Starting…")), "Hosted smoke", "Hosted smoke", 2),
        # A project whose own heading mentions an error word is not the error screen.
        (fake(("Heading", "Error handling demo")), "Error handling demo", "Error handling demo", 0),
    ]
    for index, (items, name, expected, want) in enumerate(cases):
        code, line = verdict(items, name, expected)
        if code != want:
            print("selftest case %d: expected %d, got %d (%s)" % (index, want, code, line))
            return 1
    print("selftest ok (%d cases)" % len(cases))
    return 0


def main(argv):
    if not argv:
        print(__doc__.strip())
        return 2
    command = argv[0]
    if command == "selftest":
        return selftest()
    if len(argv) < 2:
        print(__doc__.strip())
        return 2
    items = elements(argv[1])
    if command == "app-pid":
        with open(argv[1], encoding="utf-8") as handle:
            data = json.load(handle)
        pending = [data]
        while pending:
            node = pending.pop(0)
            if isinstance(node, list):
                pending = node + pending
            elif isinstance(node, dict):
                if node.get("type") == "Application" and node.get("pid"):
                    print(node["pid"])
                    return 0
                pending = list(node.get("children") or []) + pending
        return 1
    if command == "labels":
        for item in items:
            print("%s\t%s\t%s\t%s" % (item["type"], item["label"], item["value"], item["id"]))
        return 0
    if command == "button":
        if len(argv) < 3:
            return 2
        for item in items:
            if item["type"] == "Button" and argv[2] in (item["label"], item["id"]) and item["frame"]:
                print("%d %d" % centre(item["frame"]))
                return 0
        return 1
    if command == "verdict":
        if len(argv) < 4:
            return 2
        code, line = verdict(items, argv[2], argv[3])
        print(line)
        return code
    print(__doc__.strip())
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
