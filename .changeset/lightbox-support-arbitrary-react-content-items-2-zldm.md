---
'@astryxdesign/core': patch
---

[feat] Lightbox's `media` takes custom items, `{type: 'custom', content, label, caption?}`, beside images and videos in one gallery, and `useLightbox` takes the same items. The required `label` names a custom item for screen readers. Custom content keeps its own keys and drags, and it never zooms. A caller's `onKeyDown` now runs before Lightbox's arrow keys and `+`, `-` and `0`, so `preventDefault()` there skips Lightbox's shortcut; before, Lightbox's shortcut ran first.

@jiunshinn
