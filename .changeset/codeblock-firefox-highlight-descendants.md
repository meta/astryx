---
'@astryxdesign/core': patch
---

[fix] CodeBlock and CodeEditor syntax colours now show in Firefox. The injected `::highlight()` rules also match the `[data-line]` descendants that hold the highlighted text, because Firefox does not inherit highlight styles from `code` to those descendants. Chromium painting is unchanged.
@joshwilsonwill-boop
