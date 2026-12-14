---
'@astryxdesign/core': patch
---

[fix] TabList: a theme's tab padding written as a `padding` shorthand whose left and right match now sets the tab's selected indicator inset and TabList's edge inset, as `paddingInline` already did. A tab padding set only in a dark or light block now also sets TabList's edge inset in that mode; it already set the tab's own indicator. So under an outset value or `bleed`, the first and last labels reach the content line when the host's padding is at least that inset. A `paddingLeft` or `paddingRight`, or a shorthand whose left and right differ, still follows the default tab inset.

@cixzhang
