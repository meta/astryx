---
'@astryxdesign/core': patch
---

[fix] Button: keyboard focus on a Button with a cut-off label, when a Tooltip on the Button itself repeats the label and opens on focus, now opens one tooltip instead of two identical ones. A cut label under a Tooltip on the Button that is turned off, has `focusTrigger="never"`, or is held closed with `isOpen={false}` and no `onOpenChange`, and whose content differs from the label, now shows its full-label tooltip on keyboard focus.

@cixzhang
