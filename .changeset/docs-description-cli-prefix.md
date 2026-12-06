---
'@astryxdesign/cli': patch
---

[fix] `astryx docs` text names the commands in a doc's description with the project's command, as it already did in the doc's body and in namespace summaries: in a topic read, its `--index`, the rows of `astryx docs`, and the suggestions after an unknown topic. Before, these printed a bare `astryx …` command, for example `` `astryx init --to` `` in `docs cli/skill-places`, which does not run in a project without a global `astryx`. JSON keeps the bare command, as before. An integration skill file written from a skill doc whose description names an `astryx` command now names it with the project's command too, as its body already did.

@dante01yoon
