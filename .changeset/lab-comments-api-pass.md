---
'@astryxdesign/lab': patch
---

[experimental] In Comments, the emoji picker is a render prop: `hasEmojiPicker` becomes `renderEmojiPicker`, which receives `onSelect` and returns the picker, and a composer shows no emoji button without it. `loadVersions` returns the full edit history, current version included, at once or as a Promise, and replaces `previousVersions`. A reaction option is `{key, emoji, label?}`, with `isSelected` in place of `reactedByViewer`. `CommentData` no longer has `updatedAt` or `seenBy`.

@ernestt @cixzhang
