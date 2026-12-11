---
'@astryxdesign/cli': minor
---

[breaking] A shadcn install writes a v3 `.astryx/<item>.json` receipt that records `demoMediaReplaced` and `demoContentReplaced`; upgrade the CLI before you upgrade an item installed from 0.8.0 on.
@imdreamrunner

CLN-0027 (`spec:AST-028` FR13).

Old usage:
A block, page, example, or showcase installed through the Astryx shadcn registry gets a v2 `.astryx/<item>.json` receipt beside its source. Only the registry item's description says how many demo media references and demo content elements the install replaced.

Replacement:
An item installed from the 0.8.0 registry on, or from the canary preview registry, gets a v3 receipt. It adds `demoMediaReplaced` and `demoContentReplaced`: the number of demo media references and demo content elements the install replaced with marked placeholders, the same counts `template copy` reports. `astryx upgrade` reads v1, v2, and v3 receipts. When it updates an item that has a v2 receipt, or refreshes that receipt, it writes the registry's v3 receipt. A CLI released before 0.8.0 cannot read a v3 receipt: its `astryx upgrade` reports the receipt as invalid and changes neither the item nor its receipt. A registry that serves a release before 0.8.0 keeps writing v2 receipts, so a 0.7 CLI keeps upgrading the items it installs.

Migration:
Upgrade `@astryxdesign/cli` to 0.8.0 or later, at the same version as `@astryxdesign/core`, before you run `astryx upgrade` in a project that has an item installed from the 0.8.0 registry on. An item installed earlier keeps its v2 receipt until `astryx upgrade` updates the item or refreshes its receipt.

Codemod:
None. The receipt is a file that the shadcn client installs and `astryx upgrade` writes. No app source or configuration refers to its fields, so there is nothing to rewrite.
