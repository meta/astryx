---
'@astryxdesign/cli': patch
---

[chore] Internal: the prop-drift comparison takes a `callbacks` option that Astryx's own repository test sets. `astryx doctor integration components` and `astryx integration check` do not set it, and the `PropDriftFinding` and `PropDriftReport` types `@astryxdesign/cli/api` exports are unchanged.

@nynexman4464
