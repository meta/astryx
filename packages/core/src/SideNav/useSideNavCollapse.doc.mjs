// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useSideNavCollapse',
  displayName: 'useSideNavCollapse',
  keywords: ['sidenav', 'collapse', 'collapsed', 'toggle', 'context'],
  params: [],
  returns: [
    {
      name: 'isCollapsed',
      type: 'boolean',
      description: 'Whether the side nav is collapsed.',
    },
    {
      name: 'toggle',
      type: '() => void',
      description: 'Toggles the collapse state.',
    },
    {
      name: 'isCollapsible',
      type: 'boolean',
      description: 'Whether collapse is enabled.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing SideNav collapse state, for a custom collapse control or an item that changes when the nav collapses. Outside a collapsible SideNav, isCollapsible is false.',
  },
  relatedComponents: ['SideNav', 'SideNavCollapseButton'],
  importPath: '@astryxdesign/core/SideNav',
  category: 'navigation',
};
