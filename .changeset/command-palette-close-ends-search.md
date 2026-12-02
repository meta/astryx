---
'@astryxdesign/core': patch
---

[fix] Closing a `CommandPalette` by any route now ends a search that still waits for an answer. With no other transition pending, the reopened palette shows no query, results or spinner from that search; before, they stayed until the abandoned request answered. A palette that unmounts also ends its waiting searches, so they no longer keep later palettes busy. A query that has already settled stays on an app close (`isOpen={false}`) until the reopened palette's bootstrap answers, as before. Known gap: while another async transition on the page is still pending, such as a Button's `clickAction` or another palette's waiting search, a palette closed mid-search can reopen showing that search's query, rows and loading state until the other transition settles.

@vjeux
