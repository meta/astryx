---
'@astryxdesign/cli': patch
---

[feat] `astryx upgrade` renames `isFullBleed` on `TabList` to `edge="bleed"`, removes `isFullBleed={false}`, and drops `isFullBleed` beside an `edge` that is a fixed string. It keeps `isFullBleed` with a `TODO(astryx upgrade)` comment where it can't prove the result: where `edge` is computed (it may be undefined, and then `isFullBleed` still applies), on a dynamic `isFullBleed` value, and where the `TabList` also spreads props, which may set `edge`. The deprecated prop keeps working there. `ScrollableArea`'s own `isFullBleed` is not changed.

@kentonquatman
