---
'@astryxdesign/core': patch
---

[fix] Tooltip, InfoTip, Button: a tooltip no longer opens on focus that arrives before anyone presses a key or a pointer, such as on the first control of a Dialog that is open when the page loads. It still opens on hover and on keyboard focus, and its text still describes the control. A text field's tooltip, a tooltip with `focusTrigger="always"`, and the `disabledMessage` reason of a disabled form control, such as CheckboxInput, RadioList, SegmentedControl, Selector, Switch or Slider, open as before.

@cixzhang
