---
'@astryxdesign/core': patch
---

[fix] `SideNavSection`: while the section header is hidden (`isHeaderHidden` or a collapsed rail), its `endContent` is inert, so Tab no longer stops on a control nobody can see and screen readers no longer find it. The end content still renders.

@cixzhang
