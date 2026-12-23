---
'@astryxdesign/core': patch
---

[fix] Tooltip: text and icons inside a tooltip now take the tooltip's own text color, whatever text role they use. Before, a `Text`, an icon or accent text in a tooltip drew in the page's text colors on the tooltip's inverted surface, so in light mode it was dark on dark and could not be read. In Butter, Gothic and Y2K, default inline `Code` keeps its own text color.

@cixzhang
