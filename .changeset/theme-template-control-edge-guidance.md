---
'@astryxdesign/cli': patch
'@astryxdesign/core': patch
---

[docs] The theme template's comment and Core's color-scale generator comment no longer list a 3:1 control edge among their contrast guarantees. Both say the generator tone-bumps `--color-border-control` toward 3:1 today, and that whether a rendered control needs a 3:1 edge is decided per control.

@cixzhang
