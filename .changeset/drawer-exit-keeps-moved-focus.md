---
'@astryxdesign/core': patch
---

[fix] After a completed close, Drawer returns focus to the element that opened it only when focus was in the drawer and would otherwise be lost, except in two layouts where it returns focus as before: focus on a page of another origin that holds the drawer's page in a frame, and focus on an element that the drawer cannot rule out as the host of a closed shadow root, such as a `div`, a `span` or a custom element, on a page that holds the drawer's frame chain inside a closed shadow root, above a frame of another origin. Apart from those two layouts, focus that a person or the page moves out of a drawer while it slides out ends on the element it moved to, when that element is on the drawer's page, or on a page of the same origin that holds that page in a frame, outside a closed shadow root or a frame of another origin. After the close of a modal drawer in a frame, that element gets focus back. A page cannot read focus inside a closed shadow root or a frame of another origin. After that close, for a control in a closed shadow root, the shadow host gets focus if it can take focus, and otherwise focus stays on the element that opened the drawer. For a control in a frame of another origin, the frame element gets focus, and the control does not.

@vjeux
