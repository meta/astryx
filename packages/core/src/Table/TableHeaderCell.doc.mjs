// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TableHeaderCell',
  subComponentOf: 'Table',
  displayName: 'Table Header Cell',
  isHiddenFromOverview: true,
  description: '<th> wrapper that reads TableContext to apply density padding, semibold weight, secondary text color, and divider borders when used inside Table.',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Header cell content.',
    },
    {
      name: 'scope',
      type: "'col' | 'row' | 'colgroup' | 'rowgroup'",
      description: 'The cells this header cell relates to.',
    },
    {
      name: 'contextMenuActions',
      type: 'TableContextActions',
      description:
        'Right-click actions, shown as a context menu around the cell content. Empty or undefined renders no menu.',
    },
  ],
};

export const docsZh = {
  name: 'TableHeaderCell',
  isHiddenFromOverview: true,
  displayName: 'Table Header Cell',
  description: '<th> 包装器，读取 TableContext 以在 Table 内部使用时应用密度内边距、半粗字重、次要文本颜色和分隔线边框。',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: '表头单元格内容。',
    },
    {name: 'scope', type: "'col' | 'row' | 'colgroup' | 'rowgroup'", description: '此标题单元格关联的单元格范围。'},
    {name: 'contextMenuActions', type: 'TableContextActions', description: '右键操作，以上下文菜单形式显示在单元格内容周围。为空或 undefined 时不渲染菜单。'},
  ],
};

export const docsDense = {
  name: 'TableHeaderCell',
  isHiddenFromOverview: true,
  displayName: 'Table Header Cell',
  description: '<th> wrapper; reads TableContext for density padding, semibold weight, secondary color, dividers.',
  propDescriptions: {
    children: 'Header cell content.',
    scope: 'cells this header relates to',
    contextMenuActions: 'right-click actions as a context menu around the cell content; empty = no menu',
  },
};
