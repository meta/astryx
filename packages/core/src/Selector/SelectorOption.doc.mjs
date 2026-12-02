// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'SelectorOption',
  subComponentOf: 'Selector',
  displayName: 'Selector Option',
  isHiddenFromOverview: true,
  description:
    'Helper component for custom item rendering inside a Selector renderOption or renderValue function.',
  props: [
    {
      name: 'label',
      type: 'ReactNode',
      description: 'Primary label text for the item.',
      required: true,
    },
    {
      name: 'icon',
      type: 'ReactNode | IconType',
      description:
        "Icon displayed before the label; pass a built-in meaning such as 'search' (see `astryx docs icons`), an icon component, or an icon element.",
    },
    {
      name: 'description',
      type: 'ReactNode',
      description:
        'Secondary description text: below the label in the stacked layout, on the same line in the inline layout.',
    },
    {
      name: 'layout',
      type: "'stacked' | 'inline'",
      description:
        "How the label and description sit together. 'stacked' puts the description on its own line; 'inline' keeps both on one line so the row fits a fixed-height host. Inside a Selector trigger the trigger's padding sizes itself to whichever layout you pick, so both land on the 4px rhythm; as a trigger value inside an InputGroup the row height is pinned and 'inline' is forced.",
      default: "'stacked'",
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description:
        'Additional content rendered after the label and description.',
    },
    {
      name: 'ref',
      type: 'React.Ref<HTMLElement>',
      description:
        "Ref to the row element. Other DOM, data, ARIA, style, class and event props reach the row too, except the ones the Selector option row and listbox own: `role`, `tabIndex`, `aria-selected`, `aria-disabled`, `aria-current` and `onClick`. Item's own `data-density` and `data-align` stay Item's. A caller `id` lands on this content row, not on the option the listbox announces, so do not point `aria-activedescendant` or `aria-controls` at it. Selection is Selector's, and a click handler would add a second press target inside the option. Use Selector's `onChange`, or put a control in `endContent`.",
    },
  ],
};

export const docsZh = {
  name: 'SelectorOption',
  isHiddenFromOverview: true,
  displayName: 'Selector Option',
  description:
    '用于在 Selector 的 renderOption 或 renderValue 渲染函数中自定义选项渲染的辅助组件。',
  props: [
    {
      name: 'label',
      type: 'ReactNode',
      description: '选项的主标签文本。',
      required: true,
    },
    {
      name: 'icon',
      type: 'ReactNode | IconType',
      description:
        "显示在标签前的图标；可传内置含义（如 'search'，见 `astryx docs icons`）、图标组件或图标元素。",
    },
    {
      name: 'description',
      type: 'ReactNode',
      description:
        '次要描述文本：堆叠布局时位于标签下方，内联布局时与标签在同一行。',
    },
    {
      name: 'layout',
      type: "'stacked' | 'inline'",
      description:
        "标签与描述的排列方式。'stacked' 把描述放在单独一行；'inline' 让两者保持在同一行，使行适合固定高度的容器。仅当作为 InputGroup 内 Selector 触发器的值时，行高被固定并强制使用 'inline'。",
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description: '在标签和描述之后渲染的附加内容。',
    },
    {
      name: 'ref',
      type: 'React.Ref<HTMLElement>',
      description:
        '指向行元素的 ref。其他 DOM、data、ARIA、样式、class 和事件属性也会传到该行，但由 Selector 选项行和列表框负责的属性除外：`role`、`tabIndex`、`aria-selected`、`aria-disabled`、`aria-current` 和 `onClick`。Item 自身的 `data-density` 和 `data-align` 由 Item 保留。调用方传入的 `id` 落在该内容行上，而不是列表框播报的选项上，因此不要让 `aria-activedescendant` 或 `aria-controls` 指向它。选择由 Selector 负责，点击处理函数会在选项内再加一个按压目标。请使用 Selector 的 `onChange`，或在 `endContent` 中放置控件。',
    },
  ],
};

export const docsDense = {
  name: 'SelectorOption',
  isHiddenFromOverview: true,
  displayName: 'Selector Option',
  description:
    'Helper component for custom item rendering inside Selector renderOption or renderValue.',
  propDescriptions: {
    label: 'Primary label text for item.',
    icon: "Icon displayed before label; built-in meaning OK, e.g. 'search' (`astryx docs icons`), or icon component/element.",
    description:
      'Secondary description text; below label when stacked, same line when inline.',
    layout:
      "'stacked': description on its own line; 'inline': one line. A trigger value inside InputGroup is forced 'inline'.",
    endContent: 'Additional content after label+description.',
    ref: 'Ref to the row; other DOM/data/ARIA/style/class/event props reach it too, except role, tabIndex, aria-selected, aria-disabled, aria-current and onClick (Selector option row and listbox own them; Item keeps its data-density and data-align; a caller id is on this content row, not the announced option, so never target it with aria-activedescendant/aria-controls; use Selector onChange or a control in endContent).',
  },
};
