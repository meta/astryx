---
'@astryxdesign/cli': patch
---

[feat] `astryx component Collapsible --blocks` lists a new "useCollapsible — Side Panel Trigger" block, where a separate button opens a Drawer through `useCollapsible`'s `triggerProps` and `regionProps`, and the "useCollapsible — Custom Disclosure" block now spreads those props instead of writing `aria-expanded`, `aria-controls` and an id by hand.

@cixzhang
