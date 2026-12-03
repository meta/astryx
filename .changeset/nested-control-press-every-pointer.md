---
'@astryxdesign/core': patch
---

[fix] A primary-button mouse press or a pen press on a control inside a ClickableCard, SelectableCard, Item row, TreeList row or Token that does not run the container now paints only that control. The container keeps its hover look and shows no pressed state. A press on the container's own surface still paints the container. A mouse or pen press on a reorderable List row's Reorder handle still paints the row, a recorded gap. An Item row whose root is a link, and an Item row with a role its parent supplies, still paint for a press on their nested control, because a press there belongs to the row. In an Item row with its own action (`onClick` or `href`), a press on a read-only input now paints no row press, for a mouse, a pen, or a finger where the primary pointer is coarse, as its click runs no row. In an Item row with its own action under a link or button ancestor, a press on content beside the row's own label, such as an icon, an avatar or a control, paints no row press for those pointers, as the row's click runs nothing there.

@cixzhang
