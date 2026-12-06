---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] `HoverCard` takes `renderTrigger`: render the control that opens the card yourself, such as a Link or a Button, and spread the given props onto it. Nothing wraps the control, so a row spaced by sibling rules keeps its spacing; the control announces the card through `aria-expanded`, and focus returns to it when the card closes. `renderTrigger` requires `label`. A new block, HoverCard — Byline Link, shows it.

@cixzhang
