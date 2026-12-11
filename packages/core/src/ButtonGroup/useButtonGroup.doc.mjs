// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useButtonGroup',
  displayName: 'useButtonGroup',
  keywords: ['button', 'group', 'context', 'orientation', 'disabled'],
  params: [],
  returns: [
    {
      name: 'orientation',
      type: 'ButtonGroupOrientation',
      description: 'The group orientation.',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: 'Whether the group disables its children.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing ButtonGroup, for a custom control that must follow the group like a Button does. Returns null outside a ButtonGroup.',
  },
  relatedComponents: ['ButtonGroup', 'Button'],
  importPath: '@astryxdesign/core/ButtonGroup',
  category: 'layout',
};
