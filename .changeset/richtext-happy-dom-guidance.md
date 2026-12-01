---
'@astryxdesign/richtext': patch
---

[docs] The RichTextEditor docs say the Markdown helpers parse no HTML and create no DOM, and tell apps that parse untrusted HTML with `@lexical/headless/dom` (`withDOM`) to override `happy-dom` to 21.0.4 or later, since earlier versions have security advisories for untrusted HTML.

@cixzhang
