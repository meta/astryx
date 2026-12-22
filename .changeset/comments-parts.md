---
'@astryxdesign/core': patch
---

[feat] Comments: five new parts for a discussion, from `@astryxdesign/core/Comments`. `CommentLayout` docks a `CommentComposer` below a scrolling `CommentList`, whose `CommentThread`s hold a first `Comment`, its replies, an optional typing row and an optional reply box, joined by a thread line. The parts take React nodes and hold no data or state: the product maps over its own comments and owns posting, replying, editing, deleting and resolving.
@ernestt
