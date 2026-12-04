---
'@astryxdesign/core': patch
---

[fix] A disclosure `<summary>`, an element with `role="menuitemcheckbox"` or `role="menuitemradio"`, and editable text (`contenteditable`) now count as nested controls everywhere Core tells a nested control from its container:

- `ClickableCard`, `SelectableCard`, `Item`, `TreeList` rows and `SideNavItem` rows: a click on one inside a row or card no longer runs the row's or card's action, and a press on one no longer darkens the whole row or card. A row whose root is a link still runs and paints.
- `Table` row expansion and tree rows: a click on one inside a row no longer expands or collapses the row. A `Table` inside an editable region now expands and toggles its rows on click, since that region is around the table, not a control in the row.
- `Tokenizer`: in the bottom-sheet field, a click on one inside a custom token no longer opens the sheet.
- `SideNavHeading`: hovering one in the header's end content no longer opens the heading menu.
- A sortable `Table` header that holds one now gets the development warning that the header holds its own control.
- `Toast`: F6 now moves focus to such a control when it is the first control in the newest toast.

@cixzhang
