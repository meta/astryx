// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useHotkeys',
  displayName: 'useHotkeys',
  keywords: [
    'hotkey',
    'shortcut',
    'keyboard',
    'keydown',
    'command',
    'palette',
    'mod',
    'cmd',
    'ctrl',
    'kbd',
  ],
  params: [
    {
      name: 'hotkeys',
      type: 'Hotkey[]',
      description:
        'Shortcut registrations. Each entry: `{ keys, onPress, allowInInputs?, isDisabled? }`. `keys` is a "+"-separated combo like "mod+k", "?", "escape"; "mod" is ⌘ on macOS and Ctrl elsewhere. Register a punctuation key that shift changes as the character it produces: "?", not "shift+/", because the final key is compared against `event.key`. On Apple platforms (macOS, and iPadOS or iOS with a hardware keyboard), where Option changes the typed character (Option+A types "å"), an "alt" combo with a letter, digit, punctuation or space key also matches that key at its US position, on every layout, when Option typed a dead key or a non-ASCII character; when Option types a plain ASCII character, the combo matches that character (a German Mac types "@" for Option+L, so it fires "alt+@"). On Apple platforms, name shifted punctuation as "alt+shift+/", not "alt+?". `onPress` receives the KeyboardEvent after preventDefault(). `allowInInputs` (default false) lets the hotkey fire while typing in inputs/textareas/selects/contenteditable. `isDisabled` temporarily disables the entry.',
      required: true,
    },
  ],
  returns: [],
  usage: {
    description:
      'Registers global keyboard shortcuts with a single window keydown listener per hook instance. Handlers live in a ref, so re-renders never re-subscribe. Skips events from typing targets (input, textarea, select, contenteditable) unless allowInInputs, skips defaultPrevented events, and calls preventDefault() on match. While a modal layer is open, only hooks inside the topmost one fire; anchored menus and popovers and tooltips leave page shortcuts working, and a menu or popover shown as a bottom sheet is a modal layer. SSR-safe.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for app-level shortcuts like command palettes (mod+k), help overlays ("?"), and navigation keys.',
      },
      {
        guidance: true,
        description:
          'Pair with the Kbd component to display the same combo you register; both resolve "mod" per platform identically.',
      },
      {
        guidance: true,
        description:
          'Page shortcuts already stand down while a modal layer (Dialog, scrim Drawer or BottomSheet, Lightbox, MobileNav, a bottom-sheet menu or popover) is open; shortcuts registered inside it still fire. Use isDisabled for a user-facing off switch instead of unmounting the hook.',
      },
      {
        guidance: false,
        description:
          'Use for focus-scoped keyboard navigation inside a widget; use useListFocus or useGridFocus instead.',
      },
    ],
  },
  relatedComponents: ['Kbd'],
  relatedHooks: ['useListFocus', 'useGridFocus'],
  importPath: '@astryxdesign/core/hooks',
  category: 'interaction',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'Global keyboard shortcuts w/ one window keydown listener per hook instance. Handlers kept in ref; re-renders never re-subscribe. Skips typing targets (input/textarea/select/contenteditable) unless allowInInputs, skips defaultPrevented and IME key events (even with allowInInputs), preventDefault() on match. Under an open modal layer (:modal dialog) only hooks inside the topmost one fire; anchored menus/popovers and tooltips do not hold page shortcuts, bottom-sheet menus/popovers do. "mod" = ⌘ on macOS, Ctrl elsewhere. SSR-safe.',
  paramDescriptions: {
    hotkeys:
      'array of { keys, onPress, allowInInputs?, isDisabled? }. keys = "+"-separated combo ("mod+k", "?", "escape"). Shifted punctuation = produced char ("?", not "shift+/"); final key compared vs event.key; on Apple platforms (macOS; iPadOS/iOS with a hardware keyboard) an alt combo (letter/digit/punctuation/space) also matches the US key position (event.code) when Option typed a dead key or non-ASCII char, else the typed char; there shifted punctuation as alt+shift+/.',
  },
  usage: {
    description:
      'Global keyboard shortcuts w/ one window keydown listener per hook instance. Handlers kept in ref; re-renders never re-subscribe. Skips typing targets unless allowInInputs, skips defaultPrevented and IME key events (even with allowInInputs), preventDefault() on match. SSR-safe.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for app-level shortcuts: command palettes (mod+k), help overlays ("?"), navigation keys.',
      },
      {
        guidance: true,
        description:
          'Pair w/ Kbd component to display same combo registered; both resolve "mod" per platform identically.',
      },
      {
        guidance: true,
        description:
          'Page shortcuts stand down under an open modal layer automatically; shortcuts inside it still fire. Use isDisabled for an off switch instead of unmounting hook.',
      },
      {
        guidance: false,
        description:
          'Use for focus-scoped keyboard nav inside widget; use useListFocus / useGridFocus instead.',
      },
    ],
  },
};
