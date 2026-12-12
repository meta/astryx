---
'@astryxdesign/cli': patch
---

[fix] `astryx component --list --detail compact` names the commands in a component's description with the project's command, as a read of that component already does. Before, the list printed a bare `astryx …` command, for example `` `astryx hook useCollapsible` `` in `Collapsible`'s description, which does not run in a project without a global `astryx`. Under `--json` the `description` field keeps the bare command, as before.

@dante01yoon
