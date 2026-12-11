# Neutral contrast review evidence

Chromium captures for [the Neutral input and selected-row color fix](https://github.com/meta/astryx/pull/14683). This branch contains evidence only; do not merge it.

## PowerSearch

Both captures show the same mobile story in the same mode and viewport. The top row reproduces the prior broad border override in the browser; the bottom row shows the rebuilt field-only implementation. The search field remains `#D4D4D4` light and `#525252` dark in both. The unchecked boxes and circles go back to `#848484` and `#777777`.

- [Light mode](powersearch-fixed-light.png)
- [Dark mode](powersearch-fixed-dark.png)

## Selected-row color comparison

These captures compare the older shared muted-accent fill (`#D4D4D4` / `#474747`) with the restored selected-row fill (`#F1F1F1` / `#262626`). The samples include a checked task row, plain list and tree rows, command rows, and navigation. Existing indicators, text weight, and spacing are unchanged. The restored fill by itself is not sufficient to convey selection in an unmarked presentation.

- [Light mode before](selection-color-before-light.png)
- [Light mode after](selection-color-after-light.png)
- [Dark mode before](selection-color-before-dark.png)
- [Dark mode after](selection-color-after-dark.png)

Earlier input images on this branch document the superseded label-dependent implementation. They are historical, not evidence for the final input mapping.
