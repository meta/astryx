---
'@astryxdesign/cli': patch
---

[fix] The doc type check, the prop-drift check (including its note for a TypeScript older than 4.8) and the `experimental icon new-set` receipt now name the TypeScript install with the project's package manager, as doctor's core-props check already does, and name no command when lockfiles of several package managers sit together and nothing in the project picks one. The icon set docs write that step as a package-manager step, so they show it with the reader's package manager like other docs.

@dante01yoon
