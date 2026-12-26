---
'@astryxdesign/core': patch
---

[component] Add CopyToClipboard component

An icon-only button named by the required `label` that copies text to the clipboard: the copy behavior is delegated to the clipboard copy hook shared with CodeBlock and Timestamp, the icon flips from copy to check while the copied confirmation is active, and to a cross while a failed write is shown. Both states are announced to assistive technology. Its resting tooltip defaults to a localized "Copy to clipboard" that `tooltip` replaces, and the "Copied" and failure names are localized.

@aashish254
