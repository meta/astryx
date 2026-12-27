// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useInputGroup',
  displayName: 'useInputGroup',
  keywords: ['input', 'group', 'context', 'label', 'aria-labelledby', 'aria-describedby'],
  params: [],
  returns: [
    {
      name: 'isInGroup',
      type: 'true',
      description: 'Always true inside a group.',
    },
    {
      name: 'labelID',
      type: 'string',
      description: 'Id of the group label, for aria-labelledby.',
    },
    {
      name: 'describedByIDs',
      type: 'string | undefined',
      description: 'Ids of the help and status text the group owns, for aria-describedby.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing InputGroup, for a custom input that joins the group label and help text like the built-in inputs do. Returns null outside an InputGroup.',
  },
  relatedComponents: ['InputGroup'],
  importPath: '@astryxdesign/core/InputGroup',
  category: 'form',
};
