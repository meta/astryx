---
'@astryxdesign/core': patch
---

[chore] The animated-layout engine gains two exits for components to use. In a component's own area, an exiting element can keep its space until its exit ends, so the content after the area moves once, when the exit ends, instead of jumping as the exit starts; an area that paints a surface clips its own end edge with the conceal. An element that plays its own exit fade can give up its space in one layout with nothing drawn on it. A handle from `useAnimatedLayout` keeps today's exit.

@vjeux
