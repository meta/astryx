---
'@astryxdesign/core': patch
---

[component] Promote `CommentPin` to Core, imported from `@astryxdesign/core/CommentPin` or the package root together with `CommentUser`, the person record its participants take. CommentPin is the avatar-first button that anchors a comment thread, or a group of threads, over content or in a content margin. A single pin shows its lead participant; a group shows up to three participant circles and the thread total. An accent dot marks unread threads. Three sizes follow the element-size scale. The pin keeps no open state of its own: spread a disclosure's trigger props on it, such as `usePopover`'s `triggerProps` with its `triggerRef` and `toggle`, and the pin exposes `aria-expanded` and `aria-controls` for the thread it opens and draws its accent outline while expanded. A Lab canary caller that passed `isSelected` or `onSelectedChange` passes its disclosure's `aria-expanded` instead. The host owns anchors, grouping, and which pins render. `@astryxdesign/lab` no longer exports `CommentPin`: an app that used the Lab canary imports it from `@astryxdesign/core` instead.

@ernestt
