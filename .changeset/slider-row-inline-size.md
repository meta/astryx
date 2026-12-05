---
'@astryxdesign/core': patch
---

[fix] A horizontal Slider placed beside other content in a row (a flex row that sizes its items to their content) now takes the default width of a text field, instead of shrinking to the width of its label with a track too short to use. In block layout it still fills its container, and `width` still sizes it.

@cixzhang
