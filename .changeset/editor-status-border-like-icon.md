---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[experimental] Core's palette source, and the CLI's generated copy of it, measure a status role's border like its icon, so a role whose border reads at no shade keeps the base theme's colors, as one whose icon reads at no shade already does. Every border and icon take the same search, so no theme output changes.

@josephfarina
