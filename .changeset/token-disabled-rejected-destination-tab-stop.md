---
'@astryxdesign/core': patch
---

[fix] Disabling a link Token whose `href` is a rejected destination (such as a `javascript:` URL) no longer adds a tab stop. The Token keeps `aria-disabled`, and keyboard users no longer land on a link that had no tab stop before it was disabled.

@cixzhang @korkt-kim
