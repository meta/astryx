---
'@astryxdesign/core': patch
---

[fix] After a press outside closes a menu, popover or other light-dismiss layer and then brings no click (a press the browser cancels, such as a touch that turns into a scroll, or a touch that travels further than a tap may before it lifts), the trigger opens the layer again on its next activation. A bare click, as assistive technology sends it, is no longer refused as part of the press that closed the layer. The click a closing press brings is still absorbed, also when it comes after the release, as a touch's click does in iOS Safari, so a press on the trigger still only closes the layer.

@cixzhang
