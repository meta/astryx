---
'@astryxdesign/core': patch
---

[fix] When a press closes a menu, popover or other light-dismiss layer while it is down or as it lifts, and that press brings no click, because the browser cancels it (such as a touch that turns into a scroll) or because a touch or pen lifts more than 45 px from where it landed, the trigger opens the layer again on its next activation. A bare click, as assistive technology sends it, is no longer refused as part of the press that closed the layer. The click a closing press brings is still absorbed, also when it comes after the release, as a touch's click does in iOS Safari, so a press on the trigger still only closes the layer.

@cixzhang
