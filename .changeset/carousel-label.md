---
'@astryxdesign/core': patch
---

[feat] `Carousel` takes a `label` that names its region for assistive technology, such as `label="Featured products"`, so no caller writes `aria-label`. A caller `aria-label` still works, a caller `aria-labelledby` names the region instead, and without any of them the region takes its translated default name.

@cixzhang
