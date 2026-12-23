---
'@astryxdesign/core': patch
---

[fix] Selector and MultiSelector: a held Enter or Space now acts once. Before, each auto-repeat of the held key acted again, so holding Enter on a closed Selector opened it, picked the highlighted option, and reopened it in a flicker, and holding it in a MultiSelector toggled the highlighted option or fired its action cell on every repeat. Held arrows still move the highlight, and a fresh press still picks or toggles.

@r1shabhsharma05
