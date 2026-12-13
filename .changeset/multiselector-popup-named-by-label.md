---
'@astryxdesign/core': patch
---

[fix] MultiSelector: the open popup in the default popover is named by the field's `label`, so a screen reader hears the field's name, not the trigger's value text ("Select...") in Chromium or no name in WebKit.

@cixzhang
