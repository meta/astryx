---
'@astryxdesign/core': patch
---

[fix] A page with two root `Theme`s, a `system` one and one that forces `light` or `dark` mounted after it, now draws the page in the forced mode when the `system` root runs this version of Core. Before, the forced root's write to `<html>` changed the page's scheme, and the `system` root took the page back, so `<html>` lost its `data-theme`. A root that only follows a change of the page's scheme keeps its place; mounting, or changing its mode, theme or reduced motion, still makes it the root that sets the page.

@cixzhang
