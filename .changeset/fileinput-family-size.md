---
'@astryxdesign/core': patch
---

[feat] FileInput: add family-aligned `size` prop (#5941)

`FileInput` now exposes the input-field family's `size` concept (`sm`, `md`, `lg`, default `md`). In input mode the row height matches same-size single-line inputs; dropzone mode keeps its own geometry. Callsites that pass no `size` are unaffected.

@TheAgencyMGE
