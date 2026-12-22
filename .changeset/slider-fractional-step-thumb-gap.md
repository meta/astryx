---
'@astryxdesign/core': patch
---

[fix] A range Slider with a decimal `step` and `minStepsBetweenThumbs` rounds the limit that gap sets to the decimals of the other thumb's value and of the gap when those come to 20 decimal places or fewer, so a thumb held by the gap no longer reports a value such as `0.49999999999999994` to `onChange`, `onChangeEnd`, `aria-valuemin` or `aria-valuemax`.

@dante01yoon
