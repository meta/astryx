---
'@astryxdesign/core': patch
---

[component] Promote `CommentPin` to Core, imported from `@astryxdesign/core/CommentPin` or the package root together with `CommentUser`, the person record its participants take. CommentPin is the avatar-first button that anchors a comment thread, or a group of threads, over content or in a content margin. A single pin shows its lead participant; a group shows up to three participant circles and the thread total. An accent dot marks unread threads. Three sizes follow the element-size scale. The pin keeps no state of its own: `onClick` opens the area it annotates, and `isHighlighted` draws its accent outline while that area is open. A `usePopover` thread's `triggerProps`, spread on the pin with its `triggerRef`, give the button its expanded state. A Lab canary caller that passed `isSelected` and `onSelectedChange` passes `isHighlighted` and `onClick` instead. The host owns anchors, grouping, and which pins render. `@astryxdesign/lab` no longer exports `CommentPin`: an app that used the Lab canary imports it from `@astryxdesign/core` instead.

@ernestt
