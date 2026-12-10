// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useDropdownMenuContext',
  displayName: 'useDropdownMenuContext',
  keywords: ['dropdown', 'menu', 'context', 'close', 'menu item'],
  params: [],
  returns: [
    {
      name: 'closeMenu',
      type: '() => void',
      description: 'Closes the menu; a keyboard dismissal returns focus to the trigger.',
    },
    {
      name: 'menuSize',
      type: 'DropdownMenuSize',
      description: 'The menu size.',
    },
    {
      name: 'drillIn',
      type: 'DropdownMenuDrillIn | undefined',
      description: 'The drill-in view stack; undefined in a menu that cannot drill in.',
    },
    {
      name: 'menuLabel',
      type: 'string | undefined',
      description: 'The name of this menu level, when known as text.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing DropdownMenu, for a custom menu item that closes the menu or sizes itself like the built-in items. Returns null outside a DropdownMenu.',
  },
  relatedComponents: ['DropdownMenu', 'DropdownMenuItem'],
  importPath: '@astryxdesign/core/DropdownMenu',
  category: 'interaction',
};
