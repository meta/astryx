---
'@astryxdesign/core': patch
---

[fix] A range Slider with a fractional `step` and `minStepsBetweenThumbs` rounds the limit that gap sets to the step's decimals. A thumb held by the gap no longer reports a value such as `0.49999999999999994` to `onChange`, `onChangeEnd`, `aria-valuemin` or `aria-valuemax`.

@dante01yoon
