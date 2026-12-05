---
'@astryxdesign/core': patch
---

[fix] The on-screen keyboard's height reads the whole keyboard while Safari on iOS pans the page to a focused field. During that pan, Safari reports `innerHeight` as the layout viewport's height below the visual viewport's top: the visual viewport's height where the pan is the whole keyboard, and more where the pan is shorter. For one report while the pan overshoots, `innerHeight` lags and ends above the visual viewport's bottom. So the height read 0, or only the part of the keyboard below the pan. At a visual-viewport scale of 1, where `innerHeight` equals the visual viewport's height or the root's client height less the pan, or ends above the panned visual viewport's bottom, and the root is as wide as the visual viewport, the layout viewport's height now takes the root's client height where it is larger.

@vjeux
