---
'@astryxdesign/core': patch
---

[feat] `SelectableCard` takes `value`. A card with a `value` in place of `isSelected` and `onChange` is a member of the card group around it, and the group gives the card its selection, its input and its disabled default. In a single-choice group the card is a native radio that selects and never deselects itself; in a multiple-choice group it is a checkbox that submits its `value` under the group's name. The new `SelectableCardMemberProps` type describes a member. `SelectableCardProps` keeps its members, and TypeScript rejects `isSelected` or `onChange` written beside `value`. Outside a group, a card with a `value` is unselected and inert: it reads as disabled and ignores clicks. A standalone card keeps its props type, DOM and behavior unless a `value` reaches it in a way TypeScript does not check, such as a props spread: outside a group such a card renders unselected and disabled; inside a group it becomes a member, and its own `isSelected` and `onChange` are ignored.

@ernestt
