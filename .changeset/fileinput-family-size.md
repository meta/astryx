---
'@astryxdesign/core': patch
---

[feat] FileInput: add family-aligned `size` prop (#5941)

`FileInput` now exposes the input-field family's `size` concept (`sm`, `md`, `lg`). In input mode the row height matches same-size single-line inputs; dropzone mode keeps its own geometry. Without `size`, it follows the nearest size provider (`SizeProvider`, `Toolbar`, `ButtonGroup`, `InputGroup`, or SideNav's footer and action slots), else `md`. An unset FileInput inside a provider was 32 px tall (`md`) and now takes the provider's size; pass `size="md"` to keep 32 px. Both modes now carry `data-size`.

@TheAgencyMGE
