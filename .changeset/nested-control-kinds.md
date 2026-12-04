---
'@astryxdesign/core': patch
---

[fix] A disclosure `<summary>`, an element with `role="menuitemcheckbox"` or `role="menuitemradio"`, and editable text (`contenteditable`) now count as nested controls wherever Core's shared nested-control list tells a nested control from its container. A click on one belongs to that control, and a press on one paints only that control:

- `ClickableCard`, `SelectableCard`, `Item` and `TreeList` rows: a click on one inside the row or card no longer runs the row's or card's action, and a mouse or pen press, or a finger press where the primary pointer is coarse, on one no longer darkens the whole row or card. A row whose root is a link still runs and paints.
- `SideNavItem` rows with `actions` or an expand toggle: a mouse or pen press, or a finger press where the primary pointer is coarse, on one in the row's `actions` no longer darkens the whole row. A click there is unchanged, since `actions` never ran the row. In `endContent`, which sits inside the row's own link or button, a press and a click still belong to the row.
- A clickable `Token`: a click or a press on one of these in `endContent` neither runs `onClick` nor paints the token. A click on an editable form control or its label there no longer runs `onClick` either, so the click now matches the press. A control marked `aria-readonly` there still runs `onClick` and paints the token. A natively read-only input (`readOnly` with no `aria-readonly`) there no longer runs `onClick`.
- A `Token` that is both a link and removable: a click on one in `endContent` no longer follows the link or runs `onClick`.
- `TextInput`, `TextArea` and `NumberInput`: a click on one in the field's start icon no longer moves focus to the input.
- The `Tokenizer` sheet field: a click on one inside a custom token no longer opens the sheet.
- `FieldLabel` with a `ReactNode` description: a click on one in the description no longer reaches the field's control.
- `Overlay` on a touch screen: a tap on one in the media no longer toggles the overlay.
- `Toast`: a swipe that starts on a disclosure summary, or on a menu checkbox or radio that has no `tabindex`, no longer moves the toast, and F6 moves focus to one when it is the first focusable control in the newest toast. F6 skips a control role on an element that takes no focus, so it reaches the toast's next control instead.
- `SideNavHeading`: hovering or clicking one in the heading's `icon` no longer opens the heading menu.
- The menu bottom sheet: a press on one in a row's content stays with that control.
- `Table` row expansion and tree rows: a click on a disclosure summary or a menu checkbox or radio inside a row no longer expands or collapses the row. A `Table` inside an editable region now expands and toggles its rows on click, since that region is around the table, not a control in the row.
- A sortable `Table` header that holds one with no `tabindex` of its own now gets the development warning that the header holds its own control.
- The exported `INTERACTIVE_SELECTORS`, `hasInteractiveAncestor`, `useClickableContainer` and `useInputContainer` include them, so a container built on them changes the same way.

@cixzhang
