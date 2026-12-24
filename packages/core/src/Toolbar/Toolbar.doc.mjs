// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Outer chrome',
    required: true,
    description:
      'Section-owned container that supplies the toolbar surface, padding, and selected divider edges.',
  },
  {
    name: 'Toolbar',
    required: true,
    description:
      'Named toolbar row that owns toolbar semantics and the start, optional center, and end layout.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Toolbar',
  displayName: 'Toolbar',
  category: 'Action',
  keywords: ['toolbar', 'nav', 'bar', 'actions', 'buttonbar', 'header', 'footer', 'action-bar', 'control-bar'],
  playground: {
    defaults: {
      label: 'Table actions',
      size: 'sm',
      dividers: ['bottom'],
      startContent: {
        __element: 'TabList',
        props: {value: 'overview'},
        children: [
          {__element: 'Tab', props: {label: 'Overview', value: 'overview'}},
          {__element: 'Tab', props: {label: 'Activity', value: 'activity'}},
        ],
      },
      endContent: [
        {__element: 'Selector', props: {label: 'Status', isLabelHidden: true, placeholder: 'Status', size: 'sm', options: ['Open', 'In progress', 'Done']}},
        {__element: 'Button', props: {label: 'New item', variant: 'primary', size: 'sm'}},
      ],
    },
  },
  theming: {
    targets: [
      {className: 'astryx-toolbar', states: ['size']},
    ],
  },
  components: [
    {
      name: 'Toolbar',
      displayName: 'Toolbar',
      description:
        'General-purpose toolbar container with three content slots and roving tabindex.',
      props: [
        {
          name: 'label',
          type: 'string',
          description: 'Accessible label for the toolbar, applied as aria-label.',
          required: true,
        },
        {
          name: 'startContent',
          type: 'ReactNode',
          description: 'Content aligned to the start (left in LTR).',
          slotElements: [
            {__element: 'Text', props: {type: 'body', weight: 'bold'}, children: 'Title'},
            {__element: 'Button', props: {label: 'Back', variant: 'ghost', size: 'sm'}},
            {__element: 'IconButton', props: {label: 'Filter', icon: {__element: 'Icon', props: {icon: 'check', size: 'sm'}}, variant: 'ghost', size: 'sm'}},
            {
              __element: 'TabList',
              props: {value: 'overview'},
              children: [
                {__element: 'Tab', props: {label: 'Overview', value: 'overview'}},
                {__element: 'Tab', props: {label: 'Activity', value: 'activity'}},
              ],
            },
            {
              __element: 'SegmentedControl',
              props: {label: 'View', value: 'list'},
              children: [
                {__element: 'SegmentedControlItem', props: {label: 'List', value: 'list'}},
                {__element: 'SegmentedControlItem', props: {label: 'Grid', value: 'grid'}},
              ],
            },
            {__element: 'Selector', props: {label: 'Status', isLabelHidden: true, placeholder: 'Status', size: 'sm', options: ['Open', 'In progress', 'Done']}},
          ],
        },
        {
          name: 'centerContent',
          type: 'ReactNode',
          description:
            'Centered content. Switches to the three-lane layout: centered while each side lane fits in half of the width it leaves, and the row wraps when the lanes do not fit.',
          slotElements: [
            {__element: 'Text', props: {type: 'body', weight: 'bold'}, children: 'Center'},
            {
              __element: 'SegmentedControl',
              props: {label: 'View', value: 'list'},
              children: [
                {__element: 'SegmentedControlItem', props: {label: 'List', value: 'list'}},
                {__element: 'SegmentedControlItem', props: {label: 'Grid', value: 'grid'}},
              ],
            },
            {
              __element: 'TabList',
              props: {value: 'overview'},
              children: [
                {__element: 'Tab', props: {label: 'Overview', value: 'overview'}},
                {__element: 'Tab', props: {label: 'Activity', value: 'activity'}},
              ],
            },
          ],
        },
        {
          name: 'endContent',
          type: 'ReactNode',
          description: 'Content aligned to the end (right in LTR).',
          slotElements: [
            {__element: 'Button', props: {label: 'Save', variant: 'primary', size: 'sm'}},
            {__element: 'IconButton', props: {label: 'More', icon: {__element: 'Icon', props: {icon: 'chevronDown', size: 'sm'}}, variant: 'ghost', size: 'sm'}},
            {__element: 'Selector', props: {label: 'Sort', isLabelHidden: true, placeholder: 'Sort by', size: 'sm', options: ['Newest', 'Oldest', 'A–Z']}},
            {__element: 'Badge', props: {label: '3'}},
          ],
        },
        {
          name: 'size',
          type: "'sm' | 'md' | 'lg'",
          description:
            'Default size for child controls that read SizeContext, such as Button, IconButton, TextInput, TabList and Selector. Others, such as ToggleButton, ToggleButtonGroup, ComplexSelector, Pagination, Switch and CheckboxInput, keep their own default; set their size explicitly. The toolbar\'s own minimum height and block padding are the same at every size.',
          default: "'md'",
        },
        {
          name: 'gap',
          type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
          description: 'Gap between items within each slot.',
          default: '1',
        },
        {
          name: 'orientation',
          type: "'horizontal' | 'vertical'",
          description:
            'Layout and keyboard direction. horizontal uses Left/Right arrows. vertical uses Up/Down arrows and stacks the slots in a column; with centerContent the three lanes stay side by side and stretch across the cross axis.',
          default: "'horizontal'",
        },
        {
          name: 'variant',
          type: 'SectionVariant',
          description: 'Visual variant passed to Section.',
          default: "'transparent'",
        },
        {
          name: 'dividers',
          type: "Array<'top' | 'bottom' | 'start' | 'end'>",
          description: 'Borders/dividers rendered around the toolbar.',
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            'StyleX styles for layout customization. Must be a stylex.create() value.',
        },
      ],    },
  ],
  usage: {
    anatomy,
    description:
      'Toolbar is a horizontal bar with left, center, and right areas. Use it for contextual actions within a content area (above a table, inside a card, or in a panel), not as a page-level header. Set the size once on the toolbar and the controls that read the surrounding size, such as Button, IconButton, TextInput, TabList and Selector, match automatically; other controls, such as ToggleButton and ComplexSelector, need their own size prop.',
    accessibility: [
      {
        name: 'Keyboard',
        category: 'Keyboard',
        description:
          'The toolbar\'s buttons, inputs, links and elements with a tabindex share one Tab stop; a textarea, native select or contenteditable region without a tabindex keeps its own Tab stop, and arrow keys skip it. Arrow keys move between the shared controls and wrap at the ends; Left and Right swap in right-to-left layouts. Home and End jump to the first and last control. Arrow keys do not move focus out of a text input while its caret is mid-text or text is selected, and there Home and End move focus only when the caret is already at the matching edge. An email or number input, and a contenteditable region that holds text, keep every arrow, Home and End key, so focus never leaves them by arrow key. On first keyboard focus a short arrow-key hint shows until the first arrow key, Escape or focus leaving the toolbar.',
      },
    ],
    bestPractices: [
      {guidance: true, description: 'Put secondary actions like "Back" on the left, and primary actions like "Save" on the right.'},
      {guidance: true, description: 'Make temporary toolbars like bulk selection visually distinct so users can tell they\'re contextual, for example with a background color or border.'},
      {guidance: true, description: 'Visually separate the toolbar from the content below it, with a divider, a background variant, or both.'},
      {guidance: true, description: 'Use Toolbar as a card header when the header has interactive actions like filter or add; it gives you slot layout, keyboard navigation, and size cascading. If the header is just a title with no actions, a LayoutHeader or Section is enough.'},
      {guidance: false, description: 'Put too many actions in one toolbar; move less common items into a MoreMenu.'},
      {guidance: false, description: 'Set size on individual child buttons; set it once on the toolbar and it cascades to the controls that read the surrounding size. Give other controls, such as ToggleButton, ToggleButtonGroup, ComplexSelector and Pagination, the same size prop as the toolbar (Pagination goes up to md).'},
      {guidance: false, description: 'Use Toolbar for app-wide navigation like main menu links or sign out; use TopNav or LayoutHeader for that.'},
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  components: [
    {
      name: 'Toolbar',
      displayName: 'Toolbar',
      description: '通用工具栏容器，提供三个内容插槽和循环 Tab。',
      propDescriptions: {
        label: '工具栏的无障碍标签，作为 aria-label 应用。',
        startContent: '起始内容（LTR 中靠左对齐）。',
        centerContent: '居中内容。切换为三栏布局：两侧各栏都能放进中间栏剩余宽度的一半时居中；各栏放不下时换行。',
        endContent: '结束内容（LTR 中靠右对齐）。',
        size: '读取 SizeContext 的子控件（如 Button、IconButton、TextInput、TabList 和 Selector）会以此尺寸作为默认值。ToggleButton、ToggleButtonGroup、ComplexSelector、Pagination、Switch 和 CheckboxInput 等控件保持自身默认值，请显式设置其 size。工具栏自身的最小高度和块向内边距在所有尺寸下相同。',
        gap: '插槽内项目间距。',
        orientation: '布局和键盘方向。horizontal 使用左右方向键。vertical 使用上下方向键，并将插槽纵向堆叠；设置 centerContent 时三栏仍并排，并在交叉轴上拉伸。',
        variant: '传递给 Section 的视觉变体。',
        xstyle: '用于布局自定义的 StyleX 样式。必须是 stylex.create() 的值。',
        dividers: '在工具栏周围渲染的边框/分隔线。',
      },
    },
  ],
  usage: {
    anatomy,
    description:
      'Toolbar is a horizontal bar with left, center, and right areas. Use it for contextual actions within a content area (above a table, inside a card, or in a panel), not as a page-level header. Set the size once on the toolbar and the controls that read the surrounding size, such as Button, IconButton, TextInput, TabList and Selector, match automatically; other controls, such as ToggleButton and ComplexSelector, need their own size prop.',
    accessibility: [
      {
        name: '键盘',
        category: 'Keyboard',
        description:
          '工具栏中的按钮、输入框、链接和带有 tabindex 的元素共用一个 Tab 停靠点；没有 tabindex 的 textarea、原生 select 或 contenteditable 区域保留自己的 Tab 停靠点，方向键会跳过它们。方向键在共用停靠点的控件之间移动，到两端时循环；在从右到左布局中左右方向键互换。Home 和 End 跳到第一个和最后一个控件。当文本输入框中的光标位于文本中间或有文本被选中时，方向键不会把焦点移出该输入框；在输入框中，只有光标已在相应边缘时 Home 和 End 才会移动焦点。email 或 number 输入框，以及包含文本的 contenteditable 区域，会保留所有方向键、Home 和 End，焦点不会通过方向键离开它们。首次通过键盘获得焦点时会显示简短的方向键提示，直到按下第一个方向键、按 Escape 或焦点离开工具栏。',
      },
    ],
    bestPractices: [
      {guidance: true, description: 'Put secondary actions like "Back" on the left, and primary actions like "Save" on the right.'},
      {guidance: true, description: 'Make temporary toolbars like bulk selection visually distinct so users can tell they\'re contextual, for example with a background color or border.'},
      {guidance: true, description: 'Visually separate the toolbar from the content below it, with a divider, a background variant, or both.'},
      {guidance: true, description: 'Use Toolbar as a card header when the header has interactive actions like filter or add; it gives you slot layout, keyboard navigation, and size cascading. If the header is just a title with no actions, a LayoutHeader or Section is enough.'},
      {guidance: false, description: 'Put too many actions in one toolbar; move less common items into a MoreMenu.'},
      {guidance: false, description: 'Set size on individual child buttons; set it once on the toolbar and it cascades to the controls that read the surrounding size. Give other controls, such as ToggleButton, ToggleButtonGroup, ComplexSelector and Pagination, the same size prop as the toolbar (Pagination goes up to md).'},
      {guidance: false, description: 'Use Toolbar for app-wide navigation like main menu links or sign out; use TopNav or LayoutHeader for that.'},
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description: 'Horizontal bar w/ left, center, right areas. For contextual actions in content, not page headers. Size cascades to children that read SizeContext (not e.g. ToggleButton, ComplexSelector, Pagination).',
  usage: {
    anatomy,
    description:
      'Horizontal bar w/ left, optional center, right. For contextual actions within content (tables, cards, panels), not page-level headers. Size cascades to children that read SizeContext (not e.g. ToggleButton, ComplexSelector, Pagination).',
    accessibility: [
      {
        name: 'Keyboard',
        category: 'Keyboard',
        description:
          'Buttons/inputs/links/[tabindex] elements share one Tab stop (textarea, native select, contenteditable w/o tabindex keep their own; arrows skip them); arrows move between controls + wrap (Left/Right swap in RTL); Home/End jump to ends; arrows do not leave a text input while its caret is mid-text or text is selected, and Home/End leave it only from the matching edge; email/number inputs and a contenteditable holding text keep all arrow/Home/End keys; brief arrow-key hint on first keyboard focus.',
      },
    ],
    bestPractices: [
      {guidance: true, description: 'Secondary actions (Back) left, primary actions (Save) right.'},
      {guidance: true, description: 'Make temporary toolbars (bulk selection) visually distinct, e.g. background color or border.'},
      {guidance: true, description: 'Separate toolbar from content: divider, background variant, or both.'},
      {guidance: true, description: 'Use Toolbar as card header when it has actions (filter, add). Just a title? Use LayoutHeader/Section.'},
      {guidance: false, description: 'Overload with actions; use MoreMenu for overflow.'},
      {guidance: false, description: 'Set size on child buttons; set once on toolbar, it cascades to SizeContext readers (set it on e.g. ToggleButton, ComplexSelector, Pagination).'},
      {guidance: false, description: 'Use for app-wide nav (menu links, sign out); use TopNav/LayoutHeader.'},
    ],
  },
  components: [
    {
      name: 'Toolbar',
      displayName: 'Toolbar',
      description: 'Toolbar container w/ 3 content slots + roving tabindex.',
      propDescriptions: {
        label: 'A11y label, aria-label on toolbar.',
        startContent: 'Start-aligned content.',
        centerContent: 'Centered content; three lanes, wraps when they do not fit.',
        endContent: 'End-aligned content.',
        size: 'Default size for children that read SizeContext (not e.g. ToggleButton, ToggleButtonGroup, ComplexSelector, Pagination, Switch, CheckboxInput); toolbar min-height + padding same at every size.',
        gap: 'Gap between slot items.',
        orientation: 'Layout + keyboard direction: vertical stacks slots in a column (centerContent lanes stay side by side, stretched) + Up/Down; horizontal Left/Right.',
        variant: 'Visual variant for Section.',
        xstyle: 'StyleX layout styles. Must be stylex.create() value.',
        dividers: 'borders/dividers around the toolbar',
      },
    },
  ],
};
