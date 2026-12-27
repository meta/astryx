// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useNavHeadingMenuContext',
  displayName: 'useNavHeadingMenuContext',
  keywords: ['nav', 'heading', 'menu', 'context', 'close'],
  params: [],
  returns: [
    {
      name: 'size',
      type: 'NavHeadingMenuSize',
      description: 'The menu size.',
    },
    {
      name: 'closeMenu',
      type: '() => void',
      description: 'Closes the menu.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing NavHeadingMenu, for a custom item that pads itself like the built-in items and closes the menu when chosen. Returns null outside a NavHeadingMenu.',
  },
  relatedComponents: ['NavHeadingMenu'],
  importPath: '@astryxdesign/core/NavMenu',
  category: 'navigation',
};
