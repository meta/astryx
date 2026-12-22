// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Stack container',
    required: true,
    description: 'Layout container that arranges content along one flex axis.',
  },
  {
    name: 'Item',
    required: false,
    description: 'Optional StackItem wrapper that controls one item in the stack.',
  },
  {
    name: 'Content',
    required: false,
    description: 'Caller-supplied content rendered by a Stack or StackItem.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Stack',
  displayName: 'Stack',
  group: 'Layout',
  category: 'Layout',
  keywords: ["stack","hstack","vstack","flexbox","flex","spacing","gap","horizontal","vertical","row","column"],
  theming: {
    targets: [
      {className: 'astryx-stack', visualProps: ['direction', 'gap', 'wrap']},
      {className: 'astryx-stack-item', visualProps: ['size']},
    ],
  },
  components: [
    {
      name: 'Stack',
      displayName: 'Stack',
      description:
        'Unified stack layout component with a direction prop. Use direction="horizontal" to flow along the inline axis (left to right in LTR, right to left in RTL) or direction="vertical" (default) for top-to-bottom. For convenience, HStack and VStack are pre-configured wrappers.',
      playground: {
        defaults: {
          direction: 'horizontal',
          gap: 2,
          children: [
            {__element: 'Card', props: {padding: 3}, children: 'Item 1'},
            {__element: 'Card', props: {padding: 3}, children: 'Item 2'},
            {__element: 'Card', props: {padding: 3}, children: 'Item 3'},
          ],
        },
      },
      props: [
        {
          name: 'direction',
          type: "'horizontal' | 'vertical'",
          description:
            "Direction of the stack layout. 'horizontal' flows items along the inline axis, left to right in LTR and right to left in RTL (like HStack), 'vertical' flows top-to-bottom (like VStack). Note: the value is 'horizontal', NOT 'row'.",
          default: "'vertical'",
        },
        {
          name: 'gap',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Spacing step (number literal): 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Pass as a JSX number expression e.g. gap={4}, NOT a string like gap="4".',
        },
        {
          name: 'padding',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inner padding on all sides, using the spacing scale. Pass as a JSX number expression e.g. padding={3}.',
        },
        {
          name: 'paddingInline',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inline (horizontal) padding. Overrides padding on the inline axis when both are set.',
        },
        {
          name: 'paddingInlineStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inline-start padding, using the spacing scale (left in LTR, right in RTL). Overrides paddingInline and padding on that edge only.',
        },
        {
          name: 'paddingInlineEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inline-end padding, using the spacing scale (right in LTR, left in RTL). Overrides paddingInline and padding on that edge only.',
        },
        {
          name: 'paddingBlock',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Block (vertical) padding. Overrides padding on the block axis when both are set.',
        },
        {
          name: 'paddingBlockStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Block-start (top) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.',
        },
        {
          name: 'paddingBlockEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Block-end (bottom) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.',
        },
        {
          name: 'isScrollable',
          type: 'boolean',
          description:
            'Enables scrollable overflow (overflow: auto).',
          default: 'false',
        },
        {
          name: 'width',
          type: 'SizeValue',
          description: "Width of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'height',
          type: 'SizeValue',
          description: "Height of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'maxWidth',
          type: 'SizeValue',
          description: "Maximum width of the stack container.",
        },
        {
          name: 'minHeight',
          type: 'SizeValue',
          description: "Minimum height of the stack container.",
        },
        {
          name: 'hAlign',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch'",
          description: "Horizontal alignment. When direction='horizontal': main-axis (justify-content). When direction='vertical': cross-axis (align-items).",
        },
        {
          name: 'vAlign',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch'",
          description: "Vertical alignment. When direction='horizontal': cross-axis (align-items). When direction='vertical': main-axis (justify-content).",
        },
        {
          name: 'justify',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
          description: "Main-axis alignment alias. Resolves to hAlign (horizontal) or vAlign (vertical). Note: use 'between', NOT 'space-between'.",
        },
        {
          name: 'align',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description: 'Cross-axis alignment alias. Mirrors CSS align-items.',
        },
        {
          name: 'wrap',
          type: "'nowrap' | 'wrap' | 'wrap-reverse'",
          description: 'Flex wrap behavior.',
          default: "'nowrap'",
        },
        {
          name: 'as',
          type: 'ElementType',
          description: 'HTML element to render as the stack container.',
          default: "'div'",
        },
        {
          name: 'children',
          type: 'ReactNode',
          description: 'Stack content.',
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value, not an inline style object like style={{}}.',
        },
        {
          name: 'className',
          type: 'string',
          description: 'Class name added to the stack element, after the component styles.',
        },
        {
          name: 'style',
          type: 'CSSProperties',
          description: 'Inline styles for the stack element. width, height, maxWidth, and minHeight win over the same properties here.',
        },
        {
          name: 'ref',
          type: 'Ref<HTMLElement>',
          description: 'Ref to the rendered stack element.',
        },
      ],
    },

    {
      name: 'HStack',
      isHiddenFromOverview: true,
      displayName: 'H Stack',
      description:
        'Horizontal stack that arranges items along the inline axis: left to right in LTR, right to left in RTL. Supports polymorphic rendering.',
      playground: {
        defaults: {
          gap: 2,
          children: [
            {__element: 'Card', props: {padding: 3}, children: 'Item 1'},
            {__element: 'Card', props: {padding: 3}, children: 'Item 2'},
            {__element: 'Card', props: {padding: 3}, children: 'Item 3'},
          ],
        },
      },
      props: [
        {
          name: 'gap',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Spacing step (number literal): 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Pass as a JSX number expression e.g. gap={4}, NOT a string like gap="4".',
        },
        {
          name: 'padding',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inner padding on all sides, using the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). Matches the padding prop on Card, LayoutContent, and LayoutPanel. Pass as a JSX number expression e.g. padding={3}.',
        },
        {
          name: 'paddingInline',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inline (horizontal) padding, using the spacing scale. Overrides padding on the inline axis when both are set.',
        },
        {
          name: 'paddingInlineStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inline-start padding, using the spacing scale (left in LTR, right in RTL). Overrides paddingInline and padding on that edge only.',
        },
        {
          name: 'paddingInlineEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inline-end padding, using the spacing scale (right in LTR, left in RTL). Overrides paddingInline and padding on that edge only.',
        },
        {
          name: 'paddingBlock',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Block (vertical) padding, using the spacing scale. Overrides padding on the block axis when both are set.',
        },
        {
          name: 'paddingBlockStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Block-start (top) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.',
        },
        {
          name: 'paddingBlockEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Block-end (bottom) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.',
        },
        {
          name: 'isScrollable',
          type: 'boolean',
          description:
            'Enables scrollable overflow (overflow: auto). Matches isScrollable on LayoutContent and LayoutPanel.',
          default: 'false',
        },
        {
          name: 'width',
          type: 'SizeValue',
          description: "Width of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'height',
          type: 'SizeValue',
          description: "Height of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'maxWidth',
          type: 'SizeValue',
          description: "Maximum width of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'minHeight',
          type: 'SizeValue',
          description: "Minimum height of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'hAlign',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
          description: 'Horizontal (main-axis) alignment of items.',
        },
        {
          name: 'vAlign',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description: 'Vertical (cross-axis) alignment of items.',
          default: "'stretch'",
        },
        {
          name: 'justify',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
          description: 'Main-axis alignment alias for hAlign. Mirrors CSS justify-content. When hAlign is also set, hAlign wins.',
        },
        {
          name: 'align',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description: 'Cross-axis alignment alias for vAlign. Mirrors CSS align-items. When vAlign is also set, vAlign wins.',
        },
        {
          name: 'wrap',
          type: "'nowrap' | 'wrap' | 'wrap-reverse'",
          description: 'Flex wrap behavior.',
          default: "'nowrap'",
        },
        {
          name: 'as',
          type: 'ElementType',
          description: 'HTML element to render as the stack container.',
          default: "'div'",
        },
        {
          name: 'children',
          type: 'ReactNode',
          description: 'Stack content.',
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value, not an inline style object like style={{}}.',
        },
        {
          name: 'className',
          type: 'string',
          description: 'Class name added to the stack element, after the component styles.',
        },
        {
          name: 'style',
          type: 'CSSProperties',
          description: 'Inline styles for the stack element. width, height, maxWidth, and minHeight win over the same properties here.',
        },
        {
          name: 'ref',
          type: 'Ref<HTMLElement>',
          description: 'Ref to the rendered stack element.',
        },
      ],    },
    {
      name: 'VStack',
      isHiddenFromOverview: true,
      displayName: 'V Stack',
      description:
        'Vertical stack for arranging items top-to-bottom. Supports polymorphic rendering.',
      playground: {
        defaults: {
          gap: 2,
          children: [
            {__element: 'Card', props: {padding: 3}, children: 'Item 1'},
            {__element: 'Card', props: {padding: 3}, children: 'Item 2'},
            {__element: 'Card', props: {padding: 3}, children: 'Item 3'},
          ],
        },
      },
      props: [
        {
          name: 'gap',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Spacing step (number literal): 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Pass as a JSX number expression e.g. gap={4}, NOT a string like gap="4".',
        },
        {
          name: 'padding',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inner padding on all sides, using the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). Matches the padding prop on Card, LayoutContent, and LayoutPanel. Pass as a JSX number expression e.g. padding={3}.',
        },
        {
          name: 'paddingInline',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inline (horizontal) padding, using the spacing scale. Overrides padding on the inline axis when both are set.',
        },
        {
          name: 'paddingInlineStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inline-start padding, using the spacing scale (left in LTR, right in RTL). Overrides paddingInline and padding on that edge only.',
        },
        {
          name: 'paddingInlineEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Inline-end padding, using the spacing scale (right in LTR, left in RTL). Overrides paddingInline and padding on that edge only.',
        },
        {
          name: 'paddingBlock',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Block (vertical) padding, using the spacing scale. Overrides padding on the block axis when both are set.',
        },
        {
          name: 'paddingBlockStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Block-start (top) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.',
        },
        {
          name: 'paddingBlockEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            'Block-end (bottom) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.',
        },
        {
          name: 'isScrollable',
          type: 'boolean',
          description:
            'Enables scrollable overflow (overflow: auto). Matches isScrollable on LayoutContent and LayoutPanel.',
          default: 'false',
        },
        {
          name: 'width',
          type: 'SizeValue',
          description: "Width of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'height',
          type: 'SizeValue',
          description: "Height of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'maxWidth',
          type: 'SizeValue',
          description: "Maximum width of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'minHeight',
          type: 'SizeValue',
          description: "Minimum height of the stack container. Numbers are treated as pixels, strings are used as-is (e.g., '100%').",
        },
        {
          name: 'hAlign',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description: 'Horizontal (cross-axis) alignment of items.',
          default: "'stretch'",
        },
        {
          name: 'vAlign',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
          description: 'Vertical (main-axis) alignment of items.',
        },
        {
          name: 'justify',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
          description: 'Main-axis alignment alias for vAlign. Mirrors CSS justify-content.',
        },
        {
          name: 'align',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description: 'Cross-axis alignment alias for hAlign. Mirrors CSS align-items.',
        },
        {
          name: 'wrap',
          type: "'nowrap' | 'wrap' | 'wrap-reverse'",
          description: 'Flex wrap behavior.',
          default: "'nowrap'",
        },
        {
          name: 'as',
          type: 'ElementType',
          description: 'HTML element to render as the stack container.',
          default: "'div'",
        },
        {
          name: 'children',
          type: 'ReactNode',
          description: 'Stack content.',
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value, not an inline style object like style={{}}.',
        },
        {
          name: 'className',
          type: 'string',
          description: 'Class name added to the stack element, after the component styles.',
        },
        {
          name: 'style',
          type: 'CSSProperties',
          description: 'Inline styles for the stack element. width, height, maxWidth, and minHeight win over the same properties here.',
        },
        {
          name: 'ref',
          type: 'Ref<HTMLElement>',
          description: 'Ref to the rendered stack element.',
        },
      ],
    },
    {
      name: 'StackItem',
      isHiddenFromOverview: true,
      displayName: 'Stack Item',
      description:
        'Stack item for controlling individual item behavior within a stack. Supports polymorphic rendering.',
      playground: {
        wrapper: {component: 'HStack', props: {gap: 2, width: 300}},
        defaults: {
          size: 'fill',
          children: {__element: 'Card', props: {padding: 3}, children: 'Fills the row'},
        },
      },
      props: [
        {
          name: 'size',
          type: "'static' | 'fill'",
          description:
            'Flex grow behavior: static keeps natural size, fill expands to consume remaining space.',
          default: "'static'",
        },
        {
          name: 'isScrollable',
          type: 'boolean',
          description:
            'Enables scrollable overflow (overflow: auto). StackItem already applies the flex min-height/min-width reset, so <StackItem size="fill" isScrollable> is a complete scroll region. Matches isScrollable on LayoutContent and LayoutPanel. While its content overflows, a div or span item with no role is a group named by aria-label, or by a translated "Content"; a caller role is kept and takes only the aria-label the caller sets; another element keeps its own role.',
          default: 'false',
        },
        {
          name: 'crossAlignSelf',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description:
            'Override the cross-axis alignment for this individual item, ignoring the parent stack alignment.',
        },
        {
          name: 'as',
          type: 'ElementType',
          description: 'HTML element to render as the item wrapper.',
          default: "'div'",
        },
        {
          name: 'children',
          type: 'ReactNode',
          description: 'Item content.',
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value, not an inline style object like style={{}}.',
        },
        {
          name: 'className',
          type: 'string',
          description: 'Class name added to the item element, after the component styles.',
        },
        {
          name: 'style',
          type: 'CSSProperties',
          description: 'Inline styles for the item element.',
        },
        {
          name: 'ref',
          type: 'Ref<HTMLElement>',
          description: 'Ref to the rendered item element.',
        },
      ],
    },
  ],
  usage: {
    anatomy,
    description:
      'Stack arranges items in a row or column with consistent spacing. Use the gap prop to control the space between items.',
    bestPractices: [
      { guidance: true, description: 'Use the gap prop for spacing between items; don\'t add margins manually.' },
      { guidance: true, description: 'Use StackItem with size="fill" to make one item stretch and fill the leftover space.' },
      { guidance: false, description: 'Nest stacks inside stacks; try wrap="wrap" first to let items flow to the next line.' },
      { guidance: false, description: 'Use Stack for a layout of rows and columns together; use Grid for two-dimensional layout.' },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'Stack',
  displayName: 'Stack',
  group: 'Layout',
  theming: {
    targets: [
      {className: 'astryx-stack', visualProps: ['direction', 'gap', 'wrap']},
      {className: 'astryx-stack-item', visualProps: ['size']},
    ],
  },
  components: [
    {
      name: 'HStack',
      isHiddenFromOverview: true,
      displayName: 'H Stack',
      description:
        '水平堆叠组件，沿行内方向排列元素：LTR 中从左到右，RTL 中从右到左。支持多态渲染。',
      props: [
        {
          name: 'gap',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '间距步进（数字字面量）：0、0.5、1、1.5、2、3、4、5、6、8、10。在 JSX 中使用数字表达式 e.g. gap={4}，不要使用字符串 gap="4"。',
        },
        {
          name: 'padding',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '所有方向的内边距，使用间距比例（0、0.5、1、1.5、2、3、4、5、6、8、10）。与 Card、LayoutContent 和 LayoutPanel 的 padding 属性一致。在 JSX 中使用数字表达式 e.g. padding={3}。',
        },
        {
          name: 'paddingInline',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '行内方向（水平）内边距，使用间距比例。两者同时设置时，在行内轴上覆盖 padding。',
        },
        {
          name: 'paddingInlineStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '行内起始边内边距，使用间距比例（LTR 中为左，RTL 中为右）。仅在该边覆盖 paddingInline 和 padding。',
        },
        {
          name: 'paddingInlineEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '行内结束边内边距，使用间距比例（LTR 中为右，RTL 中为左）。仅在该边覆盖 paddingInline 和 padding。',
        },
        {
          name: 'paddingBlock',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '块方向（垂直）内边距，使用间距比例。两者同时设置时，在块轴上覆盖 padding。',
        },
        {
          name: 'paddingBlockStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '块起始边（顶部）内边距，使用间距比例。仅在该边覆盖 paddingBlock 和 padding。',
        },
        {
          name: 'paddingBlockEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '块结束边（底部）内边距，使用间距比例。仅在该边覆盖 paddingBlock 和 padding。',
        },
        {
          name: 'isScrollable',
          type: 'boolean',
          description:
            '启用可滚动溢出（overflow: auto）。与 LayoutContent 和 LayoutPanel 的 isScrollable 一致。',
          default: 'false',
        },
        {
          name: 'width',
          type: 'SizeValue',
          description: '堆叠容器的宽度。数字按像素处理，字符串原样使用（如 \'100%\'）。',
        },
        {
          name: 'height',
          type: 'SizeValue',
          description: '堆叠容器的高度。数字按像素处理，字符串原样使用（如 \'100%\'）。',
        },
        {
          name: 'maxWidth',
          type: 'SizeValue',
          description: '堆叠容器的最大宽度。数字按像素处理，字符串原样使用（如 \'100%\'）。',
        },
        {
          name: 'minHeight',
          type: 'SizeValue',
          description: '堆叠容器的最小高度。数字按像素处理，字符串原样使用（如 \'100%\'）。',
        },
        {
          name: 'hAlign',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
          description: '水平（主轴）对齐方式。',
        },
        {
          name: 'vAlign',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description: '元素的垂直（交叉轴）对齐方式。',
          default: "'stretch'",
        },
        {
          name: 'justify',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
          description: 'hAlign 的别名。对应 CSS justify-content。同时设置 hAlign 时，以 hAlign 为准。',
        },
        {
          name: 'align',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description: 'vAlign 的别名。对应 CSS align-items。同时设置 vAlign 时，以 vAlign 为准。',
        },
        {
          name: 'wrap',
          type: "'nowrap' | 'wrap' | 'wrap-reverse'",
          description: 'Flex 换行行为。',
          default: "'nowrap'",
        },
        {
          name: 'as',
          type: 'ElementType',
          description: '作为堆叠容器渲染的 HTML 元素。',
          default: "'div'",
        },
        {
          name: 'children',
          type: 'ReactNode',
          description: '堆叠内容。',
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            '用于布局自定义的 StyleX 样式（外边距、定位、尺寸）。必须是 stylex.create() 的值，而非内联样式对象如 style={{}}。',
        },
        {name: 'padding', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '四边内边距，取间距刻度（0、0.5、1、1.5、2、3、4、5、6、8、10）。与 Card、LayoutContent 和 LayoutPanel 的 padding 属性一致。以 JSX 数字表达式传入，如 padding={3}。'},
        {name: 'paddingInline', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '行内方向（水平）内边距，取间距刻度。同时设置时，在行内轴上覆盖 padding。'},
        {name: 'paddingInlineStart', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '行内起始边内边距，取间距刻度（LTR 为左，RTL 为右）。只在该边覆盖 paddingInline 和 padding。'},
        {name: 'paddingInlineEnd', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '行内结束边内边距，取间距刻度（LTR 为右，RTL 为左）。只在该边覆盖 paddingInline 和 padding。'},
        {name: 'paddingBlock', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '块方向（垂直）内边距，取间距刻度。同时设置时，在块轴上覆盖 padding。'},
        {name: 'paddingBlockStart', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '块起始边（顶部）内边距，取间距刻度。只在该边覆盖 paddingBlock 和 padding。'},
        {name: 'paddingBlockEnd', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '块结束边（底部）内边距，取间距刻度。只在该边覆盖 paddingBlock 和 padding。'},
        {name: 'isScrollable', type: 'boolean', description: '启用可滚动溢出（overflow: auto）。与 LayoutContent 和 LayoutPanel 的 isScrollable 一致。', default: 'false'},
        {name: 'maxWidth', type: 'SizeValue', description: "堆叠容器的最大宽度。数字按像素处理，字符串原样使用（如 '100%'）。"},
        {name: 'minHeight', type: 'SizeValue', description: "堆叠容器的最小高度。数字按像素处理，字符串原样使用（如 '100%'）。"},
      ],
    },
    {
      name: 'VStack',
      isHiddenFromOverview: true,
      displayName: 'V Stack',
      description:
        '垂直堆叠组件，将元素从上到下排列。支持多态渲染。',
      props: [
        {
          name: 'gap',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '间距步进（数字字面量）：0、0.5、1、1.5、2、3、4、5、6、8、10。在 JSX 中使用数字表达式 e.g. gap={4}，不要使用字符串 gap="4"。',
        },
        {
          name: 'padding',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '所有方向的内边距，使用间距比例（0、0.5、1、1.5、2、3、4、5、6、8、10）。与 Card、LayoutContent 和 LayoutPanel 的 padding 属性一致。在 JSX 中使用数字表达式 e.g. padding={3}。',
        },
        {
          name: 'paddingInline',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '行内方向（水平）内边距，使用间距比例。两者同时设置时，在行内轴上覆盖 padding。',
        },
        {
          name: 'paddingInlineStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '行内起始边内边距，使用间距比例（LTR 中为左，RTL 中为右）。仅在该边覆盖 paddingInline 和 padding。',
        },
        {
          name: 'paddingInlineEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '行内结束边内边距，使用间距比例（LTR 中为右，RTL 中为左）。仅在该边覆盖 paddingInline 和 padding。',
        },
        {
          name: 'paddingBlock',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '块方向（垂直）内边距，使用间距比例。两者同时设置时，在块轴上覆盖 padding。',
        },
        {
          name: 'paddingBlockStart',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '块起始边（顶部）内边距，使用间距比例。仅在该边覆盖 paddingBlock 和 padding。',
        },
        {
          name: 'paddingBlockEnd',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description:
            '块结束边（底部）内边距，使用间距比例。仅在该边覆盖 paddingBlock 和 padding。',
        },
        {
          name: 'isScrollable',
          type: 'boolean',
          description:
            '启用可滚动溢出（overflow: auto）。与 LayoutContent 和 LayoutPanel 的 isScrollable 一致。',
          default: 'false',
        },
        {
          name: 'width',
          type: 'SizeValue',
          description: '堆叠容器的宽度。数字按像素处理，字符串原样使用（如 \'100%\'）。',
        },
        {
          name: 'height',
          type: 'SizeValue',
          description: '堆叠容器的高度。数字按像素处理，字符串原样使用（如 \'100%\'）。',
        },
        {
          name: 'maxWidth',
          type: 'SizeValue',
          description: '堆叠容器的最大宽度。数字按像素处理，字符串原样使用（如 \'100%\'）。',
        },
        {
          name: 'minHeight',
          type: 'SizeValue',
          description: '堆叠容器的最小高度。数字按像素处理，字符串原样使用（如 \'100%\'）。',
        },
        {
          name: 'hAlign',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description: '元素的水平（交叉轴）对齐方式。',
          default: "'stretch'",
        },
        {
          name: 'vAlign',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
          description: '垂直（主轴）对齐方式。',
        },
        {
          name: 'justify',
          type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'",
          description: 'vAlign 的别名。对应 CSS justify-content。',
        },
        {
          name: 'align',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description: 'hAlign 的别名。对应 CSS align-items。',
        },
        {
          name: 'wrap',
          type: "'nowrap' | 'wrap' | 'wrap-reverse'",
          description: 'Flex 换行行为。',
          default: "'nowrap'",
        },
        {
          name: 'as',
          type: 'ElementType',
          description: '作为堆叠容器渲染的 HTML 元素。',
          default: "'div'",
        },
        {
          name: 'children',
          type: 'ReactNode',
          description: '堆叠内容。',
        },
        {name: 'padding', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '四边内边距，取间距刻度（0、0.5、1、1.5、2、3、4、5、6、8、10）。与 Card、LayoutContent 和 LayoutPanel 的 padding 属性一致。以 JSX 数字表达式传入，如 padding={3}。'},
        {name: 'paddingInline', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '行内方向（水平）内边距，取间距刻度。同时设置时，在行内轴上覆盖 padding。'},
        {name: 'paddingInlineStart', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '行内起始边内边距，取间距刻度（LTR 为左，RTL 为右）。只在该边覆盖 paddingInline 和 padding。'},
        {name: 'paddingInlineEnd', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '行内结束边内边距，取间距刻度（LTR 为右，RTL 为左）。只在该边覆盖 paddingInline 和 padding。'},
        {name: 'paddingBlock', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '块方向（垂直）内边距，取间距刻度。同时设置时，在块轴上覆盖 padding。'},
        {name: 'paddingBlockStart', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '块起始边（顶部）内边距，取间距刻度。只在该边覆盖 paddingBlock 和 padding。'},
        {name: 'paddingBlockEnd', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '块结束边（底部）内边距，取间距刻度。只在该边覆盖 paddingBlock 和 padding。'},
        {name: 'isScrollable', type: 'boolean', description: '启用可滚动溢出（overflow: auto）。与 LayoutContent 和 LayoutPanel 的 isScrollable 一致。', default: 'false'},
        {name: 'maxWidth', type: 'SizeValue', description: "堆叠容器的最大宽度。数字按像素处理，字符串原样使用（如 '100%'）。"},
        {name: 'minHeight', type: 'SizeValue', description: "堆叠容器的最小高度。数字按像素处理，字符串原样使用（如 '100%'）。"},
      ],
    },
    {
      name: 'StackItem',
      isHiddenFromOverview: true,
      displayName: 'Stack Item',
      description:
        '堆叠子元素，用于控制堆叠中单个元素的行为。支持多态渲染。',
      props: [
        {
          name: 'size',
          type: "'static' | 'fill'",
          description:
            'Flex 增长行为：static 保持自然尺寸，fill 扩展以占据剩余空间。',
          default: "'static'",
        },
        {
          name: 'isScrollable',
          type: 'boolean',
          description:
            '启用可滚动溢出（overflow: auto）。StackItem 已将 flex 项的 min-height/min-width 重置为 0，因此 <StackItem size="fill" isScrollable> 就是一个完整的滚动区域。与 LayoutContent 和 LayoutPanel 的 isScrollable 一致。内容溢出时，未设置 role 的 div 或 span 元素会成为一个分组（group），以 aria-label 命名，未设置时使用翻译后的 "Content"；调用方设置的 role 会保留，且只使用调用方的 aria-label；其他元素保留自己的角色。',
          default: 'false',
        },
        {
          name: 'crossAlignSelf',
          type: "'start' | 'center' | 'end' | 'stretch'",
          description:
            '覆盖此元素的交叉轴对齐方式，忽略父堆叠的对齐设置。',
        },
        {
          name: 'as',
          type: 'ElementType',
          description: '作为子元素包装器渲染的 HTML 元素。',
          default: "'div'",
        },
        {
          name: 'children',
          type: 'ReactNode',
          description: '子元素内容。',
        },
      ],
    },
    {
      name: 'Stack',
      displayName: 'Stack',
      description:
        '统一的堆叠布局组件，用 direction 属性设置方向。direction="horizontal" 沿行内方向排列（LTR 中从左到右，RTL 中从右到左），direction="vertical"（默认）从上到下排列。HStack 和 VStack 是预先配置好的便捷封装。',
      props: [
        {name: 'direction', type: "'horizontal' | 'vertical'", description: "堆叠布局的方向。'horizontal' 沿行内方向排列（LTR 中从左到右，RTL 中从右到左，同 HStack），'vertical' 从上到下排列（同 VStack）。注意：取值是 'horizontal'，不是 'row'。", default: "'vertical'"},
        {name: 'gap', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '间距刻度（数字字面量）：0、0.5、1、1.5、2、3、4、5、6、8、10。以 JSX 数字表达式传入，如 gap={4}，不要写成字符串 gap="4"。'},
        {name: 'padding', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '四边内边距，取间距刻度。以 JSX 数字表达式传入，如 padding={3}。'},
        {name: 'paddingInline', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '行内方向（水平）内边距。同时设置时，在行内轴上覆盖 padding。'},
        {name: 'paddingInlineStart', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '行内起始边内边距，取间距刻度（LTR 为左，RTL 为右）。只在该边覆盖 paddingInline 和 padding。'},
        {name: 'paddingInlineEnd', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '行内结束边内边距，取间距刻度（LTR 为右，RTL 为左）。只在该边覆盖 paddingInline 和 padding。'},
        {name: 'paddingBlock', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '块方向（垂直）内边距。同时设置时，在块轴上覆盖 padding。'},
        {name: 'paddingBlockStart', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '块起始边（顶部）内边距，取间距刻度。只在该边覆盖 paddingBlock 和 padding。'},
        {name: 'paddingBlockEnd', type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10', description: '块结束边（底部）内边距，取间距刻度。只在该边覆盖 paddingBlock 和 padding。'},
        {name: 'isScrollable', type: 'boolean', description: '启用可滚动溢出（overflow: auto）。', default: 'false'},
        {name: 'width', type: 'SizeValue', description: "堆叠容器的宽度。数字按像素处理，字符串原样使用（如 '100%'）。"},
        {name: 'height', type: 'SizeValue', description: "堆叠容器的高度。数字按像素处理，字符串原样使用（如 '100%'）。"},
        {name: 'maxWidth', type: 'SizeValue', description: '堆叠容器的最大宽度。'},
        {name: 'minHeight', type: 'SizeValue', description: '堆叠容器的最小高度。'},
        {name: 'hAlign', type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch'", description: "水平对齐。direction='horizontal' 时为主轴（justify-content）；direction='vertical' 时为交叉轴（align-items）。"},
        {name: 'vAlign', type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly' | 'stretch'", description: "垂直对齐。direction='horizontal' 时为交叉轴（align-items）；direction='vertical' 时为主轴（justify-content）。"},
        {name: 'justify', type: "'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'", description: "主轴对齐的别名，解析为 hAlign（水平）或 vAlign（垂直）。注意：使用 'between'，不是 'space-between'。"},
        {name: 'align', type: "'start' | 'center' | 'end' | 'stretch'", description: '交叉轴对齐的别名，对应 CSS align-items。'},
        {name: 'wrap', type: "'nowrap' | 'wrap' | 'wrap-reverse'", description: 'flex 换行行为。', default: "'nowrap'"},
        {name: 'as', type: 'ElementType', description: '堆叠容器渲染成的 HTML 元素。', default: "'div'"},
        {name: 'children', type: 'ReactNode', description: '堆叠内容。'},
      ],
    },
  ],
  usage: {
    anatomy,
    description:
      'Stack arranges items in a row or column with consistent spacing. Use the gap prop to control the space between items.',
    bestPractices: [
      { guidance: true, description: 'Use the gap prop for spacing between items; don\'t add margins manually.' },
      { guidance: true, description: 'Use StackItem with size="fill" to make one item stretch and fill the leftover space.' },
      { guidance: false, description: 'Nest stacks inside stacks; try wrap="wrap" first to let items flow to the next line.' },
      { guidance: false, description: 'Use Stack for a layout of rows and columns together; use Grid for two-dimensional layout.' },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description: 'Stack layout primitives for horizontal/vertical sequences using flexbox w/ themed spacing tokens.',
  usage: {
    anatomy,
    description:
      'Stack arranges items in a row or column with consistent spacing. Use the gap prop to control the space between items.',
    bestPractices: [
      { guidance: true, description: 'Use the gap prop for spacing between items; don\'t add margins manually.' },
      { guidance: true, description: 'Use StackItem with size="fill" to make one item stretch and fill the leftover space.' },
      { guidance: false, description: 'Nest stacks inside stacks; try wrap="wrap" first to let items flow to the next line.' },
      { guidance: false, description: 'Use Stack for a layout of rows and columns together; use Grid for two-dimensional layout.' },
    ],
  },
  components: [
    {
      name: 'HStack',
      isHiddenFromOverview: true,
      displayName: 'H Stack',
      description: 'Horizontal stack; inline direction (left to right in LTR, right to left in RTL), polymorphic rendering.',
      propDescriptions: {
        gap: 'Number literal spacing step: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Use gap={4} not gap="4".',
        padding: 'Inner padding, all sides; spacing scale 0–10 as a number (padding={3}).',
        paddingInline: 'Inline (horizontal) padding; overrides padding on that axis.',
        paddingInlineStart: 'Inline-start padding (left in LTR); overrides paddingInline and padding on that edge.',
        paddingInlineEnd: 'Inline-end padding (right in LTR); overrides paddingInline and padding on that edge.',
        paddingBlock: 'Block (vertical) padding; overrides padding on that axis.',
        paddingBlockStart: 'Block-start (top) padding; overrides paddingBlock and padding on that edge.',
        paddingBlockEnd: 'Block-end (bottom) padding; overrides paddingBlock and padding on that edge.',
        isScrollable: 'overflow:auto when true; as on LayoutContent and LayoutPanel.',
        width: "Width of container. Numbers=pixels, strings=as-is (e.g. '100%').",
        height: "Height of container. Numbers=pixels, strings=as-is (e.g. '100%').",
        maxWidth: "Max width. Numbers=pixels, strings=as-is (e.g. '100%').",
        minHeight: "Min height. Numbers=pixels, strings=as-is (e.g. '100%').",
        hAlign: 'Horizontal (main-axis) alignment.',
        vAlign: 'Vertical (cross-axis) alignment.',
        justify: 'Main-axis alignment alias for hAlign. Mirrors CSS justify-content. An explicit hAlign wins.',
        align: 'Cross-axis alignment alias for vAlign. Mirrors CSS align-items. An explicit vAlign wins.',
        wrap: 'Flex wrap behavior.',
        as: 'HTML element to render as container.',
        children: 'Stack content.',
        xstyle: 'StyleX layout styles; must be stylex.create() value.',
        padding: 'padding on all sides, spacing scale (0-10); same as Card/LayoutContent/LayoutPanel padding; e.g. padding={3}',
        paddingInline: 'inline (horizontal) padding, spacing scale; overrides padding on that axis',
        paddingInlineStart: 'inline-start padding (left in LTR, right in RTL); overrides paddingInline/padding on that edge',
        paddingInlineEnd: 'inline-end padding (right in LTR, left in RTL); overrides paddingInline/padding on that edge',
        paddingBlock: 'block (vertical) padding, spacing scale; overrides padding on that axis',
        paddingBlockStart: 'block-start (top) padding; overrides paddingBlock/padding on that edge',
        paddingBlockEnd: 'block-end (bottom) padding; overrides paddingBlock/padding on that edge',
        isScrollable: 'scrollable overflow (overflow: auto); same as LayoutContent/LayoutPanel isScrollable',
        maxWidth: 'max width; number=px, string as-is',
        minHeight: 'min height; number=px, string as-is',
      },
    },
    {
      name: 'VStack',
      isHiddenFromOverview: true,
      displayName: 'V Stack',
      description: 'Vertical stack; top-to-bottom, polymorphic rendering.',
      propDescriptions: {
        gap: 'Number literal spacing step: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Use gap={4} not gap="4".',
        padding: 'Inner padding, all sides; spacing scale 0–10 as a number (padding={3}).',
        paddingInline: 'Inline (horizontal) padding; overrides padding on that axis.',
        paddingInlineStart: 'Inline-start padding (left in LTR); overrides paddingInline and padding on that edge.',
        paddingInlineEnd: 'Inline-end padding (right in LTR); overrides paddingInline and padding on that edge.',
        paddingBlock: 'Block (vertical) padding; overrides padding on that axis.',
        paddingBlockStart: 'Block-start (top) padding; overrides paddingBlock and padding on that edge.',
        paddingBlockEnd: 'Block-end (bottom) padding; overrides paddingBlock and padding on that edge.',
        isScrollable: 'overflow:auto when true; as on LayoutContent and LayoutPanel.',
        width: "Width of container. Numbers=pixels, strings=as-is (e.g. '100%').",
        height: "Height of container. Numbers=pixels, strings=as-is (e.g. '100%').",
        maxWidth: "Max width. Numbers=pixels, strings=as-is (e.g. '100%').",
        minHeight: "Min height. Numbers=pixels, strings=as-is (e.g. '100%').",
        hAlign: 'Horizontal (cross-axis) alignment.',
        vAlign: 'Vertical (main-axis) alignment.',
        justify: 'Main-axis alignment alias for vAlign. Mirrors CSS justify-content.',
        align: 'Cross-axis alignment alias for hAlign. Mirrors CSS align-items.',
        wrap: 'Flex wrap behavior.',
        as: 'HTML element to render as container.',
        children: 'Stack content.',
        padding: 'padding on all sides, spacing scale (0-10); same as Card/LayoutContent/LayoutPanel padding; e.g. padding={3}',
        paddingInline: 'inline (horizontal) padding, spacing scale; overrides padding on that axis',
        paddingInlineStart: 'inline-start padding (left in LTR, right in RTL); overrides paddingInline/padding on that edge',
        paddingInlineEnd: 'inline-end padding (right in LTR, left in RTL); overrides paddingInline/padding on that edge',
        paddingBlock: 'block (vertical) padding, spacing scale; overrides padding on that axis',
        paddingBlockStart: 'block-start (top) padding; overrides paddingBlock/padding on that edge',
        paddingBlockEnd: 'block-end (bottom) padding; overrides paddingBlock/padding on that edge',
        isScrollable: 'scrollable overflow (overflow: auto); same as LayoutContent/LayoutPanel isScrollable',
        maxWidth: 'max width; number=px, string as-is',
        minHeight: 'min height; number=px, string as-is',
      },
    },
    {
      name: 'StackItem',
      isHiddenFromOverview: true,
      displayName: 'Stack Item',
      description: 'Controls individual item behavior in stack; polymorphic rendering.',
      propDescriptions: {
        size: 'Flex grow: static=natural size, fill=expand to remaining space.',
        isScrollable:
          'overflow:auto; with the min-size reset, size="fill" isScrollable is a full scroll region. An overflowing div/span item with no role is a group named by aria-label or a translated "Content"; a caller role keeps only the caller aria-label.',
        crossAlignSelf: 'Override cross-axis alignment for this item, ignoring parent.',
        as: 'HTML element to render as wrapper.',
        children: 'Item content.',
      },
    },
    {
      name: 'Stack',
      description:
        'unified stack w/ direction prop: horizontal = inline axis (LTR left to right, RTL right to left), vertical (default) = top to bottom; HStack/VStack are preset wrappers',
      propDescriptions: {
        direction: "'horizontal' = inline axis (like HStack), 'vertical' = top to bottom (like VStack); value is 'horizontal', not 'row'",
        gap: 'Number literal spacing step: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10. Use gap={4} not gap="4".',
        padding: 'padding on all sides, spacing scale; e.g. padding={3}',
        paddingInline: 'inline (horizontal) padding; overrides padding on that axis',
        paddingInlineStart: 'inline-start padding (left in LTR, right in RTL); overrides paddingInline/padding on that edge',
        paddingInlineEnd: 'inline-end padding (right in LTR, left in RTL); overrides paddingInline/padding on that edge',
        paddingBlock: 'block (vertical) padding; overrides padding on that axis',
        paddingBlockStart: 'block-start (top) padding; overrides paddingBlock/padding on that edge',
        paddingBlockEnd: 'block-end (bottom) padding; overrides paddingBlock/padding on that edge',
        isScrollable: 'scrollable overflow (overflow: auto)',
        width: "Width of container. Numbers=pixels, strings=as-is (e.g. '100%').",
        height: "Height of container. Numbers=pixels, strings=as-is (e.g. '100%').",
        maxWidth: 'max width of the container',
        minHeight: 'min height of the container',
        hAlign: 'horizontal alignment: main axis (justify-content) when horizontal, cross axis (align-items) when vertical',
        vAlign: 'vertical alignment: cross axis (align-items) when horizontal, main axis (justify-content) when vertical',
        justify: "main-axis alias for hAlign/vAlign; use 'between' not 'space-between'",
        align: 'cross-axis alias; mirrors CSS align-items',
        wrap: 'flex wrap',
        as: 'HTML element for the container',
        children: 'stack content',
      },
    },
  ],
};