---
'@astryxdesign/core': patch
---

[fix] StatusDot: a standalone dot with a tooltip is now a focus stop, so keyboard users can reach its tooltip, and a click on it still reaches its container. Inside an Astryx control, such as a Button, Link, tab, menu item, option, or tree item, the dot adds no focus stop and its tooltip text joins that control's accessible name, so screen readers hear the status with the control. A control named by `aria-label` or by other text, such as a Button whose children differ from its `label`, a Link with `label`, a TreeList row (named by its label) or a Selector trigger (named by its field label), takes no name from its content, so the app includes the status in that name.

@cixzhang
