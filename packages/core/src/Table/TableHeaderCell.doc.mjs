// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TableHeaderCell',
  subComponentOf: 'Table',
  displayName: 'Table Header Cell',
  isHiddenFromOverview: true,
  description:
    '<th> wrapper that reads TableContext to apply density padding, semibold weight, secondary text color, and divider borders when used inside Table.',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Header cell content.',
    },
    {
      name: 'scope',
      type: "'col' | 'row' | 'colgroup' | 'rowgroup'",
      description: 'Which cells this header cell is a header for.',
    },
    {
      name: 'contextMenuActions',
      type: 'TableContextAction[] | (() => TableContextAction[])',
      description:
        'Right-click actions shown as a context menu around the cell content. Empty or unset renders no menu.',
    },
  ],
};

export const docsZh = {
  name: 'TableHeaderCell',
  isHiddenFromOverview: true,
  displayName: 'Table Header Cell',
  description:
    '<th> 包装器，读取 TableContext 以在 Table 内部使用时应用密度内边距、半粗字重、次要文本颜色和分隔线边框。',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: '表头单元格内容。',
    },
    {
      name: 'scope',
      type: "'col' | 'row' | 'colgroup' | 'rowgroup'",
      description: '此表头单元格作为表头所对应的单元格。',
    },
    {
      name: 'contextMenuActions',
      type: 'TableContextAction[] | (() => TableContextAction[])',
      description:
        '在单元格内容周围以右键菜单显示的操作。为空或未设置时不渲染菜单。',
    },
  ],
};

export const docsDense = {
  name: 'TableHeaderCell',
  isHiddenFromOverview: true,
  displayName: 'Table Header Cell',
  description:
    '<th> wrapper; reads TableContext for density padding, semibold weight, secondary color, dividers.',
  propDescriptions: {
    children: 'Header cell content.',
    scope: 'Header scope.',
    contextMenuActions: 'Right-click menu actions.',
  },
};
