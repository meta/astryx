---
'@astryxdesign/cli': patch
---

[fix] `astryx docs` text names the commands in a doc's description with the project's command, as it already did in the doc's body and in namespace summaries: in a topic read, its `--index`, the rows of `astryx docs`, and the suggestions after an unknown topic. Before, these printed a bare `astryx …` command, for example `` `astryx init --to` `` in `docs cli/skill-places`, which does not run in a project without a global `astryx`. Under `--json`, `description` fields and an error's `suggestions` keep the bare command, as before. A skill's text, in `astryx docs skills/<name>` and in the body of each `SKILL.md` that `astryx` writes, now names a command in its doc's description with the project's command, as the body already did. The skill's own `description` keeps the bare command in the `SKILL.md` front matter, the `astryx docs skills` rows and `--json`; in text, the suggestions after an unknown skill name its commands with the project's command.

@dante01yoon
