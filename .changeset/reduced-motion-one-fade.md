---
'@astryxdesign/core': patch
---

[fix] Reduced motion: with the Reduce Motion setting on, a change that cross-fades under a finger now cross-fades the same way under a mouse, a trackpad or a pen, instead of changing at once: popover, menu and tooltip entrances, Dialog's entrance, BottomSheet, SegmentedControl's selection, the card overlays, the pager, the date wheels, the side nav rail and animated layout. Toast's card now fades in and out where it is on every pointer. Values that change in place, such as a progress fill, and hover and selection colors still apply at once. A dialog's or a layer's close with a mouse, Switch's thumb after a click or a key, and a mouse's release of a press on a checkbox, radio or list row still change at once.

@cixzhang
