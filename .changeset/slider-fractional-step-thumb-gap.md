---
'@astryxdesign/core': patch
---

[fix] A range Slider with a decimal `step` and `minStepsBetweenThumbs` rounds the limit that gap sets to the larger of the other thumb's decimals and the step's plus `minStepsBetweenThumbs`'s, when that is 20 or fewer. With `step={0.1}` and a two-step gap below `0.7`, `onChange`, `onChangeEnd` and `aria-valuemax` now get `0.5`, not `0.49999999999999994`.

@dante01yoon
