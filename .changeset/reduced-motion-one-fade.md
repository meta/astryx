---
'@astryxdesign/core': patch
---

[fix] Reduced motion: with the Reduce Motion setting on, a change that cross-fades under a finger now cross-fades the same way under a mouse, a trackpad or a pen, instead of changing at once: popover, menu and tooltip entrances, Dialog's entrance, BottomSheet, SegmentedControl's selection, the card overlays, the pager, the date wheels, the side nav rail and animated layout. Toast's card now fades in and out where it is on every pointer, and a pinned Table column's edge shadow keeps its short fade with a mouse too. Values that change in place, such as a progress fill, and hover and selection colors still apply at once. A dialog's close, and with a mouse the close of a popover, a dropdown or context menu, a tooltip, a hover card, or the menu of a Selector, ComplexSelector, MultiSelector or Tokenizer, Switch's thumb after a click or a key, a TreeList's expand and collapse without an `animatedLayout` handle, Lightbox's page change from Previous, Next or an arrow key, and a List's reorder-mode move or a row still settling when a drag is cancelled still change at once.

@cixzhang
