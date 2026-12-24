// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Field',
    required: true,
    description: 'Container arranging the switch, label, and feedback.',
  },
  {
    name: 'Track',
    required: true,
    description: 'Pill-shaped surface that shows the off or on state.',
  },
  {
    name: 'Thumb',
    required: true,
    description: 'Indicator that moves across the track when state changes.',
  },
  {
    name: 'Label',
    required: true,
    description: 'Text identifying the setting controlled by the switch.',
  },
  {
    name: 'Description',
    required: false,
    description: 'Helper text below the label.',
  },
  {
    name: 'Spinner',
    required: false,
    description: 'Loading indicator shown inside the thumb while busy.',
  },
  {
    name: 'Status message',
    required: false,
    description: 'Error, warning, or success message below the switch.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Switch',
  playground: {
    defaults: {label: 'Notify my team', value: true},
  },
  displayName: 'Switch',
  category: 'Form Controls',
  keywords: [
    'switch',
    'toggle',
    'onoff',
    'flipswitch',
    'boolean',
    'toggleswitch',
  ],
  props: [
    {
      name: 'ref',
      type: 'React.Ref<HTMLInputElement>',
      description: 'Ref forwarded to the underlying <input> element.',
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Label text for the switch (always rendered for accessibility).',
      required: true,
    },
    {
      name: 'value',
      type: 'boolean',
      description: 'Whether the switch is on or off.',
      required: true,
    },
    {
      name: 'onChange',
      type: '(checked: boolean, e: ChangeEvent<HTMLInputElement>) => void',
      description: 'Callback fired when the switch state changes.',
    },
    {
      name: 'changeAction',
      type: '(checked: boolean, e: ChangeEvent<HTMLInputElement>) => void | Promise<void>',
      description:
        'Async action fired after onChange. The switch shows the new state at once (optimistic UI). While the shown state differs from value, the switch is busy, as with isLoading: until value takes the new state, or until the action settles. When onChange stores the new value, the switch is not busy. Skipped when onChange calls e.preventDefault().',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      description:
        'Whether the switch is in a loading state, showing a spinner inside the thumb. While busy (isLoading, or a pending changeAction whose new state value does not show yet) the switch ignores toggles, sets aria-busy, and announces "Loading" once.',
      default: 'false',
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description:
        'Visually hides the label while keeping it accessible to screen readers.',
      default: 'false',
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
        'Blocks toggling while the switch stays focusable: it is announced as unavailable through aria-disabled instead of the native disabled attribute. It is left out of form submission and does not block a required form.',
      default: 'false',
    },
    {
      name: 'size',
      type: "'sm' | 'md'",
      description:
        'Size variant controlling track and thumb dimensions. sm (32x20px) matches sm checkbox/radio vertical rhythm; md (40x24px, default) matches md checkbox/radio vertical rhythm.',
      default: "'md'",
    },
    {
      name: 'htmlName',
      type: 'string',
      description:
        'The HTML name attribute for the underlying checkbox input, useful for form submissions (submits "on" when the switch is on).',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        'Explains why the switch is disabled. With isDisabled, shows the reason in a tooltip on hover and keyboard focus and adds it to the switch description. Use this instead of wrapping a disabled Switch in Tooltip.',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description:
        'Whether the field is optional. Mutually exclusive with isRequired.',
      default: 'false',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description:
        'Whether the switch is required. Mutually exclusive with isOptional.',
      default: 'false',
    },
    {
      name: 'status',
      type: "{type: 'warning' | 'error' | 'success', message?: string}",
      description:
        'Status indicator with type and optional message. When status.message is set, displays a colored message below the switch; type "error" sets aria-invalid.',
    },
    {
      name: 'onFocus',
      type: '(e: FocusEvent<HTMLInputElement>) => void',
      description: 'Callback fired when the switch receives focus.',
    },
    {
      name: 'onBlur',
      type: '(e: FocusEvent<HTMLInputElement>) => void',
      description: 'Callback fired when the switch loses focus.',
    },
    {
      name: 'labelIcon',
      type: 'ReactNode | IconType',
      description:
        "Icon displayed before the label text; pass a built-in meaning such as 'search' (see `astryx docs icons`), an icon component, or an icon element.",
    },
    {
      name: 'labelTooltip',
      type: 'string',
      description:
        'Tooltip text shown in an info icon at the end of the label.',
    },
    {
      name: 'labelPosition',
      type: "'start' | 'end'",
      description:
        'Which side of the switch the label appears on. "start" places the label before the switch.',
      default: "'end'",
    },
    {
      name: 'labelSpacing',
      type: "'hug' | 'spread'",
      description:
        'Spacing behavior between label and switch. "hug" places them next to each other; "spread" pushes them to opposite ends of the container (full width).',
      default: "'hug'",
    },
    {
      name: 'width',
      type: 'SizeValue',
      description:
        'Width of the field (number = pixels, string used as-is, e.g. "100%"). Sizes the whole field (label, control, and status) so they stay aligned.',
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-switch',
        visualProps: ['size'],
        states: ['checked', 'disabled'],
      },
      {
        className: 'astryx-switch-thumb',
        visualProps: ['size'],
        states: ['checked'],
      },
      {
        className: 'astryx-switch-field',
        visualProps: ['labelPosition', 'labelSpacing'],
      },
      {className: 'astryx-switch-label'},
    ],
    vars: [
      {
        name: '--_switch-field-gap',
        description:
          'Room between the switch and its label; set by gap on the switch-field target',
        default: 'var(--spacing-2)',
        private: true,
      },
      {
        name: '--_switch-thumb-width',
        description:
          "Thumb width; set by width on the switch-thumb target. The thumb's rest under a finger reads it",
        default: '14px or 16px off, 16px or 20px on, by size',
        private: true,
      },
      {
        name: '--_switch-thumb-height',
        description: 'Thumb height; set by height on the switch-thumb target',
        default: '14px or 16px off, 16px or 20px on, by size',
        private: true,
      },
    ],
    derived: [
      {property: 'gap', vars: ['--_switch-field-gap'], replaces: true},
      {property: 'width', vars: ['--_switch-thumb-width'], replaces: true},
      {property: 'height', vars: ['--_switch-thumb-height'], replaces: true},
    ],
  },
  usage: {
    accessibility: [
      {
        name: 'Track and thumb',
        category: 'Color contrast',
        criterion: '1.4.11 Non-text Contrast',
        requirement: '3:1',
        states: ['Rest', 'Hover', 'Pointer down'],
        description:
          'The on and off tracks must each have at least 3:1 contrast with the surface behind them, and the thumb with its track. For Hover and Pointer down, measure the final colors after the tint and the pressed overlay are applied.',
      },
    ],
    anatomy,
    description:
      'A toggle control for on/off states that take effect immediately. Supports labels, descriptions, loading states, and validation. Use it for settings or preferences that apply instantly. For changes requiring a form submission, use a checkbox instead. Under a finger it moves like the iOS switch on every touch screen: a press lifts the thumb, a drag across flips it, lifting the finger commits, and a tap toggles through the browser’s click. The thumb keeps its circle and size on every device, and under a coarse pointer the invisible hit area grows toward 44 × 44 px (no taller in a list row’s end slot). A tap on another control’s visible box inside the same container as this one goes to that control, unless that control holds this one or the browser does not hit-test it (one styled `pointer-events: none`, such as a disabled Link, one in an `inert` subtree, or one inside a shadow root that does not hold this control, or inside an iframe), and a tap in empty space where hit areas overlap goes to the nearest control inside the same container as this one. With reduced motion on, a change cross-fades on a touch screen and is immediate with a mouse.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for settings that apply immediately; the toggle should take effect without a separate save action.',
      },
      {
        guidance: true,
        description:
          'Pair with a clear, concise label that describes the setting being controlled.',
      },
      {
        guidance: false,
        description:
          'Use for options that require a form submission to take effect; use a checkbox instead.',
      },
      {
        guidance: false,
        description:
          "Use a switch for multi-state values; it's strictly on/off.",
      },
      {
        guidance: false,
        description:
          'Wrap a disabled switch in Tooltip to explain why it is disabled. Use the disabledMessage prop instead: it shows the reason on hover and keyboard focus.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'Switch',
  displayName: 'Switch',
  props: [
    {
      name: 'ref',
      type: 'React.Ref<HTMLInputElement>',
      description: '转发至底层 <input> 元素的 ref。',
    },
    {
      name: 'label',
      type: 'string',
      description: '开关的标签文本（始终渲染以确保无障碍性）。',
      required: true,
    },
    {
      name: 'value',
      type: 'boolean',
      description: '开关是开启还是关闭。',
      required: true,
    },
    {
      name: 'onChange',
      type: '(checked: boolean, e: ChangeEvent<HTMLInputElement>) => void',
      description: '开关状态变化时触发的回调。',
    },
    {
      name: 'changeAction',
      type: '(checked: boolean, e: ChangeEvent<HTMLInputElement>) => void | Promise<void>',
      description:
        '在 onChange 之后触发的异步操作。开关立即显示新状态（乐观 UI）。显示的状态与 value 不同时，开关处于忙碌状态，与 isLoading 相同：直到 value 变为新状态，或操作完成。onChange 保存新值时，开关不会进入忙碌状态。onChange 调用 e.preventDefault() 时不会执行。',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      description:
        '开关是否处于加载状态，在滑块内显示旋转器。忙碌期间（isLoading，或 changeAction 尚未完成且 value 还未显示新状态）开关忽略切换、设置 aria-busy，并播报一次“加载中”。',
      default: 'false',
    },
    {
      name: 'isLabelHidden',
      type: 'boolean',
      description: '视觉上隐藏标签，同时保持屏幕阅读器的无障碍性。',
      default: 'false',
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
        '阻止切换，但开关仍可聚焦：通过 aria-disabled（而非原生 disabled 属性）播报为不可用。它不参与表单提交，也不会因必填而阻止提交。',
      default: 'false',
    },
    {
      name: 'htmlName',
      type: 'string',
      description:
        '底层复选框输入的 HTML name 属性，用于表单提交（开启时提交 "on"）。',
    },
    {
      name: 'disabledMessage',
      type: 'string',
      description:
        '说明开关被禁用的原因。与 isDisabled 一起使用时，在悬停和键盘聚焦时以工具提示显示原因，并将其加入开关的描述。请使用此属性，而不要将禁用的 Switch 包裹在 Tooltip 中。',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description: '字段是否为可选。与 isRequired 互斥。',
      default: 'false',
    },
    {
      name: 'isRequired',
      type: 'boolean',
      description: '开关是否为必填。与 isOptional 互斥。',
      default: 'false',
    },
    {
      name: 'status',
      type: "{type: 'warning' | 'error' | 'success', message?: string}",
      description:
        '带类型和可选消息的状态指示器。设置 status.message 时在开关下方显示彩色消息；类型为 "error" 时设置 aria-invalid。',
    },
    {
      name: 'onFocus',
      type: '(e: FocusEvent<HTMLInputElement>) => void',
      description: '开关获得焦点时触发的回调。',
    },
    {
      name: 'onBlur',
      type: '(e: FocusEvent<HTMLInputElement>) => void',
      description: '开关失去焦点时触发的回调。',
    },
    {
      name: 'labelIcon',
      type: 'ReactNode | IconType',
      description:
        "显示在标签文本前面的图标；可传内置含义（如 'search'，见 `astryx docs icons`）、图标组件或图标元素。",
    },
    {
      name: 'labelTooltip',
      type: 'string',
      description: '在标签末尾的信息图标中显示的工具提示文本。',
    },
    {
      name: 'labelPosition',
      type: "'start' | 'end'",
      description: '标签出现在开关的哪一侧。"start" 将标签放在开关前面。',
      default: "'end'",
    },
    {
      name: 'labelSpacing',
      type: "'hug' | 'spread'",
      description:
        '标签和开关之间的间距行为。"hug" 将它们并排放置；"spread" 将它们推到容器的两端（全宽）。',
      default: "'hug'",
    },
    {
      name: 'size',
      type: "'sm' | 'md'",
      description:
        '尺寸变体，控制轨道和滑块尺寸。sm（32x20px）与 sm 复选框/单选框的垂直节奏一致；md（40x24px，默认）与 md 复选框/单选框一致。',
      default: "'md'",
    },
    {
      name: 'width',
      type: 'SizeValue',
      description:
        '字段宽度（数字为像素，字符串原样使用，如 "100%"）。设置整个字段（标签、控件和状态）的宽度，使三者保持对齐。',
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-switch',
        visualProps: ['size'],
        states: ['checked', 'disabled'],
      },
      {
        className: 'astryx-switch-thumb',
        visualProps: ['size'],
        states: ['checked'],
      },
      {
        className: 'astryx-switch-field',
        visualProps: ['labelPosition', 'labelSpacing'],
      },
      {className: 'astryx-switch-label'},
    ],
    vars: [
      {
        name: '--_switch-field-gap',
        description:
          'Room between the switch and its label; set by gap on the switch-field target',
        default: 'var(--spacing-2)',
        private: true,
      },
      {
        name: '--_switch-thumb-width',
        description:
          '滑块宽度；由 switch-thumb 目标上的 width 设置。触摸时滑块的停靠位置读取它',
        default: '按尺寸：关闭时 14px 或 16px，开启时 16px 或 20px',
        private: true,
      },
      {
        name: '--_switch-thumb-height',
        description: '滑块高度；由 switch-thumb 目标上的 height 设置',
        default: '按尺寸：关闭时 14px 或 16px，开启时 16px 或 20px',
        private: true,
      },
    ],
    derived: [
      {property: 'gap', vars: ['--_switch-field-gap'], replaces: true},
      {property: 'width', vars: ['--_switch-thumb-width'], replaces: true},
      {property: 'height', vars: ['--_switch-thumb-height'], replaces: true},
    ],
  },
  usage: {
    description:
      'A toggle control for on/off states that take effect immediately. Supports labels, descriptions, loading states, and validation. Use it for settings or preferences that apply instantly. For changes requiring a form submission, use a checkbox instead. Under a finger it moves like the iOS switch on every touch screen: a press lifts the thumb, a drag across flips it, lifting the finger commits, and a tap toggles through the browser’s click. The thumb keeps its circle and size on every device, and under a coarse pointer the invisible hit area grows toward 44 × 44 px (no taller in a list row’s end slot). A tap on another control’s visible box inside the same container as this one goes to that control, unless that control holds this one or the browser does not hit-test it (one styled `pointer-events: none`, such as a disabled Link, one in an `inert` subtree, or one inside a shadow root that does not hold this control, or inside an iframe), and a tap in empty space where hit areas overlap goes to the nearest control inside the same container as this one. With reduced motion on, a change cross-fades on a touch screen and is immediate with a mouse.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for settings that apply immediately; the toggle should take effect without a separate save action.',
      },
      {
        guidance: true,
        description:
          'Pair with a clear, concise label that describes the setting being controlled.',
      },
      {
        guidance: false,
        description:
          'Use for options that require a form submission to take effect; use a checkbox instead.',
      },
      {
        guidance: false,
        description:
          "Use a switch for multi-state values; it's strictly on/off.",
      },
      {
        guidance: false,
        description:
          '将禁用的开关包裹在 Tooltip 中来说明禁用原因。请改用 disabledMessage 属性：它会在悬停和键盘聚焦时显示原因。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description: 'Toggle switch for boolean values w/ integrated label support.',
  usage: {
    description:
      'A toggle control for on/off states that take effect immediately. Supports labels, descriptions, loading states, and validation. Use it for settings or preferences that apply instantly. For changes requiring a form submission, use a checkbox instead. Under a finger it moves like the iOS switch on every touch screen: a press lifts the thumb, a drag across flips it, lifting the finger commits, and a tap toggles through the browser’s click. The thumb keeps its circle and size on every device, and under a coarse pointer the invisible hit area grows toward 44 × 44 px (no taller in a list row’s end slot). A tap on another control’s visible box inside the same container as this one goes to that control, unless that control holds this one or the browser does not hit-test it (one styled `pointer-events: none`, such as a disabled Link, one in an `inert` subtree, or one inside a shadow root that does not hold this control, or inside an iframe), and a tap in empty space where hit areas overlap goes to the nearest control inside the same container as this one. With reduced motion on, a change cross-fades on a touch screen and is immediate with a mouse.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for settings that apply immediately; the toggle should take effect without a separate save action.',
      },
      {
        guidance: true,
        description:
          'Pair with a clear, concise label that describes the setting being controlled.',
      },
      {
        guidance: false,
        description:
          'Use for options that require a form submission to take effect; use a checkbox instead.',
      },
      {
        guidance: false,
        description:
          "Use a switch for multi-state values; it's strictly on/off.",
      },
      {
        guidance: false,
        description:
          'Wrap a disabled switch in Tooltip to explain why; use disabledMessage instead (shows the reason on hover + keyboard focus).',
      },
    ],
  },
  propDescriptions: {
    ref: 'ref forwarded to underlying <input>',
    label: 'Label text (always rendered for a11y).',
    value: 'Whether switch is on or off.',
    onChange: 'Fired when switch state changes.',
    changeAction:
      'Async action after onChange; optimistic UI; busy (spinner) while the shown state differs from value, so not busy when onChange stores the value; skipped when onChange calls e.preventDefault().',
    isLoading:
      'Loading state; spinner in thumb. While busy (or a pending changeAction whose state value does not show yet) ignores toggles, sets aria-busy, announces Loading once.',
    isLabelHidden: 'Visually hides label; still accessible to screen readers.',
    description: 'Description text below label.',
    isDisabled:
      'blocks toggling; stays focusable, announced unavailable via aria-disabled; not submitted with the form and never blocks a required form',
    htmlName: 'HTML name attr for the checkbox; submits "on" when on.',
    isOptional: 'Whether field is optional; mutually exclusive w/ isRequired.',
    isRequired: 'Whether switch is required; mutually exclusive w/ isOptional.',
    status:
      'Status w/ type + optional message; message renders colored below; error sets aria-invalid.',
    onFocus: 'Fired when switch receives focus.',
    onBlur: 'Fired when switch loses focus.',
    labelIcon:
      "Icon before label text; built-in meaning OK, e.g. 'search' (`astryx docs icons`), or icon component/element.",
    labelTooltip: 'Tooltip text in info icon at label end.',
    labelPosition: 'Which side label appears; "start" places before switch.',
    labelSpacing:
      'Spacing behavior; "hug" places next to each other, "spread" pushes to opposite ends (full width).',
    size: 'track/thumb size: sm 32x20px, md 40x24px (default); match checkbox/radio rhythm',
    disabledMessage:
      'why disabled; w/ isDisabled shows the reason in a tooltip on hover/focus; use instead of Tooltip wrapper',
    width:
      'field width: number=px, string as-is (e.g. "100%"); sizes label+control+status together',
  },
};
