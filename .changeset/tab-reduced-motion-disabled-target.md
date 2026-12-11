---
'@astryxdesign/core': patch
---

[fix] Tab: when the person asks for reduced motion, a tab's label color now changes at once with every pointer, and its hover fill and the onset of its press fill change at once with a mouse or trackpad. Before, these colors faded over the fast duration. The selected indicator keeps its cross-fade, now never longer than 200 ms, and a touch press still fades out on release. A disabled tab (`aria-disabled="true"`) now carries `data-disabled` on its `tab` theming target, so a theme can style the disabled state there, as it already can selection. Nothing else changes.

@cixzhang
