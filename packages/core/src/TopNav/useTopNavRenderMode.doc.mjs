// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useTopNavRenderMode',
  displayName: 'useTopNavRenderMode',
  keywords: ['topnav', 'render mode', 'drawer', 'mobile', 'context'],
  params: [],
  returns: [
    {
      name: 'mode',
      type: '\'default\' | \'mobile-bar\' | \'drawer\'',
      description: '\'default\' is the full top bar; \'mobile-bar\' is the compact mobile bar; \'drawer\' lists the items in the mobile drawer.',
    },
  ],
  usage: {
    description:
      'Reads where AppShell is rendering the TopNav, for custom TopNav content that must render differently in each place. Returns \'default\' outside such a context.',
  },
  relatedComponents: ['TopNav', 'AppShell'],
  importPath: '@astryxdesign/core/TopNav',
  category: 'navigation',
};
