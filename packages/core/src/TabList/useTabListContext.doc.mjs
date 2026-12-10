// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useTabListContext',
  displayName: 'useTabListContext',
  keywords: ['tablist', 'tab', 'context', 'selected', 'value'],
  params: [],
  returns: [
    {
      name: 'value',
      type: 'string',
      description: 'The selected tab value.',
    },
    {
      name: 'onChange',
      type: '(value: string) => void',
      description: 'Selects a tab by value.',
    },
    {
      name: 'size',
      type: 'TabListSize',
      description: 'The TabList size.',
    },
    {
      name: 'layout',
      type: 'TabListLayout',
      description: 'The TabList layout.',
    },
    {
      name: 'pattern',
      type: 'TabListPattern',
      description: 'The TabList pattern: navigation or tabs.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing TabList, for a custom tab that selects and sizes itself like Tab. Throws outside a TabList.',
  },
  relatedComponents: ['TabList', 'Tab'],
  importPath: '@astryxdesign/core/TabList',
  category: 'navigation',
};
