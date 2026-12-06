---
'@astryxdesign/core': patch
---

[fix] StatusDot: a standalone dot with a tooltip is now a focus stop, so keyboard users can reach its tooltip, and a click on it still reaches its container. Inside an Astryx Button, a Link with `href` or `onClick`, or an interactive Item row such as a menu item or option, the dot adds no focus stop and its tooltip text joins that control's accessible name, so screen readers hear the status with the control.

@cixzhang
