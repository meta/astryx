---
'@astryxdesign/core': patch
---

[feat] The Comments family joins Core, imported from `@astryxdesign/core/Comments` or the package root, built from parts. `CommentList` shows threads and activity in time order in a labelled log and docks the `CommentComposer` it receives as `composer`. `CommentThread` is one conversation, such as a margin comment or a thread in a Popover. `Comment` is one comment, named for screen readers by its author and creation time, and stands on its own. `CommentComposer` writes new comments and replies. `CommentsProvider` holds the shared behavior when you arrange the parts yourself, and `useCommentThread`, `useCommentComposer` and `useCommentHistory` give a piece you place the state it needs. Add your own pieces as children: an action in `CommentActions`, a quoted passage with `CommentQuote`, an activity row with `CommentEvent`, a version body in `CommentHistoryVersion`, a row aligned with the avatars in `CommentAvatarColumn`, and controls or an emoji picker in `CommentComposerFooter` and `CommentComposerEmojiButton`. The host owns the data and every action. A thread is a Section on a Card, Dialog, BottomSheet or Popover, and an outlined Card on the page.

@ernestt
