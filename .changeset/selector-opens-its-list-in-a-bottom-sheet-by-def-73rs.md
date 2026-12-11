---
'@astryxdesign/core': minor
---

[breaking] Selector opens its list in a bottom sheet by default on a compact touch screen; pass `presentation="popover"` to keep the anchored popover.
@imdreamrunner

CLN-0020 for Selector (DEP-0011; `component:Selector` DEC-1, FR4).

Old default:
With no `presentation`, Selector opened its list in an anchored, non-modal popover on every device, as `presentation="popover"` does.

New default:
`presentation` defaults to `'adaptive'`. On a compact touch screen, the list opens in a modal bottom sheet: the trigger reports `aria-haspopup="dialog"`, focus moves into the sheet, and focus returns to the trigger when the sheet closes. A compact touch screen has a coarse primary pointer (a finger) and a viewport narrower than the theme's `md` width point (768px by default) or shorter than 500px, so a phone in landscape counts. A tablet, a touch screen at least 768px wide and 500px tall, and a mouse or trackpad at any window size keep the anchored popover. The server render and the hydrating render show the popover trigger; on a phone, the trigger reports the dialog after hydration. `presentation="popover"` and `presentation="bottom-sheet"` keep their meaning. MultiSelector and DropdownMenu keep `popover` as their default.

Selectors inside other components follow the new default, because they pass no `presentation` and their component has no prop that sets it: Pagination's page-size selector, Table's column filter selectors, the field, operator and value selectors of PowerSearch's popover editor (PowerSearch with `presentation="popover"`), and the RichText editor toolbar's block-format selector. On a compact touch screen, each of them opens a bottom sheet.

Migration:
Keep the default where a bottom sheet on a phone suits the product. Where the anchored popover must stay on every device, add `presentation="popover"` to that Selector.

Codemod:
None. A codemod that adds `presentation="popover"` to every Selector would opt every caller out of the new default, so `astryx upgrade` leaves Selector unchanged.
