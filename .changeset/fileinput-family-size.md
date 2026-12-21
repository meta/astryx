---
'@astryxdesign/core': patch
---

[feat] FileInput: add family-aligned `size` prop (#5941)

`FileInput` now exposes the input-field family's `size` concept (`sm`, `md`, `lg`). In input mode the row height matches same-size single-line inputs; dropzone mode keeps its own geometry. Without `size`, it follows a wrapping size provider (`SizeProvider`, `Toolbar`, `ButtonGroup` or `InputGroup`), else `md`. Both modes now carry `data-size`.

@TheAgencyMGE
