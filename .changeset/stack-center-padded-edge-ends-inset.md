---
'@astryxdesign/core': patch
---

[fix] Stack, Center: a full-bleed child inside a padded Stack or Center (such as a full-bleed Divider) now stops at its container's content edge. It no longer pulls by an outer Card's or Section's padding and reaches into the Stack's or Center's padding. Inside a padded Stack or Center, a Table's edge cells keep their density padding and a Layout's regions keep their own outer padding, as outside a container.

@cixzhang
