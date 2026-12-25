---
'@astryxdesign/core': patch
---

[fix] TopNavItem's action and Popover's `role="button"` trigger ignore the auto-repeat of a held key, so a held key is one press. A held Enter no longer runs the `onClick` of a TopNavItem without an `href` again on every repeat. A held Enter or Space that stays on a `role="button"` trigger that Popover wraps or reaches through `anchorRef`, other than a native `<button>`, no longer opens and closes the popover for as long as it is down.

@dante01yoon
