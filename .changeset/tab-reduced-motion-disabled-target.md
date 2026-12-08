---
'@astryxdesign/core': patch
---

[fix] Tab: when the person asks for reduced motion, a tab's label color, hover and press fill, and selected indicator now change at once. Before, they faded over the fast duration with every pointer. A disabled tab (`aria-disabled="true"`) now carries `data-disabled` on its `tab` theming target, so a theme can style the disabled state there, as it already can selection. Nothing else changes.

@cixzhang
