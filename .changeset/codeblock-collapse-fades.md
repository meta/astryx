---
'@astryxdesign/core': patch
---

[fix] CodeBlock: collapsing or expanding a block no longer lays out the page after it on every frame. The code fades out where it stands and then hides, so the text after the block moves once at the end; expanding shows the code and fades it in. A collapsed block keeps its width, and a collapsed card block with line numbers hides its header divider.

@cixzhang
