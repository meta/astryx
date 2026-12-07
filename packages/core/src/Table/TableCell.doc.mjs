// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TableCell',
  subComponentOf: 'Table',
  displayName: 'Table Cell',
  isHiddenFromOverview: true,
  description:
    '<td> wrapper that reads TableContext to apply density padding, font size, and divider borders when used inside Table.',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Cell content.',
    },
    {
      name: 'scope',
      type: "'col' | 'row' | 'colgroup' | 'rowgroup'",
      description:
        'Which cells this cell is a header for, when a <td> acts as a row header.',
    },
    {
      name: 'headers',
      type: 'string',
      description:
        'Space-separated ids of the header cells that describe this cell.',
    },
    {
      name: 'colSpan',
      type: 'number',
      description: 'Number of columns this cell spans.',
    },
    {
      name: 'rowSpan',
      type: 'number',
      description: 'Number of rows this cell spans.',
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
  name: 'TableCell',
  isHiddenFromOverview: true,
  displayName: 'Table Cell',
  description:
    '<td> 包装器，读取 TableContext 以在 Table 内部使用时应用密度内边距、字体大小和分隔线边框。',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: '单元格内容。',
    },
    {
      name: 'scope',
      type: "'col' | 'row' | 'colgroup' | 'rowgroup'",
      description: '当 <td> 用作行表头时，此单元格作为表头所对应的单元格。',
    },
    {
      name: 'headers',
      type: 'string',
      description: '描述此单元格的表头单元格 id，以空格分隔。',
    },
    {
      name: 'colSpan',
      type: 'number',
      description: '此单元格跨越的列数。',
    },
    {
      name: 'rowSpan',
      type: 'number',
      description: '此单元格跨越的行数。',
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
  name: 'TableCell',
  isHiddenFromOverview: true,
  displayName: 'Table Cell',
  description:
    '<td> wrapper; reads TableContext for density padding, font size, divider borders.',
  propDescriptions: {
    children: 'Cell content.',
    scope: 'Header scope when a <td> is a row header.',
    headers: 'Ids of the describing header cells.',
    colSpan: 'Columns spanned.',
    rowSpan: 'Rows spanned.',
    contextMenuActions: 'Right-click menu actions.',
  },
};
