---
'@astryxdesign/cli': patch
---

[fix] `astryx upgrade` no longer deletes working `swipeActions` from an `Item` or `ListItem` whose `swipe` may be `undefined`, such as `swipe={undefined}` or an optional prop. Core uses `swipeActions` whenever `swipe` is nullish, so the codemod removed a swipe panel that still worked. On a row that sets `swipe`, it now removes `swipeActions` and `swipeBehavior` only when it can prove `swipe` is set: a call to Core's `createSwipe`, an arrow React `useMemo` whose body is one, a `const` bound to either, or a conditional of those, set once, with no later spread that could unset it. Any other such row keeps them, with a TODO, except a lone `swipeBehavior`, which is still removed since Core ignores it without `swipeActions`, unless a spread may bring `swipeActions`. The codemods that share Core's import check also leave a component or helper name alone where a declaration the scope lookup misses, such as one in a `catch` body or a namespace's `import x =` alias, holds the use.

@HelloOjasMutreja
