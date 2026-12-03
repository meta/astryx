---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade` no longer deletes working `swipeActions` from an `Item` or `ListItem` whose `swipe` may be `undefined`, such as `swipe={undefined}` or an optional prop. Core uses `swipeActions` whenever `swipe` is nullish, so the codemod removed a swipe panel that still worked. It now removes the deprecated props only when `swipe` is always set (a `createSwipe` call, or a `const` or `useMemo` that gives one), and otherwise leaves them with a TODO.

@HelloOjasMutreja
