---
'@astryxdesign/core': patch
'@astryxdesign/theme-gothic': patch
'@astryxdesign/theme-matcha': patch
---

[fix] Tooltip content that uses `Text` or other token-colored components, as the Tooltip docs show, now reads on the tooltip's inverted surface instead of taking the surface's own color. The content takes the tokens of the media side whose text reads best on that surface, as Toast's content does, from the theme's inverted surface in the scheme the page draws in and then from the painted surface. Plain text, and bare text beside other elements, keeps the tooltip's own text color. A tooltip that is open before its side code has loaded, which only a tooltip open at load can be, takes the side opposite the page's scheme until it loads. In the Gothic and Matcha themes, secondary text on a light media surface is darker, so it reaches 4.5:1 on their tooltip and other light inverted surfaces.

@cixzhang
