---
'@astryxdesign/core': minor
---

[breaking] Item and ListItem no longer accept `swipeActions` or `swipeBehavior`; use `swipe={createSwipe(…)}`.
@imdreamrunner

CLN-0025 completes DEP-0017 (`spec:AST-057` FR1, FR10).

Old usage:
`swipeActions={{leading, trailing}}` and `swipeBehavior` on `Item` and `ListItem`, and the `ItemSwipeAction` and `ItemSwipeActions` types, deprecated in 0.7.17.

Replacement:
`swipe={createSwipe({leading, trailing, swipeBehavior})}`, shipped in 0.7.17, from `@astryxdesign/core/Swipe` or the package root. Each action needs an `id`, and its `onActivate` receives `{id, itemKey}`. `ItemSwipeAction` maps to `SwipeAction` and `ItemSwipeActions` to `CreateSwipeOptions`; `ItemSwipeActionVariant` and `ItemSwipeBehavior` stay. TypeScript reports the removed props and types. A JavaScript caller that still passes the props gets a row with no swipe actions; React passes them to the row's element as unknown attributes and warns about them in development. `Item` no longer loads swipe code with `import()`: the gesture comes only with `createSwipe`, so a row given `swipe` is swipeable at its first paint.

Migration:
Replace `swipeActions={X}` with `swipe={NAME}`, and define `const NAME = createSwipe(X)` once, at module scope or in `useMemo` when a handler reads component state. Move `swipeBehavior={B}` into the options as `swipeBehavior: B`. Give each action an `id`. On a `ListItem`, a handler can read the row from the `itemKey` that `onActivate` receives. Where a row already sets `swipe`, delete the old props, and if `swipe` can be undefined, move their actions into the value it falls back to.

Codemod:
`astryx upgrade --from <version>` runs `migrate-item-swipe-actions-to-swipe`, the rewrite that shipped with the deprecation, again in this release. It makes the static changes above. Where it cannot prove the result, it keeps the old props and adds a `TODO(astryx upgrade)` comment: a value that does not show every entry as an object literal, a row that spreads props, a condition whose branches it cannot key alike, and a row whose `swipe` it cannot prove is always set. On that last row the TODO says Core no longer reads the old props: move their actions into the value `swipe` falls back to. The type checker reports every old prop the rewrite leaves.
