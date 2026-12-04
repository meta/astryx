---
'@astryxdesign/core': patch
---

[feat] `Carousel` takes a `label` that names its region for assistive technology, such as `label="Featured products"`, so no caller writes `aria-label`. A caller `aria-label` still works, and without either the region is named "Carousel".

@cixzhang
