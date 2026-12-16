---
'@astryxdesign/core': patch
---

[feat] Tooltip and useTooltip take `maxWidth`, the widest the tooltip grows before its content wraps. A number is pixels, and a string is a plain positive length, an unsigned number with no exponent, then a unit, such as `'24rem'`. The default stays 300 px. Any other value keeps the 300 px default: a number that is not positive and finite, or a string such as a percentage, a keyword, a function (`calc()`, `var()`), a zero or negative length, a number without a unit (`'384'`), or a unit the browser rejects (`'5foo'`).

@nynexman4464
