// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TableRow',
  subComponentOf: 'Table',
  displayName: 'Table Row',
  isHiddenFromOverview: true,
  description: '<tr> wrapper that reads TableContext to apply striped, hover, and divider styles when used inside Table.',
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
    {
      name: 'xstyle',
      type: 'StyleXStyles[]',
      description:
        "A list of StyleX styles for layout customization, applied after the Table's row styles. Each must be a stylex.create() value: not an inline style object like style={{}}.",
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
    {
      name: 'xstyle',
      type: 'StyleXStyles[]',
      description:
        '用于布局自定义的 StyleX 样式列表，在 Table 的行样式之后应用。每一项都必须是 stylex.create() 的值，而不是 style={{}} 这样的内联样式对象。',
    },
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
    xstyle: 'list of StyleX styles for layout; applied after the row styles',
  },
};
