// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useAvatarGroup',
  displayName: 'useAvatarGroup',
  keywords: ['avatar', 'group', 'context', 'size', 'overlap'],
  params: [],
  returns: [
    {
      name: 'size',
      type: 'AvatarSize',
      description: 'The size the group gives its avatars.',
    },
    {
      name: 'shape',
      type: 'AvatarShape',
      description: 'The shape the group gives its avatars.',
    },
    {
      name: 'overlap',
      type: 'number',
      description: 'How far each item overlaps the one before it, in pixels.',
    },
    {
      name: 'numericSize',
      type: 'number',
      description: 'The avatar size in pixels.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing AvatarGroup, for a custom item that must size and overlap like the avatars in it. Returns null outside an AvatarGroup.',
  },
  relatedComponents: ['AvatarGroup', 'Avatar'],
  importPath: '@astryxdesign/core/AvatarGroup',
  category: 'layout',
};
