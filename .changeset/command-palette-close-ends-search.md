---
'@astryxdesign/core': patch
---

[fix] Closing a `CommandPalette` by any route now ends a search that still waits for an answer. The reopened palette shows no query, results or spinner from that search; before, they stayed until the abandoned request answered. A palette that unmounts also ends its waiting searches, so later palettes do not stay busy. A query that has already settled stays on an app close (`isOpen={false}`) until the reopened palette's bootstrap answers, as before.

@vjeux
