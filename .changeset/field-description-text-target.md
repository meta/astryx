---
'@astryxdesign/core': patch
---

[fix] Field: a visible field description now renders through Text, so a theme reaches it on Text's target (`components.text`, for example `type:supporting`), as it already reaches the description beside a horizontal label. Before, a theme could reach the ordinary description only by its `id` or its position. A hidden description is unchanged. Reported by @duytbp.

@cixzhang
