---
'@astryxdesign/core': patch
---

[fix] ChatComposerDrawer: collapsing or expanding the drawer no longer resizes the composer on every frame. The content fades out where it stands and then hides, so the composer takes its new height once; expanding shows the content and fades it in.

@cixzhang
