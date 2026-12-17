---
'@astryxdesign/core': minor
---

[breaking] A complete `IconRegistry` must include `drag`.
@imdreamrunner

CLN-0030 completes DEP-0018 (`spec:AST-032` FR6, DEC-3).

Old usage:
A registry typed as `IconRegistry` that has no `drag` entry. 0.7.x accepted it and drew the default grip in its place.

Replacement:
`IconRegistry` is `Record<IconName, ReactNode>`: it requires `drag` like every other shared icon name. TypeScript reports each complete registry without `drag`. A partial `icons` map in `defineTheme` is unchanged and may still leave `drag` out.

Migration:
Add a `drag` entry to every custom registry you type as `IconRegistry`, drawn in that registry's style. The default grip is the six-dot icon: two columns of three dots. The bundled themes use lucide-react's `GripVertical`.

Codemod:
None. Each app supplies its own `drag` artwork, so no rewrite can add it; the type checker names each registry to change.
