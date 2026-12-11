---
'@astryxdesign/core': minor
---

[breaking] TabList no longer accepts `isFullBleed`; use `edge="bleed"`.
@imdreamrunner

CLN-0031 completes DEP-0019 (`component:TabList` FR4, FR5).

Old usage:
`isFullBleed` or `isFullBleed={true}` on `TabList`, deprecated in 0.7.23.

Replacement:
`edge="bleed"`, shipped in 0.7.23, gives the same geometry: the TabList box and its `hasDivider` divider reach the container's padding edges, and the edge labels stay on the container's content line. TypeScript reports `isFullBleed` on a `TabList` as an unknown prop. A JavaScript caller that still passes it gets the default `padded` geometry.

Migration:
Replace `isFullBleed` and `isFullBleed={true}` with `edge="bleed"`, and delete `isFullBleed={false}`. Where `edge` is also set to a fixed value, delete `isFullBleed`. Where `edge` is computed and can be undefined, make it default to `"bleed"` where `isFullBleed` was true, then delete `isFullBleed`.

Codemod:
`astryx upgrade --from <version> --apply` rewrites existing usage (`migrate-tablist-full-bleed-to-edge`); without `--apply` it only shows the changes. It makes the static changes above. Where it cannot prove the result (a computed `edge`, a dynamic `isFullBleed` value, or a `TabList` that also spreads props), it keeps `isFullBleed` and adds a `TODO(astryx upgrade)` comment that says TabList no longer accepts it. It does not change `ScrollableArea`'s or `Divider`'s own `isFullBleed`.
