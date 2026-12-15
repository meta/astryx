---
'@astryxdesign/core': patch
---

[fix] InputGroup: an `error` `status` passed to the group now sets `aria-invalid="true"` on each member field without a `status` of its own (TextInput, NumberInput, Selector, MultiSelector, Typeahead, Tokenizer outside its bottom-sheet presentation, and DateInput and TimeInput on every surface: popover, native and bottom sheet). Before, the members were described by the group's error message but never announced as invalid, because the group's `role="group"` cannot carry `aria-invalid`; now a screen reader announces each such member as invalid, except a grouped Tokenizer in its bottom-sheet presentation (below). A member given its own `status` keeps using it, except a grouped Tokenizer, which drops its own `status` inside a group, so the group's error applies to it. A grouped Tokenizer in its bottom-sheet presentation, whose control is a button, carries no `aria-invalid`, because WAI-ARIA 1.2 does not support it on a button. No API change.

@HelloOjasMutreja
