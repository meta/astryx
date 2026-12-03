---
'@astryxdesign/cli': patch
---

[fix] Swizzling a component whose file sits directly in its integration's components folder, such as `ChartAxis` from `@astryxdesign/charts`, now copies only that file and the private modules it reaches. Names the package exports, such as `useChart`, are imported from the package, so the copy reads the context of the installed `Chart` instead of a copied one, and the package's index and its other components are no longer copied. A component in a folder of its own or in a family folder, as in Core and Lab, still copies that whole folder.

@LekhNayak
