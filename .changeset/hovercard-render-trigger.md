---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] `HoverCard` takes `renderTrigger`: render the control that opens the card yourself, such as a Link or a Button, and spread the given props onto it. Nothing wraps the control, so a row spaced by a `* + *` rule keeps its spacing (a hidden marker still follows the control, so a rule that names an element, such as `a + a`, or one that sets the `display` of every item, can still shift the next item); the control announces the card through `aria-expanded`, and when the card closes with focus inside it, focus returns to the control, if it is still on the page and can take focus (known issue: not for a close by setting `isOpen` to `false` inside a shadow root). `renderTrigger` requires `label`. A new block, HoverCard — Byline Link, shows it.

@cixzhang
