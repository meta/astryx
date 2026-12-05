---
'@astryxdesign/core': patch
---

[fix] A horizontal Slider placed beside other content in a row (a flex row that sizes its items to their content) now gives its track a fixed 13.75rem (the box of a default-theme text field), instead of shrinking to the width of its label with a track too short to use. As with a text field, a container that sizes to its content (such as a sidebar with a flex basis) now grows to hold that width; a flex row can still shrink it. A wider label or a text value beside the track still adds to its width. In a block container it still fills the container's width, and `width` still sizes it.

@cixzhang
