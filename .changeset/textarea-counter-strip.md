---
'@astryxdesign/core': patch
---

[fix] TextArea: with `maxLength`, text no longer runs under the character counter at any scroll position. A strip in the field's background runs along the bottom with the counter on it, so lines scrolled into that space hide across their whole width, and the line with the caret stays above it. The field's height, the number of visible rows and the resize grip's corner are unchanged; in a field with a counter, the text ends a little earlier, so nothing shows beside the grip.

@HelloOjasMutreja
