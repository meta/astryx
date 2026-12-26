---
'@astryxdesign/core': patch
---

[feat] Typeahead: `isLoading` and `changeAction` join the input family's busy and Transition Action contracts

Typeahead could show a search in flight but had no way to say its value was busy. `isLoading` marks the field value as resolving or being saved: the end-lane Spinner shows and the combobox carries `aria-busy`, while the search source and its results stay untouched. `changeAction` runs after `onChange` with the same proposed item, in a React transition, on both value paths (selection and the clear button). The proposed item shows as the token until `value` accepts or replaces it, or until the Action settles: accept the item in `onChange` or inside the Action, or the token returns to `value` when the Action settles. A controlled value that arrives while the Action is pending wins at once. While a save is pending, the clear button follows the proposed item. A search in flight and a busy value share one Spinner and one `aria-busy`. When the focused token leaves while it shows a pending proposal, because the Action was not accepted or the parent replaced `value` before it settled, focus moves to the input instead of the page.

@AKnassa
