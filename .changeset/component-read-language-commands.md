---
'@astryxdesign/cli': patch
---

[fix] A component read with `--zh`, `--dense` or `--lang zh|dense` now keeps the requested language or format in the follow-up commands it prints, when it prints them: the `--props` and `--detail full` commands, and the commands that read the component's pieces, in the default short answer and at `--detail full`. The short answer of a hook documented with props (`hook <name> --zh --detail compact`) does the same. Before, those commands left the option out, so running one as printed gave the default doc.

@dante01yoon
