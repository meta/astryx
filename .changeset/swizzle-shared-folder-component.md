---
'@astryxdesign/cli': patch
---

[fix] Swizzling a component whose file shares its folder with other components, such as `ChartAxis` from `@astryxdesign/charts`, now copies only that file and the private modules it reaches. Names the package exports, such as `useChart`, are imported from the package, so the copy reads the context of the installed `Chart` instead of a copied one, and the folder's index and the other components are no longer copied.

@LekhNayak
