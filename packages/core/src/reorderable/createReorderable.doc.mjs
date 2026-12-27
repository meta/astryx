// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'createReorderable',
  displayName: 'createReorderable',
  // A factory documented as a hook: listed with the utilities, as useLayer
  // is, not as a tile in the components gallery.
  group: 'Utilities',
  keywords: [
    'reorder',
    'reorderable',
    'drag',
    'sort',
    'list',
    'handle',
    'grip',
    'move',
    'UIKit',
    'UITableView',
    'touch',
    'keyboard',
  ],
  params: [
    {
      name: 'options',
      type: 'ReorderableOptions',
      description:
        'One options object: `createReorderable({onReorder, isReorderable, handle})`. A bare function is not accepted.',
      required: true,
    },
    {
      name: 'options.onReorder',
      type: '(move: {key: Key; to: number}) => void',
      description:
        "Called once per committed move (a drop, or each move in reorder mode) with the moved item's key and its index after the move, in the full order of the collection's items. Apply it by rendering the items in their new order. A cancelled move calls nothing. The latest function given is the one called, so the object may be made on every render.",
      required: true,
    },
    {
      name: 'options.isReorderable',
      type: '(key: Key) => boolean',
      description:
        'Whether the item with this key can move. An item it rejects shows no handle and cannot be picked up; one at either end of the collection also bounds the others, so nothing drops beyond it and a keyboard move into it is refused. Every item moves without it.',
    },
    {
      name: 'options.handle',
      type: "{placement?: 'start' | 'end'; revealBehavior?: 'always' | 'adaptive'}",
      description:
        "Where each item's handle sits and when it shows. `placement` is the item edge it sits at: 'end' (default), after the item's content, or 'start', before it. With `revealBehavior: 'always'`, the handle takes its own place in the item and its grip always shows. With `revealBehavior: 'adaptive'`, the handle shows while its item is hovered or holds the focus where the primary pointer is fine, and always where it is coarse; where it shows only on hover or focus, it takes no space and hangs outside the item's content, so the content keeps its place. The collection takes that room from its container's padding, and moves its items in by any room the padding lacks. Without it, the collection decides: List and TransferList use 'always', and ListInput uses 'adaptive'. The same options serve all three.",
    },
  ],
  returns: [
    {
      name: 'reorderable',
      type: 'Reorderable',
      description:
        "The collection's reorder behavior: pass it as `List`'s `reorderable` prop, with an `itemKey` on each `ListItem`. Make it once per collection (with useMemo); one made on every render still works. Its `start(key)` enters reorder mode for that item from your own UI (a Move item in its context menu, a toolbar button): the focus moves to its handle, as activating it does; a key that cannot move or is not mounted does nothing and warns in development. One object may serve several collections, each reordering on its own; `start` then uses the one mounted last. Its `attach(container, {items})` reorders plain elements you render, without a collection component: `items()` returns each item's `key`, `element` and `handle` in order; as of the latest `items()` read, the handle of each item with a key that `isReorderable` accepts unless it is disabled, marked `aria-disabled`, a field that takes typing (a text input, a text area, or editable content), or outside its item or the container, becomes a reorder mode toggle named for its item while the container is not inside a shadow root, and `start(key)` reaches only such wired handles; the document body is not supported as a container; apply each move by the end of the same task, or it is refused and announced; `detach()` removes everything it added, except the page's shared live regions, which other components announce through too, and a dialog live region that another component's message is in or waiting for. Dragging an attached handle is not built, and attached items move up and down only.",
    },
  ],
  usage: {
    description:
      "Makes a collection's rows reorderable. Call it with one options object and keep the result stable: `const reorderable = useMemo(() => createReorderable({onReorder}), [])`, then pass `<List reorderable={reorderable}>`. On a touch screen a finger held still on a row's handle for a moment picks it up (a flick on the handle still scrolls): the row stays in its place, dimmed, while a copy of it follows the finger and an accent line marks where it would land; the other rows stay still, the page scrolls near its edges, and on release the rows rearrange. A pen held still on a handle where the primary pointer is coarse picks the row up as a finger does. A mouse, or a pen where the primary pointer is fine, drags a handle at once the same way, and on release the rows glide to their places as under a finger; a cancelled drag puts everything back at once. Without a drag, the handle toggles reorder mode for its row (a click, Space or Enter): each arrow key moves the row a place at once, and Escape or another activation ends the mode, keeping the moves; screen readers hear each move with the row's place and neighbours, and a hint shows the moves and Done as buttons, for taps alone. The reorder code ships with this function: a collection without the prop loads none of it.",
    bestPractices: [
      {
        guidance: true,
        description:
          'Give each row a stable key from your data, a string or a number (`itemKey={item.id}`), and apply each move by rendering the items in their new order in the same task.',
      },
      {
        guidance: true,
        description:
          'Use `isReorderable` for rows that must stay put, such as a pinned first row.',
      },
      {
        guidance: true,
        description:
          "Offer reorder mode from your own UI too, such as a row's context menu, with `reorderable.start(item.id)`.",
      },
      {
        guidance: true,
        description:
          "Set `handle: {revealBehavior: 'adaptive'}` where reordering is occasional and rows should stay quiet until hovered; keep handles shown where people must find them at a glance, such as a list whose only purpose is ordering.",
      },
      {
        guidance: true,
        description:
          'For elements no collection renders, call `reorderable.attach(container, {items})` once the container exists, return `{key, element, handle}` for each item in order from `items()`, and call `detach()` when the container goes.',
      },
      {
        guidance: false,
        description:
          "Use React's `key` as the reorder key, or index-based keys: a move changes every index after it.",
      },
    ],
  },
  relatedComponents: ['List'],
  importPath: '@astryxdesign/core',
  category: 'interaction',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    "A collection's reorder behavior, for List's reorderable prop; ListItem itemKey on each row.",
  paramDescriptions: {
    options: 'one object: createReorderable({onReorder, isReorderable?, handle?}).',
    'options.onReorder':
      '({key, to}) once per committed move; to is the index after the move.',
    'options.isReorderable':
      '(key) => boolean; a rejected row has no handle, and at an end bounds the drop.',
    'options.handle':
      "{placement: 'start' | 'end', revealBehavior: 'always' | 'adaptive'}; the end by default; List and TransferList default to 'always', ListInput to 'adaptive'.",
  },
  returnDescriptions: {
    reorderable:
      "pass as List's reorderable prop; start(key) enters reorder mode from your own UI; attach(container, {items}) reorders plain elements by keyboard, up and down (no drag yet), returns {detach}.",
  },
  usage: {
    description:
      'useMemo(() => createReorderable({onReorder}), []) → List reorderable prop. UIKit edit-mode reorder: hold then drag (finger; pen on a coarse primary pointer), drag at once (mouse; pen on a fine one); without a drag, the handle toggles reorder mode (click, Space, Enter), arrows move, Escape ends.',
    bestPractices: [
      {
        guidance: true,
        description: 'Stable data keys as itemKey; apply the move at once.',
      },
      {
        guidance: false,
        description: "React's key or indexes as reorder keys.",
      },
    ],
  },
};
