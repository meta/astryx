---
'@astryxdesign/core': patch
---

[fix] A horizontal Slider placed beside other content in a row (a flex row that sizes its items to their content) now gives its track the default width of a text field's box in your theme, instead of shrinking to the width of its label with a track too short to use. It adds no minimum width: a sidebar or form that sizes to its content keeps its width, and in a block container the Slider still fills the container's width.

@cixzhang
