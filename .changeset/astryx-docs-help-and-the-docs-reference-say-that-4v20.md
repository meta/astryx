---
'@astryxdesign/cli': patch
---

[fix] The docs() reference and `astryx docs cli/commands/docs` say that part of a title more than one section has returns the first of them, as the command does, and neither they nor `astryx docs --help` list that query as an ERR_UNKNOWN_SECTION or exit-1 case any more. (#14658)
@imdreamrunner
