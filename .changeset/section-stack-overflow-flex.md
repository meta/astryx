---
'@astryxdesign/core': patch
---

[feat] Section takes `isScrollable` and StackItem takes `minWidth`, for multi-pane layouts. A scrollable Section scrolls its painted surface: its background and dividers stay put, its padding scrolls with the content, and inside a Stack it scrolls instead of growing. While its content overflows, the surface is a Tab stop and, with no `role`, a group named by the Section's `aria-label` (or a translated "Content"), so a pane of text scrolls from the keyboard. A Section without `isScrollable` renders as before. The name a scrolling LayoutContent, LayoutPanel, StackItem or Section gets by default ("Content") now loads no message formatter, so a page whose only translated text is that name, such as one with LayoutContent and StackItem, is about 3.3 KB gzip lighter; the name and its translations are unchanged. `StackItem` `minWidth` takes the same sizes as Stack's `width` and `maxWidth`: `size="fill" minWidth={320}` grows into the free space but never shrinks below 320px, so the strip scrolls instead.

@AKnassa
