// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useNavHeadingCloseContext',
  displayName: 'useNavHeadingCloseContext',
  keywords: ['nav', 'heading', 'popover', 'context', 'close'],
  params: [],
  returns: [
    {
      name: 'closeMenu',
      type: '() => void',
      description: 'Closes the popover.',
    },
  ],
  usage: {
    description:
      'Reads the close callback of the nav heading popover, for custom popover content that must close it. Returns null outside the popover.',
  },
  relatedComponents: ['NavHeadingMenu'],
  importPath: '@astryxdesign/core/NavMenu',
  category: 'navigation',
};
