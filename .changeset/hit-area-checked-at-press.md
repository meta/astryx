---
'@astryxdesign/core': patch
---

[perf] Under a finger, touch hit areas no longer watch the page. Each control's invisible band grows toward 44 px in CSS, and a group's members share the gap between them at its middle. Nothing measures before a press. At a tap, another control's visible box under the finger (a link, button, form field, media player with controls, editable region, or element with an interactive role or a `tabindex`, HTML or SVG, that the browser hit-tests in the same document and outside any shadow root, other than one that holds the band's control) wins over a band; a tap a band hands on to the field under the finger does not place the caret at the tap point. A tap on the visible box of a natively disabled control (such as a disabled button) does nothing, as it does without the band. A control styled `pointer-events: none` (such as a disabled Link), one in an `inert` subtree, or one inside a shadow root or an iframe is not seen, so a neighbouring band can take a tap on it. In empty space where bands overlap, the control whose box is nearest the finger, among the controls inside the pressed control's own container, takes the tap. A control in a list row's end slot grows no taller, so the row takes the taps above and below it. A page with many touch controls reads no layout and starts no observer for them while it loads or scrolls.

@cixzhang
