// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TypeaheadItem',
  subComponentOf: 'Typeahead',
  displayName: 'Typeahead Item',
  description:
    'Default dropdown item renderer for typeahead results. Shows label with optional icon, description, and avatar. Exported for use in custom renderItem implementations. If item.element is set, it renders that element instead and ignores icon, description, isDisabled and the styling props.',
  props: [
    {
      name: 'item',
      type: 'SearchableItem',
      description: 'The search result item to render.',
      required: true,
    },
    {
      name: 'icon',
      type: 'ReactNode',
      description: 'Icon or avatar to display before the label.',
      slotElements: [
        {
          __element: 'Icon',
          props: {
            icon: 'check',
            size: 'sm',
          },
        },
      ],
    },
    {
      name: 'description',
      type: 'string',
      description: 'Description text displayed below the label.',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Whether this item is disabled. It is dimmed. When a Typeahead result renders as this item (renderItem returns it, or the default rendering), its option is also announced as disabled and is never picked; arrow keys still reach it. Elsewhere, including inside other markup that renderItem returns, it is only dimmed. An item with `item.element` renders that element as is, with no disabled state.',
      default: 'false',
    },
    {
      name: 'group',
      type: 'string',
      description:
        'This prop has no effect. Set `item.auxiliaryData.group` on search-source items to group results in Typeahead or BaseTypeahead.',
    },
  ],
};

export const docsZh = {
  name: 'TypeaheadItem',
  displayName: 'Typeahead Item',
  description:
    '预输入结果的默认下拉项渲染器。显示标签以及可选的图标、描述和头像。导出供自定义 renderItem 实现使用。如果设置了 item.element，则改为渲染该元素，并忽略 icon、description、isDisabled 和样式属性。',
  props: [
    {
      name: 'item',
      type: 'SearchableItem',
      description: '要渲染的搜索结果项。',
      required: true,
    },
    {
      name: 'icon',
      type: 'ReactNode',
      description: '在标签前显示的图标或头像。',
    },
    {
      name: 'description',
      type: 'string',
      description: '显示在标签下方的描述文本。',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        '此项是否被禁用。禁用项会变暗。当 Typeahead 结果渲染为此项时（renderItem 直接返回它，或使用默认渲染），其选项还会被播报为已禁用，且永远不会被选中；方向键仍可到达它。在其他位置，包括 renderItem 返回的其他标记内部，它只会变暗。带有 `item.element` 的项按原样渲染该元素，没有禁用状态。',
      default: 'false',
    },
    {
      name: 'group',
      type: 'string',
      description:
        '此属性不影响渲染。要在 Typeahead 或 BaseTypeahead 中分组，请在搜索源返回的结果项上设置 `item.auxiliaryData.group`。',
    },
  ],
};

export const docsDense = {
  name: 'TypeaheadItem',
  displayName: 'Typeahead Item',
  description:
    'Default dropdown item renderer. Label w/ optional icon, description, avatar. Exported for custom renderItem. item.element set → renders it alone; icon/description/isDisabled/styling ignored.',
  propDescriptions: {
    item: 'Search result item to render.',
    icon: 'Icon/avatar before label.',
    description: 'Text below label.',
    isDisabled:
      'Disabled: dimmed; as a Typeahead result renderItem returns directly (or the default), also announced disabled and never picked. Elsewhere, including wrapped in other markup: dimmed only. With item.element: no disabled state.',
    group:
      'No effect. Group results via `item.auxiliaryData.group` in the search source.',
  },
};
