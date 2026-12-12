// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TableCell',
  subComponentOf: 'Table',
  displayName: 'Table Cell',
  isHiddenFromOverview: true,
  description: '<td> wrapper that reads TableContext to apply density padding, font size, and divider borders when used inside Table.',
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
        'The cells this cell relates to, when a <td> acts as a row header.',
    },
    {
      name: 'headers',
      type: 'string',
      description:
        'Space-separated IDs of the header cells that describe this cell.',
    },
    {
      name: 'colSpan',
      type: 'number',
      description: 'Number of columns the cell spans.',
    },
    {
      name: 'rowSpan',
      type: 'number',
      description: 'Number of rows the cell spans.',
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
  name: 'TableCell',
  isHiddenFromOverview: true,
  displayName: 'Table Cell',
  description: '<td> 包装器，读取 TableContext 以在 Table 内部使用时应用密度内边距、字体大小和分隔线边框。',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: '单元格内容。',
    },
    {name: 'scope', type: "'col' | 'row' | 'colgroup' | 'rowgroup'", description: '当 <td> 作为行标题时，此单元格关联的单元格范围。'},
    {name: 'headers', type: 'string', description: '描述此单元格的标题单元格 ID，以空格分隔。'},
    {name: 'colSpan', type: 'number', description: '单元格跨越的列数。'},
    {name: 'rowSpan', type: 'number', description: '单元格跨越的行数。'},
    {name: 'contextMenuActions', type: 'TableContextActions', description: '右键操作，以上下文菜单形式显示在单元格内容周围。为空或 undefined 时不渲染菜单。'},
  ],
};

export const docsDense = {
  name: 'TableCell',
  isHiddenFromOverview: true,
  displayName: 'Table Cell',
  description: '<td> wrapper; reads TableContext for density padding, font size, divider borders.',
  propDescriptions: {
    children: 'Cell content.',
    scope: 'scope when a <td> acts as a row header',
    headers: 'space-separated ids of the header cells describing this cell',
    colSpan: 'columns spanned',
    rowSpan: 'rows spanned',
    contextMenuActions: 'right-click actions as a context menu around the cell content; empty = no menu',
  },
};
