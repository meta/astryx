---
'@astryxdesign/core': patch
---

[feat] Add `useInputMask`, a hook that formats numeric digit patterns while they are typed, and `createInputMask`, its form for an input that no React tree renders. Spread `inputProps` onto a controlled `TextInput` to keep raw digits in application state while the field shows the pattern's literals. Pass `htmlName` and render an input with `hiddenInputProps` so a form posts the raw digits; pass `isDisabled` with a disabled field, so it posts nothing.

@beingDurgesh
@cixzhang
