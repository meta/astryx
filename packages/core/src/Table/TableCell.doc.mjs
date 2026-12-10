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
  ],
};

export const docsDense = {
  name: 'TableCell',
  isHiddenFromOverview: true,
  displayName: 'Table Cell',
  description: '<td> wrapper; reads TableContext for density padding, font size, divider borders.',
  propDescriptions: {
    children: 'Cell content.',
  },
};
