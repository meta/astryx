---
'@astryxdesign/core': patch
---

[chore] ScrollableArea's scrollbar colors move into an internal style module, `@astryxdesign/core/internal/scrollbarPresentation.stylex`, which Lab's InfinityScrollbar also uses. Nothing an app sees changes; the entry is internal and outside the public API.

@cixzhang
