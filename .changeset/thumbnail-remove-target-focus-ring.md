---
'@astryxdesign/core': patch
---

[fix] Thumbnail: the remove button takes presses across 24 by 24 px for every pointer (it was 20 by 20 with a mouse); keyboard focus on Remove shows one focus ring, not a second ring around the image; a caller `role` no longer replaces the thumbnail's group role; and a disabled thumbnail reflects `data-disabled` on its `thumbnail` target, so a theme can style it.
@cixzhang
