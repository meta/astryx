---
'@astryxdesign/core': patch
---

[feature] `useTableLoadingState` shows that a data-driven Table is loading. While `isLoading` is true and the Table has no rows, the Body shows placeholder rows under the header instead of the empty state; rows that exist stay while the Table loads again. The table is busy while loading, and screen readers hear "Loading rows" once when a load starts, unless it ends within a frame or an infinite-scroll Load more is busy before "Loading rows" goes out.

@humbertovirtudes
