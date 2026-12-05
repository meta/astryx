---
'@astryxdesign/core': patch
---

[fix] Drawer returns focus to the element that opened it only when focus would otherwise be lost. Focus that a person or the page moves out of a drawer while it slides out ends on the element it moved to, when that element is on the drawer's page or on a page of the same origin that holds that page in a frame. After the close of a modal drawer in a frame, that element gets focus back; inside a closed shadow root or a frame of another origin, which a page cannot read, the shadow host or the frame element does.

@vjeux
