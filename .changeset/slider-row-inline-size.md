---
'@astryxdesign/core': patch
---

[fix] A horizontal Slider placed beside other content in a row (a flex row that sizes its items to their content) now gives its track the default width of a text field's box (13.75rem), instead of shrinking to the width of its label with a track too short to use. A wider label or a text value beside the track still adds to its width. In block layout it still fills its container, and `width` still sizes it.

@cixzhang
