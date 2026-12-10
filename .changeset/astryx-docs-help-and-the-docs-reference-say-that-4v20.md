---
'@astryxdesign/cli': patch
---

[fix] The docs() reference and `astryx docs cli/commands/docs` say that part of a title more than one section of a topic has returns the first of them, as the command does, and neither they nor `astryx docs --help` list that query as an ERR_UNKNOWN_SECTION or exit-1 case any more. A namespace section read that more than one guide matches still fails, and help says so. (#14658)
@imdreamrunner
