// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useSideNavRenderMode',
  displayName: 'useSideNavRenderMode',
  keywords: ['sidenav', 'render mode', 'drawer', 'topbar', 'mobile', 'context'],
  params: [],
  returns: [
    {
      name: 'mode',
      type: '\'default\' | \'topbar\' | \'drawer\' | \'drawer-content\'',
      description: '\'default\' is the full inline side bar; \'topbar\' is the mobile top bar (heading and footer icons only); \'drawer\' and \'drawer-content\' are the mobile drawer.',
    },
  ],
  usage: {
    description:
      'Reads where AppShell is rendering the SideNav, for custom SideNav content that must render differently in each place. Returns \'default\' outside such a context.',
  },
  relatedComponents: ['SideNav', 'AppShell'],
  importPath: '@astryxdesign/core/SideNav',
  category: 'navigation',
};
