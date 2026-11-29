---
'@astryxdesign/core': patch
---

[feat] SelectorOption: a `ref` now reaches the option row, and so do DOM, data, ARIA, style, class and event props such as `id`, `data-*` and `onPointerDown`. `role`, `aria-selected` and `onClick` are not accepted, because the Selector option row owns its role, selected state and press.

@cixzhang
