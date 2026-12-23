---
'@astryxdesign/core': patch
---

[fix] Typeahead: a Typeahead result that renders as a `TypeaheadItem` with `isDisabled` (`renderItem` returns it directly, or the default rendering), in its usual layout (not `item.element`), is now announced as disabled, and Enter, click or tap on it picks nothing and leaves the list open, also inside a shadow root. Moving the pointer onto it clears the highlight; arrow keys still reach it.

@cixzhang
