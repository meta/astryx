---
'@astryxdesign/core': patch
---

[fix] TabList: a theme's tab padding written as a `padding` shorthand whose left and right match, or as a `paddingInline` in a color-mode block, now reaches the tab's selected indicator and TabList's `edge` treatment, as `paddingInline` on the base block already did. So under such a theme the first and last tab labels line up with the content line. A `paddingLeft` or `paddingRight`, or a shorthand whose left and right differ, still follows the default tab inset.

@cixzhang
