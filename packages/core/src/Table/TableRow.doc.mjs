// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TableRow',
  subComponentOf: 'Table',
  displayName: 'Table Row',
  isHiddenFromOverview: true,
  description: '<tr> wrapper that reads TableContext to apply striped, hover, and divider styles when used inside Table. Rows activated through useTableActivation carry data-active="true" plus the active presentation.',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Row cell elements.',
      required: true,
    },
    {
      name: 'isHeaderRow',
      type: 'boolean',
      description:
        'Marks the row as the header row. A header row skips the striped and hover styles of body rows.',
      default: 'false',
    },
  ],
};

export const docsZh = {
  name: 'TableRow',
  isHiddenFromOverview: true,
  displayName: 'Table Row',
  description: '<tr> 包装器，读取 TableContext 以在 Table 内部使用时应用条纹、悬停和分隔线样式。',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: '行单元格元素。',
      required: true,
    },
    {name: 'isHeaderRow', type: 'boolean', description: '将该行标记为标题行。标题行不使用正文行的条纹和悬停样式。', default: 'false'},
  ],
};

export const docsDense = {
  name: 'TableRow',
  isHiddenFromOverview: true,
  displayName: 'Table Row',
  description: '<tr> wrapper; reads TableContext for striped/hover/divider styles.',
  propDescriptions: {
    children: 'Row cell elements.',
    isHeaderRow: 'marks the header row; skips body-row stripes and hover',
  },
};
