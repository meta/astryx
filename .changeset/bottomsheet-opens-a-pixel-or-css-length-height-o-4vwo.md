---
'@astryxdesign/core': patch
---

[feat] BottomSheet opens a pixel or CSS-length `height`, or a standalone sheet's percentage `height`, that is between 92% and 100% of the viewport at 92%, the `tall` ceiling. To keep the old height, size the sheet through `style` at that height plus 48px, the band the sheet reaches below the screen: `style={{height: 'calc(800px + 48px)'}}` for an old `height="800px"`. (#14761)
@imdreamrunner
