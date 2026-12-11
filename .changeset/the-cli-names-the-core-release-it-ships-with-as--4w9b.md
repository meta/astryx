---
'@astryxdesign/cli': minor
---

[breaking] The CLI names its own release as its optional `@astryxdesign/core` peer, instead of `*`; install the CLI and Core at the same version.
@imdreamrunner

CLN-0029 (`architecture:cli-surface`, `spec:AST-017` FR12).

Old usage:
A project installs the CLI beside a Core from another release, such as CLI 0.7.23 beside Core 0.7.20. The CLI's optional Core peer was `*`, so every package manager accepted any pair.

Replacement:
The CLI's optional Core peer is the exact Core version of its own release, the version every theme names: CLI 0.8.0 names `"@astryxdesign/core": "0.8.0"`. npm refuses to install the CLI beside a Core from another release, and pnpm warns. The peer stays optional, so a project that installs the CLI without Core, and a CLI installed for the computer, do not change. `astryx doctor` still reports a CLI and Core on different releases, with the command that aligns them. The note `astryx experimental export` writes into each file, which tells a project with an older CLI how to update it, installs Core, the CLI and the packages the page used that Astryx releases with Core, such as a theme, at one version.

Migration:
Upgrade the CLI and Core in one command, to the same version: `npm install @astryxdesign/cli@0.8.0 @astryxdesign/core@0.8.0`, or the same packages with `pnpm add` or `yarn add`. Keep each package in the dependency field it is in now, and move the themes you install in the same command. Then run `astryx upgrade --from <old Core version> --apply`. Under npm, a command that adds or upgrades the CLI alone, to a release other than the installed Core's, fails with `ERESOLVE`. A command that upgrades Core alone installs it with an `ERESOLVE overriding peer dependency` warning, and `astryx doctor` then reports the mismatch and the command that aligns the CLI.

Codemod:
None. The change is in the CLI's own package metadata: no source, configuration, or project file of an app changes, so `astryx upgrade` has nothing to rewrite.
