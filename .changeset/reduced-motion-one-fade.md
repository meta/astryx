---
'@astryxdesign/core': patch
---

[fix] Reduced motion: with the Reduce Motion setting on, components now use the same short cross-fade (opacity only, 200 ms or less) under a mouse, a trackpad or a pen as they do under a finger, instead of changing at once. Popovers, menus, tooltips, Dialog's entrance, BottomSheet, SegmentedControl, Switch's thumb, the card overlays, the pager and the date wheels fade in place, and Toast's card now fades in and out where it is instead of changing at once. Values that change in place, such as a progress fill, and hover and selection colors still apply at once. Dialog's close, which has no animation for anyone, is unchanged.

@cixzhang
