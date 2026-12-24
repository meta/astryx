---
'@astryxdesign/core': patch
---

[fix] Field, Switch and CheckboxInput: a visible description now renders through Text (`type="supporting"`, `data-color="secondary"`), so a theme reaches it on Text's target (`components.text`, for example `type:supporting` or `color:secondary`), as it already reaches the description beside a horizontal label. Before, a theme could reach the description only by its `id` or its position. With a published theme the description keeps its font, size, line height and colour, because each one's type scale already gives supporting text this font, size and line height, and a word longer than the description's width now wraps instead of overflowing; a theme with its own `text` rules for `type:supporting` or `color:secondary` now styles these descriptions too. A hidden description is unchanged.

Reported by:

@duytbp

@cixzhang
