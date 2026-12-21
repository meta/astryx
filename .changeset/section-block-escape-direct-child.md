---
'@astryxdesign/core': patch
---

[fix] Section: a nested Section escapes its parent's block padding only as the direct first or last child of the container that publishes that padding (a Card, Section, Dialog, Drawer, BottomSheet, Layout region or padded ScrollableArea). Before, a Section that was first or last inside any wrapper took the padding through inheritance, so one placed after text or below it pulled over that text. What changes for an app: a Section first or last inside a wrapper, such as a Stack, no longer reaches the container's top or bottom edge, even when the wrapper sits at that edge; and while a Section sits deeper as a first or last child, a direct first or last child Section in the same container does not escape that edge either. Inline escape is unchanged. A known limit: a Section first inside a nested padded container, such as a Card inside a Card, also stops the outer container's direct first child Section from reaching the outer top edge (it sits 12 px lower at the default Card padding), and the same holds at the last child and the bottom edge.
@cixzhang
