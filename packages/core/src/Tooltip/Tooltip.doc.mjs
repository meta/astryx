// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Tooltip surface',
    required: true,
    description: 'Painted overlay surface that presents the tooltip.',
  },
  {
    name: 'Tooltip text',
    required: true,
    description: 'Tooltip content rendered within the surface.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Tooltip',
  displayName: 'Tooltip',
  group: 'Tooltip',
  category: 'Overlay',
  playground: {
    defaults: {
      content: 'Helpful tooltip text',
      children: {
        __element: 'Button',
        props: {label: 'Hover me', variant: 'secondary'},
      },
    },
  },
  keywords: [
    'tooltip',
    'hint',
    'infotip',
    'title',
    'hover',
    'flyout',
    'balloon',
    'helpertext',
  ],
  components: [
    {
      name: 'Tooltip',
      displayName: 'Tooltip',
      description:
        'Component wrapper for tooltip display triggered on hover or focus.',
      props: [
        {
          name: 'children',
          type: 'ReactNode',
          description:
            'The trigger: one element, or text. Only the first element child is wired to the tooltip. Text renders in a focusable span.',
        },
        {
          name: 'anchorRef',
          type: 'RefObject<HTMLElement>',
          description: 'External anchor ref for sibling mode.',
        },
        {
          name: 'content',
          type: 'ReactNode',
          description: 'Tooltip content, typically short text.',
          required: true,
          slotElements: [
            {
              __element: 'Text',
              props: {type: 'body'},
              children: 'Content text',
            },
          ],
        },
        {
          name: 'placement',
          type: "'above' | 'below' | 'start' | 'end'",
          description:
            "Position relative to the anchor element. Logical: start/end resolve against the popover\'s own inherited direction (RTL mirrors in pure CSS).",
          default: "'above'",
        },
        {
          name: 'alignment',
          type: "'start' | 'center' | 'end'",
          description:
            "Alignment along the placement axis. Logical: start/end resolve against the popover\'s own inherited direction (RTL mirrors in pure CSS).",
          default: "'center'",
        },
        {
          name: 'delay',
          type: 'number',
          description:
            'Show delay in milliseconds. It starts when a mouse or pen first moves over the trigger, so a trigger that appears under a still pointer does not open. While a tooltip that a hover opened is still open, and keyboard focus has not reached its trigger since, moving the pointer to this trigger in the same document skips the delay.',
          default: '200',
        },
        {
          name: 'hideDelay',
          type: 'number',
          description:
            'Hide delay in milliseconds. At 0 the tooltip still waits 100 ms so the pointer can move onto the tooltip; a larger value replaces that wait.',
          default: '0',
        },
        {
          name: 'focusTrigger',
          type: "'auto' | 'always' | 'none'",
          description:
            'When focus opens the tooltip: auto on a focusable trigger, judged when focus arrives; always on focus on the trigger or inside it; none on no focus (the deprecated never, DEP-0020, does the same; astryx upgrade rewrites it).',
          default: "'auto'",
        },
        {
          name: 'touchTrigger',
          type: "'auto' | 'always' | 'none'",
          description:
            'What a tap does where there is no hover. auto opens on tap unless the trigger performs an action of its own (a button, link, or form control), whose tap belongs to the control; an aria-disabled control performs none, so a tap on it opens its reason. always opens on every tap, for a button whose only job is to reveal the tooltip (the deprecated tap, DEP-0020, does the same; astryx upgrade rewrites it); for an info icon, use InfoTip. none never opens on touch.',
          default: "'auto'",
        },
        {
          name: 'isEnabled',
          type: 'boolean',
          description: 'Enables or disables the tooltip triggers.',
          default: 'true',
        },
        {
          name: 'onOpenChange',
          type: '(isOpen: boolean) => void',
          description:
            'Callback fired when tooltip visibility changes. Called with true when shown and false when hidden.',
        },
        {
          name: 'hasHoverIndication',
          type: "'auto' | boolean",
          description:
            "Shows a dashed underline on a text trigger (a string or number child). 'auto' and true underline it; false never does. An element trigger is not underlined.",
          default: "'auto'",
        },
        {
          name: 'isDefaultOpen',
          type: 'boolean',
          description:
            'Whether the tooltip should be shown on mount. Still dismissible.',
        },
        {
          name: 'maxWidth',
          type: 'SizeValue',
          description:
            'Maximum width of the tooltip, padding included, before its content wraps. A number is pixels; a string is a plain positive length, an unsigned number with no exponent, then a unit, such as `24rem`. Any other value keeps the default 300 px cap: a number that is not positive and finite, or a string such as a percentage, a keyword, a function (`calc()`, `var()`), a zero or negative length, a number without a unit, or a unit the browser rejects.',
          default: '300',
        },
        {
          name: 'isOpen',
          type: 'boolean',
          description:
            'Controlled open state for the tooltip. Held closed, focus that would open it calls onOpenChange(true) and shows nothing; held open, Escape calls onOpenChange(false) and it stays.',
        },
      ],
    },
  ],
  theming: {
    targets: [{className: 'astryx-tooltip'}],
  },
  usage: {
    anatomy,
    description:
      'A short text hint that appears on hover or focus, anchored to a trigger element. Use it to describe icon-only buttons, show the full text of truncated labels, or provide supplementary context without cluttering the UI.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep tooltip content concise: aim for under 140 characters of plain text.',
      },
      {
        guidance: true,
        description:
          'Add a tooltip to icon-only buttons and controls that lack a visible label.',
      },
      {
        guidance: true,
        description:
          'Set touchTrigger to always when the trigger is a button whose only job is revealing the tooltip: touch has no hover, and auto keeps the tap for triggers that perform an action. For an info icon, use InfoTip, which also pins its help on a press.',
      },
      {
        guidance: false,
        description:
          'Place interactive elements like links or buttons inside a tooltip; use HoverCard or Popover instead.',
      },
      {
        guidance: false,
        description:
          'Use tooltips for essential information that users must see to complete a task.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'Tooltip',
  displayName: 'Tooltip',
  components: [
    {
      name: 'Tooltip',
      displayName: 'Tooltip',
      description: '工具提示显示的组件包装器，通过悬停或聚焦触发。',
      props: [
        {
          name: 'children',
          type: 'ReactNode',
          description:
            '触发器：一个元素或文本。只有第一个子元素会与工具提示关联。文本会渲染在一个可获得焦点的 span 中。',
        },
        {
          name: 'anchorRef',
          type: 'RefObject<HTMLElement>',
          description: '兄弟模式的外部锚点引用。',
        },
        {
          name: 'content',
          type: 'ReactNode',
          description: '工具提示内容，通常是简短文本。',
        },
        {
          name: 'placement',
          type: "'above' | 'below' | 'start' | 'end'",
          description:
            '相对于锚点元素的位置。逻辑值：start/end 根据弹出层自身继承的方向解析（RTL 镜像）。',
          default: "'above'",
        },
        {
          name: 'alignment',
          type: "'start' | 'center' | 'end'",
          description:
            '沿放置轴的对齐方式。逻辑值：start/end 根据弹出层自身继承的方向解析（RTL 镜像）。',
          default: "'center'",
        },
        {
          name: 'delay',
          type: 'number',
          description: '显示延迟（毫秒）。',
          default: '200',
        },
        {
          name: 'hideDelay',
          type: 'number',
          description:
            '隐藏延迟（毫秒）。为 0 时工具提示仍会等待 100 毫秒，以便指针移到工具提示上；设置更大的值会替代这段等待。',
          default: '0',
        },
        {
          name: 'focusTrigger',
          type: "'auto' | 'always' | 'none'",
          description:
            '焦点何时打开工具提示。auto：可聚焦的触发元素获得焦点时打开，在焦点到达时判断；always：焦点在触发元素上或其内部时打开；none：任何焦点都不打开（已弃用的 never（DEP-0020）效果相同；astryx upgrade 会改写它）。',
          default: "'auto'",
        },
        {
          name: 'touchTrigger',
          type: "'auto' | 'always' | 'none'",
          description:
            '在没有悬停的触摸设备上，轻点的行为。auto：轻点即打开，除非触发元素本身会执行操作（按钮、链接、表单控件），此时轻点归该控件所有；设置了 aria-disabled 的控件不执行操作，因此轻点它会显示其原因。always：始终轻点打开（已弃用的 tap（DEP-0020）效果相同；astryx upgrade 会改写它），适用于唯一作用是显示工具提示的按钮；信息图标请使用 InfoTip。none：触摸永不打开。',
          default: "'auto'",
        },
        {
          name: 'isEnabled',
          type: 'boolean',
          description: '启用或禁用工具提示触发器。',
          default: 'true',
        },
        {
          name: 'onOpenChange',
          type: '(isOpen: boolean) => void',
          description:
            '工具提示可见性变化时触发的回调。显示时传入 true，隐藏时传入 false。',
        },
        {
          name: 'hasHoverIndication',
          type: "'auto' | boolean",
          description:
            "在文本触发器（字符串或数字子元素）上显示虚线下划线。'auto' 和 true 都会添加下划线；false 从不添加。元素触发器不会显示下划线。",
          default: "'auto'",
        },
        {
          name: 'isDefaultOpen',
          type: 'boolean',
          description: '是否在挂载时显示工具提示。仍然可以关闭。',
        },
        {
          name: 'isOpen',
          type: 'boolean',
          description:
            '提示的受控打开状态。保持关闭时，本会打开它的焦点调用 onOpenChange(true) 但不显示；保持打开时，Escape 调用 onOpenChange(false) 但提示保持显示。',
        },
        {
          name: 'maxWidth',
          type: 'SizeValue',
          description:
            '工具提示（含内边距）在内容换行前的最大宽度。数字以像素为单位；字符串为无正负号、无指数的正数加单位，例如 `24rem`。其他值保留默认的 300 像素上限：不是正有限数的数字，或百分比、关键字、函数（`calc()`、`var()`）、零或负长度、浏览器不接受的单位等字符串。',
          default: '300',
        },
      ],
    },
  ],
  theming: {
    targets: [{className: 'astryx-tooltip'}],
  },
  usage: {
    anatomy,
    description:
      'A short text hint that appears on hover or focus, anchored to a trigger element. Use it to describe icon-only buttons, show the full text of truncated labels, or provide supplementary context without cluttering the UI.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep tooltip content concise: aim for under 140 characters of plain text.',
      },
      {
        guidance: true,
        description:
          'Add a tooltip to icon-only buttons and controls that lack a visible label.',
      },
      {
        guidance: true,
        description:
          'Set touchTrigger to always when the trigger is a button whose only job is revealing the tooltip: touch has no hover, and auto keeps the tap for triggers that perform an action. For an info icon, use InfoTip, which also pins its help on a press.',
      },
      {
        guidance: false,
        description:
          'Place interactive elements like links or buttons inside a tooltip; use HoverCard or Popover instead.',
      },
      {
        guidance: false,
        description:
          'Use tooltips for essential information that users must see to complete a task.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Hover/focus triggered tooltip for displaying short, non-interactive text anchored to trigger element.',
  usage: {
    anatomy,
    description:
      'A short text hint that appears on hover or focus, anchored to a trigger element. Use it to describe icon-only buttons, show the full text of truncated labels, or provide supplementary context without cluttering the UI.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep tooltip content concise: aim for under 140 characters of plain text.',
      },
      {
        guidance: true,
        description:
          'Add a tooltip to icon-only buttons and controls that lack a visible label.',
      },
      {
        guidance: true,
        description:
          'Set touchTrigger to always when the trigger is a button whose only job is revealing the tooltip: touch has no hover, and auto keeps the tap for triggers that perform an action. For an info icon, use InfoTip, which also pins its help on a press.',
      },
      {
        guidance: false,
        description:
          'Place interactive elements like links or buttons inside a tooltip; use HoverCard or Popover instead.',
      },
      {
        guidance: false,
        description:
          'Use tooltips for essential information that users must see to complete a task.',
      },
    ],
  },
  components: [
    {
      name: 'Tooltip',
      displayName: 'Tooltip',
      description: 'Component wrapper for tooltip display on hover/focus.',
      propDescriptions: {
        children:
          'Trigger: one element (only the first element child is wired) or text (renders in a focusable span).',
        anchorRef: 'External anchor ref for sibling mode.',
        content: 'Tooltip content, typically short text.',
        placement:
          "Position relative to anchor. Logical: start/end follow the popover's inherited direction (RTL mirrors).",
        alignment:
          "Alignment along placement axis. Logical: start/end follow the popover's inherited direction (RTL mirrors).",
        delay: 'Show delay in ms.',
        hideDelay:
          'Hide delay in ms. At 0 it still waits 100 ms so the pointer can reach the tooltip; a larger value replaces it.',
        focusTrigger:
          'when focus opens it; auto = a focusable trigger, always = the trigger or inside it, none = no focus (deprecated never the same, DEP-0020; astryx upgrade rewrites it).',
        touchTrigger:
          'Tap behavior where there is no hover. auto = tap opens unless the trigger acts (button/link/control; an aria-disabled control does not act); always = always opens, deprecated tap the same, DEP-0020, astryx upgrade rewrites it (a button whose only job is the tooltip; for an info icon use InfoTip); none = never on touch.',
        isEnabled: 'Enables/disables tooltip triggers.',
        onOpenChange:
          'Callback when visibility changes; true=shown, false=hidden.',
        hasHoverIndication:
          "Dashed underline on a text trigger (string/number child): 'auto' and true underline it, false never. Element triggers are never underlined.",
        isDefaultOpen: 'Show tooltip on mount. Still dismissible.',
        isOpen:
          'controlled open; held closed, focus calls onOpenChange(true) and shows nothing; held open, Escape calls onOpenChange(false) and it stays',
        maxWidth:
          'Max width before wrapping; number = px, string = unsigned positive length with a unit, no exponent, like 24rem. Anything else keeps 300.',
      },
    },
  ],
};
