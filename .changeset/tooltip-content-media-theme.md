---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
'@astryxdesign/theme-gothic': patch
'@astryxdesign/theme-matcha': patch
---

[fix] Tooltip content that uses `Text` or other token-colored components, as the Tooltip docs show, now reads on the tooltip's inverted surface instead of taking the surface's own color. The content takes the tokens of the media side whose text reads best on that surface, measured on the surface when the tooltip shows, as Toast's content does. Plain text, and bare text beside other elements, keeps the tooltip's own text color. Before the side is measured, the content's text and icon colors take the tooltip's own text color, so it reads in every theme. In the Gothic and Matcha themes, and the Gothic and Matcha theme templates that `astryx` copies into a project, secondary text on a light media surface is darker, so it reaches 4.5:1 on their tooltip and other light inverted surfaces.

@cixzhang
