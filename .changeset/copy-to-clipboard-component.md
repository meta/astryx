---
'@astryxdesign/core': patch
---

[component] Add CopyToClipboard component

An icon-only button that copies text to the clipboard: the copy behavior is delegated to the existing clipboard hook, the icon flips from copy to check while the copied confirmation is active, and to a cross while a failed write is shown. Both states are announced to assistive technology. The accessible label and tooltip are localized and overridable via `label`.

@aashish254
