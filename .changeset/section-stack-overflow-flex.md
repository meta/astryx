---
'@astryxdesign/core': patch
---

[feat] Section takes `isScrollable` and StackItem takes `minWidth`, for multi-pane layouts. A scrollable Section scrolls its painted surface: its background and dividers stay put, its padding scrolls with the content, and inside a Stack it scrolls instead of growing. While its content overflows, the surface is a group named by the Section's `aria-label` (or a translated "Content") and a Tab stop, so a pane of text scrolls from the keyboard. A Section without `isScrollable` renders as before. `StackItem` `minWidth` takes the same sizes as Stack's `width` and `maxWidth`: `size="fill" minWidth={320}` grows into the free space but never shrinks below 320px, so the strip scrolls instead.

@AKnassa
