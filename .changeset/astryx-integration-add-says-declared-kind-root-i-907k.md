---
'@astryxdesign/cli': patch
---

[fix] `astryx integration add <kind>` says "Declared <kind> root … in <manifest>." when it wrote the root, for every kind that declares one, and keeps "Declare" for a `--dry-run` plan; the integration guides show the new line. (#14748)
@imdreamrunner
