// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useContextMenu',
  displayName: 'useContextMenu',
  group: 'Utilities',
  keywords: [
    'context menu',
    'right click',
    'long press',
    'shift f10',
    'row actions',
    'headless',
    'hook',
  ],
  params: [
    {
      name: 'options',
      type: 'UseContextMenuOptions',
      description: "ContextMenu's menu options.",
      required: true,
    },
    {
      name: 'options.items',
      type: 'ContextMenuOption[]',
      description:
        "The menu's rows, as ContextMenu's `items`. Give `items` or `menuContent`.",
    },
    {
      name: 'options.menuContent',
      type: 'ReactNode',
      description:
        "Custom menu content as JSX, as ContextMenu's `menuContent`: ContextMenuItem and its siblings work inside it. It renders in your component's tree, so it reads your app's contexts.",
    },
    {
      name: 'options.label',
      type: 'string',
      description: 'Names the menu for assistive technology.',
    },
    {
      name: 'options.isDisabled',
      type: 'boolean',
      description:
        'Keeps the menu from opening: the browser then keeps its own menu.',
    },
    {
      name: 'options.onOpenChange',
      type: '(isOpen: boolean) => void',
      description:
        'Called with true when the menu opens and false when it closes.',
    },
    {
      name: 'options.presentation',
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description:
        'Where the menu appears, as ContextMenu\u2019s `presentation`.',
    },
    {
      name: 'options.menuWidth',
      type: 'number | string',
      description: "The menu's width, as ContextMenu's `menuWidth`.",
    },
    {
      name: 'options.size',
      type: "'sm' | 'md' | 'lg'",
      description: "The rows' size, as ContextMenu's `size`.",
    },
    {
      name: 'options.className',
      type: 'string',
      description: "A class for the menu's surface, as ContextMenu's.",
    },
    {
      name: 'options.style',
      type: 'CSSProperties',
      description: "Inline styles for the menu's surface, as ContextMenu's.",
    },
    {
      name: 'options.xstyle',
      type: 'StyleXStyles',
      description: "StyleX styles for the menu's surface, as ContextMenu's.",
    },
    {
      name: 'options.onContextMenu',
      type: '(event: MouseEvent) => void',
      description:
        "Your element's own context-menu handler. It runs after the menu's, and its preventDefault does not stop the menu.",
    },
    {
      name: 'options.onTouchStart',
      type: '(event: TouchEvent) => void',
      description:
        "Your element's own handler. It runs after the menu's long-press detection.",
    },
    {
      name: 'options.onTouchMove',
      type: '(event: TouchEvent) => void',
      description:
        "Your element's own handler. It runs after the menu's long-press detection.",
    },
    {
      name: 'options.onTouchEnd',
      type: '(event: TouchEvent) => void',
      description:
        "Your element's own handler. It runs after the menu's long-press detection.",
    },
    {
      name: 'options.onTouchCancel',
      type: '(event: TouchEvent) => void',
      description:
        "Your element's own handler. It runs after the menu's long-press detection.",
    },
  ],
  returns: [
    {
      name: 'triggerProps',
      type: '{ref, onContextMenu, onTouchStart, onTouchMove, onTouchEnd, onTouchCancel}',
      description:
        'Spread them on the element that owns the menu, such as a list row. The menu adds no wrapper around it. To keep your own ref too, merge the two with useMergedRefs.',
    },
    {
      name: 'anchor',
      type: 'ReactElement',
      description:
        "The menu's 1px anchor, which marks the point it opens at. Render it inside the element, at any depth. It sits absolutely in its nearest positioned box.",
    },
    {
      name: 'menu',
      type: 'ReactNode',
      description:
        'The menu itself. Render it in the same component, inside or outside the element. Before the first open, the default popover renders an inert `<template>` marker where `menu` goes. In a list, render `menu` inside the row: beside the row, the marker becomes the list\u2019s last child, and the last row draws its divider again.',
    },
    {
      name: 'isOpen',
      type: 'boolean',
      description: 'Whether the menu is open.',
    },
    {
      name: 'open',
      type: '(at?: {x: number, y: number}) => void',
      description:
        "Opens the menu at `at`, in client coordinates, or at the element's bottom-left corner without it.",
    },
    {
      name: 'close',
      type: '() => void',
      description: 'Closes the menu.',
    },
    {
      name: 'isSheetUnavailable',
      type: 'boolean',
      description:
        "Whether the menu's touch sheet failed to load. The next right click or long press is then the browser's own, so drop `-webkit-touch-callout: none` from the element while it is true, as ContextMenu does.",
    },
  ],
  usage: {
    description:
      "ContextMenu's engine, on an element you render: ContextMenu itself is built on it. Use it to give an element you already render, such as a list row, a context menu without wrapping it. When a wrapper element is fine, use the ContextMenu component.",
    bestPractices: [
      {
        guidance: true,
        description:
          "Style the element with `user-select: none`, and with `-webkit-touch-callout: none` unless `isSheetUnavailable` is true, as ContextMenu's trigger is, so a long press shows no text selection or iOS callout beside the menu.",
      },
      {
        guidance: true,
        description:
          'Keep every action reachable another way too, such as a MoreMenu on the row.',
      },
      {
        guidance: false,
        description: 'Put two menus on one element.',
      },
    ],
    accessibility: [
      {
        name: 'Keyboard and assistive technology',
        category: 'Keyboard',
        description:
          'As ContextMenu: Shift+F10 or the context-menu key opens the menu on a focused element, focus starts on the first enabled row, the arrow keys, Home, End and typing move between rows, and Escape closes it. When the menu closes, focus goes to the element, or to the element that had focus inside it, in that element\u2019s own document and open shadow roots. An element that takes no focus gives focus back to the element that had it before the menu opened.',
      },
      {
        name: 'Reduce Motion',
        category: 'Content',
        criterion: '2.3.3 Animation from Interactions',
        description: 'The menu appears as ContextMenu\u2019s does.',
      },
    ],
  },
  relatedComponents: ['ContextMenu', 'MoreMenu'],
  relatedHooks: ['useLongPress'],
  importPath: '@astryxdesign/core/hooks',
  category: 'interaction',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    "ContextMenu's engine on an element you render, without a wrapper.",
  paramDescriptions: {
    options: "ContextMenu's menu options.",
    'options.items': "ContextMenu's rows. Give items or menuContent.",
    'options.menuContent':
      "Custom content as JSX, in your tree; it reads your app's contexts.",
    'options.label': 'Names the menu.',
    'options.isDisabled': 'Keeps it from opening.',
    'options.onOpenChange': '(isOpen) => void.',
    'options.presentation': "As ContextMenu's presentation.",
    'options.menuWidth': "As ContextMenu's menuWidth.",
    'options.size': "As ContextMenu's size.",
    'options.className': "The menu surface's class.",
    'options.style': "The menu surface's inline styles.",
    'options.xstyle': "The menu surface's StyleX styles.",
    'options.onContextMenu': "Your handler; runs after the menu's.",
    'options.onTouchStart': "Your handler; runs after the menu's.",
    'options.onTouchMove': "Your handler; runs after the menu's.",
    'options.onTouchEnd': "Your handler; runs after the menu's.",
    'options.onTouchCancel': "Your handler; runs after the menu's.",
  },
  returnDescriptions: {
    triggerProps: 'Spread on the element that owns the menu.',
    anchor: 'Render inside the element.',
    menu: 'Render in the same component; in a list, inside the row.',
    isOpen: 'Whether the menu is open.',
    open: '(at?) => void.',
    close: '() => void.',
    isSheetUnavailable:
      'The sheet failed to load; the next long press is the browser\u2019s.',
  },
  usage: {
    description:
      "ContextMenu's engine: spread triggerProps on your element, render anchor inside it and menu in the same component.",
    bestPractices: [
      {
        guidance: true,
        description:
          'Give the element user-select: none, and -webkit-touch-callout: none unless isSheetUnavailable.',
      },
      {guidance: true, description: 'Keep each action reachable another way.'},
      {guidance: false, description: 'Put two menus on one element.'},
    ],
  },
};
