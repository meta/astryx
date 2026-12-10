// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'MetadataList',
  displayName: 'Metadata List',
  group: 'MetadataList',
  category: 'Table & List',
  keywords: ["metadata","description","definition","keyvalue","properties","details","attributes","summary","descriptionlist","descriptions"],
  theming: {
    targets: [
      {
        className: 'astryx-metadata-list',
        visualProps: ['columns', 'orientation'],
      },
      {className: 'astryx-metadata-list-item'},
    ],
  },
  description: 'Container for metadata items with column layout, orientation, and collapse support.',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Metadata items (MetadataListItem components).',
      slotElements: [
        {
          __element: 'MetadataListItem',
          props: {
            label: 'Key',
          },
          children: 'Value',
        },
      ],
      required: true,
    },
    {
      name: 'columns',
      type: "'multi' | 'single' | number",
      description: 'Column layout mode.',
      default: "'single'",
    },
    {
      name: 'label',
      type: "{ position?: 'start' | 'top', width?: number | string }",
      description: "Label display configuration. position controls label placement, width sets a custom label column width. Defaults to { position: 'top' } for multi-column layouts. Position is ignored in horizontal mode, which always uses { position: 'top' }.",
      default: "{ position: 'start' } (vertical single-column) / { position: 'top' } (multi-column or horizontal)",
    },
    {
      name: 'maxNumOfItems',
      type: 'number',
      description: 'Maximum items to show before collapsing with a show more/less toggle. Ignored when orientation is "horizontal": every item shows and there is no toggle.',
    },
    {
      name: 'orientation',
      type: "'vertical' | 'horizontal'",
      description: 'Layout orientation. Horizontal mode flows items in a row with flex-wrap.',
      default: "'vertical'",
    },
    {
      name: 'title',
      type: 'ReactNode',
      description: 'Optional title or heading above the list.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: 'StyleX styles for layout customization. Must be a stylex.create() value.',
    },
    {
      name: 'className',
      type: 'string',
      description: 'CSS class name for the root element. Prefer xstyle for styling; className is provided for integration with non-StyleX systems.',
    },
    {
      name: 'style',
      type: 'CSSProperties',
      description: 'Inline styles for the root element. Prefer xstyle for styling; inline styles bypass StyleX optimization.',
    },
  ],
  components: [
    {name: 'MetadataListItem'},
  ],
  usage: {
    description:
      'MetadataList displays key-value pairs for object attributes like quality, condition, and status, in a structured layout. Use it for detail panels, settings summaries, and record information.',
    bestPractices: [
      { guidance: true, description: 'Choose label position based on content: "start" for short values, "top" for long or complex values.' },
      { guidance: true, description: 'Collapse long vertical lists with `maxNumOfItems` to keep the page scannable. It is ignored when orientation is "horizontal": every item shows.' },
      { guidance: true, description: 'Give each MetadataListItem a short label that names its value. Assistive technology reads each label with its value as a term and its definition.' },
      { guidance: true, description: 'The title does not name the list or add a heading. Pass a heading element as the title when the list needs a place in the page outline.' },
      { guidance: false, description: 'Use for extensive form input; use a form layout instead.' },
      { guidance: false, description: "Use for data that doesn't have a clear key-value structure." },
    ],
    anatomy: [
      {name: 'Title', required: false, description: 'Optional title for the metadata list.'},
      {name: 'Label', required: true, description: 'The key label for each metadata entry.'},
      {name: 'Metadata', required: true, description: 'The value displayed in various formats.'},
      {name: 'Disclosure', required: false, description: 'Collapse/expand control for the list.'},
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  usage: {
    description:
      'MetadataList 以结构化布局展示对象属性（如质量、状况和状态）的键值对。可用于详情面板、设置摘要和记录信息。',
    bestPractices: [
      { guidance: true, description: '根据内容选择标签位置：短值用 "start"，长值或复杂值用 "top"。' },
      { guidance: true, description: '用 `maxNumOfItems` 折叠较长的纵向列表，让页面便于浏览。orientation 为 "horizontal" 时它不生效，所有条目都会显示。' },
      { guidance: true, description: '为每个 MetadataListItem 提供一个简短的标签来命名其值。辅助技术会把每个标签和它的值作为术语及其定义一起朗读。' },
      { guidance: true, description: 'title 不会为列表命名，也不会添加标题。当列表需要在页面大纲中占有位置时，请把标题元素作为 title 传入。' },
      { guidance: false, description: '用于大量表单输入；请改用表单布局。' },
      { guidance: false, description: '用于没有清晰键值结构的数据。' },
    ],
    anatomy: [
      {name: 'Title', required: false, description: '元数据列表的可选标题。'},
      {name: 'Label', required: true, description: '每个元数据条目的键标签。'},
      {name: 'Metadata', required: true, description: '以多种格式显示的值。'},
      {name: 'Disclosure', required: false, description: '列表的折叠/展开控件。'},
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description: 'label/value metadata display; column layout, collapse, orientation variants',
  usage: {
    description:
      'MetadataList displays key-value pairs for object attributes like quality, condition, and status, in a structured layout. Use it for detail panels, settings summaries, and record information.',
    bestPractices: [
      { guidance: true, description: 'Choose label position based on content: "start" for short values, "top" for long or complex values.' },
      { guidance: true, description: 'Collapse long vertical lists with `maxNumOfItems` to keep the page scannable. It is ignored when orientation is "horizontal": every item shows.' },
      { guidance: true, description: 'Give each MetadataListItem a short label that names its value. Assistive technology reads each label with its value as a term and its definition.' },
      { guidance: true, description: 'The title does not name the list or add a heading. Pass a heading element as the title when the list needs a place in the page outline.' },
      { guidance: false, description: 'Use for extensive form input; use a form layout instead.' },
      { guidance: false, description: "Use for data that doesn't have a clear key-value structure." },
    ],
    anatomy: [
      {name: 'Title', required: false, description: 'Optional title for the metadata list.'},
      {name: 'Label', required: true, description: 'The key label for each metadata entry.'},
      {name: 'Metadata', required: true, description: 'The value displayed in various formats.'},
      {name: 'Disclosure', required: false, description: 'Collapse/expand control for the list.'},
    ],
  },
};
