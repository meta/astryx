---
'@astryxdesign/cli': patch
---

[docs] The multi-step BottomSheet templates are examples of `BottomSheet` now, under new ids.
@imdreamrunner

`BottomSheetSwitcherShowcase` is `BottomSheetMultiStepFlow` and `BottomSheetSwitcherReviewFlow` is `BottomSheetReviewFlow`, so run `astryx template BottomSheetMultiStepFlow` or `astryx template BottomSheetReviewFlow`. Both build a flow from standalone sheets, one per step. `astryx component` and `astryx search` no longer list `BottomSheetSwitcher`, which `@astryxdesign/core` 0.8.0 removes; a search for a multi-step bottom sheet finds `BottomSheet`.
