// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'SelectableCardGroup',
  displayName: 'Selectable Card Group',
  // Keeps the registry route SelectableCardGroup had as a canary-only Lab component.
  registry: {aliases: ['lab/selectable-card-group']},
  category: 'Form Controls',
  keywords: [
    'card',
    'selectable',
    'group',
    'radio',
    'radiogroup',
    'checkbox',
    'single choice',
    'multiple choice',
    'plan picker',
    'selection',
  ],
  description:
    'A set of selectable cards with the semantics of its selection. One choice (the default) is a radio group: the cards are native radios sharing one name, so the set is one tab stop, the arrow keys move and select, and screen readers speak the position ("2 of 3"). Several choices are a named group of checkboxes. Each card is a SelectableCard with a `value`; its input, name and selection come from the group.',
  props: [
    {
      name: 'label',
      type: 'string',
      description: "The group's visible label and accessible name.",
      required: true,
    },
    {
      name: 'type',
      type: "'single' | 'singleClearable' | 'multiple'",
      description:
        '`single`: a radio group with one value. `singleClearable`: the same, and a click, a tap or Space on the chosen card clears it, so `onChange` receives `null`; Enter, the arrow keys and focus never clear. `multiple`: a group of checkboxes with any number of values.',
      default: "'single'",
    },
    {
      name: 'value',
      type: 'string | null | ReadonlyArray<string>',
      description:
        'The chosen value (`single` and `singleClearable`, `null` while none is chosen) or values (`multiple`).',
      required: true,
    },
    {
      name: 'onChange',
      type: '(value: string) => void | (value: string | null) => void | (value: string[]) => void',
      description:
        'Called with the chosen value (`single`), the chosen value or `null` when the chosen card is cleared (`singleClearable`), or the new list of values (`multiple`).',
      required: true,
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description: 'Hides the label visually; it still names the group.',
      default: 'false',
    },
    {
      name: 'description',
      type: 'string',
      description: 'Helper text under the label, linked to the group.',
    },
    {
      name: 'htmlName',
      type: 'string',
      description:
        "The name the group's value is submitted under. The radios group by a generated name. Defaults to a generated one.",
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Disables every card; they stay focusable and announce disabled.',
      default: 'false',
    },
    {
      name: 'orientation',
      type: "'horizontal' | 'vertical'",
      description:
        '`horizontal` wraps the cards in rows; `vertical` stacks them.',
      default: "'horizontal'",
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'SelectableCard cards, each with a `value` in place of isSelected and onChange.',
      required: true,
    },
    {
      name: 'containerXstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for the Field box around the label, description and cards (margins, positioning, sizing). The group composes Field, so it takes no root xstyle, className or style.',
    },
    {
      name: 'containerClassName',
      type: 'string',
      description:
        'Class name for the Field box. Same targeting as containerXstyle.',
    },
    {
      name: 'containerStyle',
      type: 'CSSProperties',
      description:
        'Inline styles for the Field box. Same targeting as containerXstyle.',
    },
    {
      name: 'controlXstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for the group element (role="radiogroup" or role="group") that lays out the cards. Never a card or its input.',
    },
    {
      name: 'controlClassName',
      type: 'string',
      description: 'Class name for the group element that lays out the cards.',
    },
    {
      name: 'controlStyle',
      type: 'CSSProperties',
      description:
        'Inline styles for the group element that lays out the cards.',
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-selectable-card-group',
        visualProps: ['orientation', 'type'],
        states: ['disabled'],
      },
    ],
  },
  usage: {
    description:
      'Use it for a choice among a few rich options shown as cards: a plan, an appearance, a layout. One choice gives users the radio-group keyboard and the position they expect; use `multiple` when several cards can be on.',
    anatomy: [
      {
        name: 'Group label',
        required: true,
        description:
          'Names the group of cards. Screen readers still read it when isLabelHidden hides it.',
      },
      {
        name: 'Description',
        required: false,
        description:
          'Optional helper text below the group label; it describes the group. isLabelHidden hides it too; screen readers still read it.',
      },
      {
        name: 'Group',
        required: true,
        description:
          'The element that lays out the cards in wrapping rows, or in one column when orientation is vertical: a radio group for one choice, a group of checkboxes for several.',
      },
      {
        name: 'Cards',
        required: true,
        description:
          'The SelectableCards, each with a value. Each card is one radio or checkbox.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Give every card a `label` that names its option; it is the radio or checkbox name screen readers speak.',
      },
      {
        guidance: true,
        description:
          'Start a single choice with a value when the product has a sensible default, so the tab stop lands on it.',
      },
      {
        guidance: false,
        description:
          'Put buttons or links inside the cards; the whole card is the radio or checkbox target.',
      },
      {
        guidance: false,
        description:
          'Use it for navigation or actions; use ClickableCard for those.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'SelectableCardGroup',
  displayName: 'Selectable Card Group',
  description:
    '一组可选卡片，语义与其选择方式一致。单选（默认）是一个单选按钮组：卡片是共享同一 name 的原生单选按钮，因此整组只占一个 Tab 停靠点，方向键移动并选中，读屏软件会读出位置（“第 2 项，共 3 项”）。多选是一个带名称的复选框组。每张卡片都是一个带 `value` 的 SelectableCard，其输入类型、name 和选中状态由组提供。',
  props: [
    {
      name: 'label',
      type: 'string',
      description: '组的可见标签和无障碍名称。',
      required: true,
    },
    {
      name: 'type',
      type: "'single' | 'singleClearable' | 'multiple'",
      description:
        '`single`：单选按钮组，一个值。`singleClearable`：同上，并且在已选卡片上点击、点按或按 Space 会清除选择，`onChange` 收到 `null`；Enter、方向键和焦点移动不会清除。`multiple`：复选框组，任意多个值。',
      default: "'single'",
    },
    {
      name: 'value',
      type: 'string | null | ReadonlyArray<string>',
      description:
        '选中的值（`single` 和 `singleClearable`，未选择时为 `null`）或值列表（`multiple`）。',
      required: true,
    },
    {
      name: 'onChange',
      type: '(value: string) => void | (value: string | null) => void | (value: string[]) => void',
      description:
        '以选中的值（`single`），选中的值或清除时的 `null`（`singleClearable`），或新的值列表（`multiple`）调用。',
      required: true,
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description: '在视觉上隐藏标签；它仍为组命名。',
      default: 'false',
    },
    {
      name: 'description',
      type: 'string',
      description: '标签下方的辅助文字，并与组关联。',
    },
    {
      name: 'htmlName',
      type: 'string',
      description:
        '提交组的值时使用的名称。单选按钮按自动生成的名称分组。默认自动生成。',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: '禁用所有卡片；它们仍可聚焦，并读出禁用状态。',
      default: 'false',
    },
    {
      name: 'orientation',
      type: "'horizontal' | 'vertical'",
      description: '`horizontal` 将卡片按行换行排列；`vertical` 纵向堆叠。',
      default: "'horizontal'",
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'SelectableCard 卡片，每张卡片用 `value` 代替 isSelected 和 onChange。',
      required: true,
    },
    {
      name: 'containerXstyle',
      type: 'StyleXStyles',
      description:
        '作用于标签、描述和卡片外层 Field 容器的 StyleX 样式（外边距、定位、尺寸）。该组由 Field 组成，因此不接受根级 xstyle、className 或 style。',
    },
    {
      name: 'containerClassName',
      type: 'string',
      description: 'Field 容器的类名，作用范围与 containerXstyle 相同。',
    },
    {
      name: 'containerStyle',
      type: 'CSSProperties',
      description: 'Field 容器的内联样式，作用范围与 containerXstyle 相同。',
    },
    {
      name: 'controlXstyle',
      type: 'StyleXStyles',
      description:
        '作用于排列卡片的组元素（role="radiogroup" 或 role="group"）的 StyleX 样式。从不作用于卡片或其输入控件。',
    },
    {
      name: 'controlClassName',
      type: 'string',
      description: '排列卡片的组元素的类名。',
    },
    {
      name: 'controlStyle',
      type: 'CSSProperties',
      description: '排列卡片的组元素的内联样式。',
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-selectable-card-group',
        visualProps: ['orientation', 'type'],
        states: ['disabled'],
      },
    ],
  },
  usage: {
    description:
      '用于在少数以卡片呈现的丰富选项中做选择：套餐、外观、布局。单选为用户提供他们预期的单选按钮组键盘操作和位置播报；当可以同时开启多张卡片时，使用 `multiple`。',
    anatomy: [
      {
        name: 'Group label',
        required: true,
        description: '为卡片组命名。isLabelHidden 隐藏它时，读屏软件仍会读出。',
      },
      {
        name: 'Description',
        required: false,
        description:
          '组标签下方的可选辅助文字，用于描述该组。isLabelHidden 也会隐藏它；读屏软件仍会读出。',
      },
      {
        name: 'Group',
        required: true,
        description:
          '排列卡片的元素：按行换行排列，orientation 为 vertical 时排成一列。单选时是单选按钮组，多选时是复选框组。',
      },
      {
        name: 'Cards',
        required: true,
        description:
          '带 value 的 SelectableCard 卡片。每张卡片是一个单选按钮或复选框。',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          '为每张卡片提供一个说明其选项的 `label`；它就是读屏软件读出的单选按钮或复选框名称。',
      },
      {
        guidance: true,
        description:
          '当产品有合理的默认值时，让单选从一个值开始，这样 Tab 停靠点会落在它上面。',
      },
      {
        guidance: false,
        description:
          '在卡片内放置按钮或链接；整张卡片都是单选按钮或复选框的目标。',
      },
      {
        guidance: false,
        description: '用于导航或操作；这些场景请使用 ClickableCard。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Set of selectable cards w/ the semantics of its selection: one choice = radio group (one tab stop, arrow keys, position spoken); several = named group of checkboxes. Its cards are SelectableCards, each w/ a `value`.',
  usage: {
    description:
      'Choice among a few rich options shown as cards: plan, appearance, layout. One choice gets the radio-group keyboard; use `multiple` when several cards can be on.',
    anatomy: [
      {
        name: 'Group label',
        required: true,
        description: 'names the group; read even when hidden',
      },
      {
        name: 'Description',
        required: false,
        description: 'helper text; describes the group; hidden w/ the label',
      },
      {
        name: 'Group',
        required: true,
        description: 'lays out the cards (rows, or a column when vertical)',
      },
      {
        name: 'Cards',
        required: true,
        description:
          'SelectableCards, each w/ a value: one radio or checkbox each',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Give every card a `label` that names its option; screen readers speak it.',
      },
      {
        guidance: true,
        description:
          'Start a single choice w/ a value when there is a sensible default, so Tab lands on it.',
      },
      {
        guidance: false,
        description:
          'Put buttons or links inside the cards; the whole card is the radio or checkbox target.',
      },
      {
        guidance: false,
        description: 'Use for navigation or actions; use ClickableCard.',
      },
    ],
  },
  propDescriptions: {
    label: "group's visible label and accessible name",
    type: "'single' (radio group, default) | 'singleClearable' (same; a click, tap or Space on the chosen card clears it) | 'multiple' (checkboxes)",
    value:
      'chosen value (single, singleClearable; null while none) or values (multiple)',
    onChange:
      'called w/ the chosen value (single), the value or null on a clear (singleClearable), or the new list (multiple)',
    isLabelHidden: 'hides the label visually; it still names the group',
    description: 'helper text under the label, linked to the group',
    htmlName: 'name the value submits under; default: generated',
    isDisabled: 'disables every card; they stay focusable',
    orientation: "'horizontal' (wrapping rows, default) | 'vertical'",
    children: 'SelectableCards, each w/ a `value`',
    containerXstyle:
      'StyleX styles for the Field box; no root xstyle/className/style',
    containerClassName: 'class name for the Field box',
    containerStyle: 'inline styles for the Field box',
    controlXstyle:
      'StyleX styles for the group element that lays out the cards',
    controlClassName: 'class name for the group element',
    controlStyle: 'inline styles for the group element',
  },
};
