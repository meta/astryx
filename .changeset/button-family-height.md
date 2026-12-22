---
'@astryxdesign/core': minor
---

[breaking] Button, IconButton, ToggleButton and the members of ButtonGroup and ToggleButtonGroup share one control height: a member's minimum height is its size's element-size token, its block padding is what the token leaves around one label line, and a member whose label fits one line and whose caller sets nothing on the block axis (no `height`, `minHeight`, `blockSize`, `minBlockSize`, block padding, block border or `boxSizing`) is exactly the token at every browser default font size, zoom level and theme. At a set text size (iOS Dynamic Type, Android's font scale) the token stays where it is, so the member holds it and an enlarged label is cut at its edges (at its content box when a caller adds block padding or a border); a label line that fits keeps its whole line box, also inside a theme's border. A caller's `minHeight` with `height` in `xstyle` sets a smaller height.

Old usage: A caller's `height`, `blockSize`, `maxHeight` or `maxBlockSize` in `xstyle` set a Button's height, also below its size (`xstyle` `{height: 20}` or `{maxHeight: 20}` rendered a 20px Button). A labelled Button grew to one label line at a larger text size or with a caller's larger label font, and an icon-only Button kept a fixed height.

Replacement: The size token is the minimum height, and a member is exactly the token only when its caller sets nothing on the block axis (a caller's block padding, block border or `boxSizing: 'content-box'` changes the height from the token). So `height`, `blockSize`, `maxHeight` or `maxBlockSize` alone below the token stops at the token (a `sm` Button renders 28px at the default text size), and so does `minHeight` alone; a caller's label font whose line is taller than the token is cut; either one above the token makes the member that tall, and a caller's `minHeight` with `height` sets a smaller one. Every member whose caller sets nothing on the block axis (no `height`, `minHeight`, `blockSize`, `minBlockSize`, block padding, block border or `boxSizing`) is its token at every browser default font size, and the token grows with that font size.

Migration: A Button sized below its token (with `height`, `blockSize`, `maxHeight` or `maxBlockSize`) sets `minHeight` beside `height` (or `minBlockSize` beside `blockSize`) in `xstyle` (`{height: 20, minHeight: 20}`). A Button whose caller's label font needs a taller line sets that height with `minHeight`. A content-sized Button (`height: 'auto'` or `'fit-content'`, or `blockSize: 'auto'`) is now its token tall, because its block padding comes from the token; to keep a taller size, set `minHeight`. A Button sized at or above its token needs no change.

Codemod: None. An `xstyle` value is composed at runtime from StyleX styles anywhere in an app, so a static rewrite cannot tell which styles reach a Button.

@cixzhang
