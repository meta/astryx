---
'@astryxdesign/cli': patch
---

[fix] On a Node without module hooks (before 22.15, or 23.0 to 23.4), `theme build` on a theme that imports the stylesheet its own build writes (`import './p.css'`, or with `?inline`), from a fresh checkout, now names that stylesheet and the Node version it needs, as it does for a stylesheet that is there. Before, it said "Cannot find module './p.css'" and asked to make every import resolvable, which sent people to fix an import that is correct.

@cixzhang
