---
'@astryxdesign/cli': patch
---

[fix] `astryx doctor`'s `core-props` check and `astryx experimental export`'s Core prop-name warning name the TypeScript and React types install commands with the project's package manager, such as `pnpm add -D typescript@6`, instead of always npm. When lockfiles of several package managers tie and nothing in the project picks one, they print no command and name the lockfiles instead.
@dante01yoon
