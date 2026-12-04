---
'@astryxdesign/core': patch
---

[fix] A ContextMenu shown as a popover closes on an outside press through the layer's outside-press watch; a bottom-sheet menu closes as BottomSheet does. A mouse or pen press closes it at its `mousedown`, in the menu's own document, so a menu in an iframe or a Picture-in-Picture window no longer closes on a press in the page.

@vjeux
