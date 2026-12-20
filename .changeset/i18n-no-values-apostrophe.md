---
'@astryxdesign/core': patch
---

[fix] A translated message with no values now reads its apostrophe quoting as ICU MessageFormat does: an app override such as `Don''t save` shows "Don't save", and a quoted brace shows the brace. A message with no apostrophe is still returned as written.
@cixzhang
