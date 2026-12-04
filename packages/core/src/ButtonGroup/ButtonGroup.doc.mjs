// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ButtonGroup',
  displayName: 'Button Group',
  group: 'Button',
  category: 'Action',
  keywords: [
    'button-group',
    'connected',
    'split',
    'toolbar',
    'actions',
    'grouped',
    'buttons',
  ],
  playground: {
    defaults: {
      label: 'Actions',
      children: [
        {__element: 'Button', props: {label: 'Copy', variant: 'secondary'}},
        {__element: 'Button', props: {label: 'Paste', variant: 'secondary'}},
        {__element: 'Button', props: {label: 'Delete', variant: 'secondary'}},
      ],
    },
  },
  theming: {
    targets: [
      {
        className: 'astryx-button-group',
        visualProps: ['size', 'orientation', 'elevation'],
      },
    ],
  },
  components: [
    {
      name: 'ButtonGroup',
      displayName: 'Button Group',
      description:
        "Groups multiple buttons together with connected styling: shared borders, proper border-radius handling (only on outer edges), and horizontal or vertical orientation. Under the touch presentation a press tracks like a menu: press a button and slide across the others, and the highlight follows. The button you lift on runs, and lifting outside the group runs nothing. A mouse press acts as a native button's. With a finger, each button's target grows toward 44 px, without the buttons growing: half the gap between buttons, and the end buttons keep their room outward. A visible box of another control under the finger, inside the same container as the group, wins, unless that control holds the group or the browser does not hit-test it (one styled `pointer-events: none`, one in an `inert` subtree, or one inside a shadow root or an iframe). A menu trigger in the group keeps its own opening.",
      props: [
        {
          name: 'children',
          type: 'ReactNode',
          description: 'Button or IconButton children.',
          required: true,
          slotElements: [{__element: 'Button', props: {label: 'Action'}}],
        },
        {
          name: 'label',
          type: 'string',
          description: 'Accessible label for the group (aria-label).',
          required: true,
        },
        {
          name: 'orientation',
          type: "'horizontal' | 'vertical'",
          description: 'Layout direction of the button group.',
          default: "'horizontal'",
        },
        {
          name: 'size',
          type: "'sm' | 'md' | 'lg'",
          description:
            'Default size for buttons in the group. Individual buttons can override.',
          default: "'md'",
        },
        {
          name: 'isDisabled',
          type: 'boolean',
          description: 'Whether all buttons in the group are disabled.',
          default: 'false',
        },
        {
          name: 'elevation',
          type: "'none' | 'low' | 'med' | 'high'",
          description:
            'Resting shadow depth for the whole group. The connected buttons share one surface, so the shadow lifts them as a unit. Use for a group that floats above content.',
          default: "'none'",
        },
        {
          name: 'ref',
          type: 'React.Ref<HTMLDivElement>',
          description: 'Ref forwarded to the root element.',
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            'StyleX styles for layout customization. Must be a stylex.create() value.',
        },
        {
          name: 'data-testid',
          type: 'string',
          description: 'Test selector for automated testing frameworks.',
        },
      ],
    },
  ],
  usage: {
    description:
      'ButtonGroup joins related actions into a single connected control. Use it when multiple buttons represent related choices or operations that belong together visually, like copy/cut/paste, or undo/redo.',
    accessibility: [
      {
        name: 'Text label',
        category: 'Color contrast',
        criterion: '1.4.3 Contrast (Minimum)',
        requirement: '4.5:1',
        states: ['Rest', 'Hover', 'Pointer down'],
        description:
          'Text in each button must have at least 4.5:1 contrast with its background in every state. For Hover and Pointer down, measure the final background after the overlay is applied.',
      },
      {
        name: 'Essential icon or spinner arc',
        category: 'Color contrast',
        criterion: '1.4.11 Non-text Contrast',
        requirement: '3:1',
        states: ['Icon only', 'Loading'],
        description:
          'An icon used instead of text must have at least 3:1 contrast with the button background. The moving spinner arc must also meet 3:1. An icon beside a visible label does not need its own check.',
      },
      {
        name: 'Visible control boundary',
        category: 'Color contrast',
        criterion: '1.4.11 Non-text Contrast',
        requirement: '3:1 if needed',
        states: ['Rest'],
        description:
          'Some groups need a divider or edge to show each button. That divider or edge must have at least 3:1 contrast.',
      },
      {
        name: 'Keyboard focus indicator',
        category: 'Color contrast',
        criterion: '1.4.11 Non-text Contrast',
        requirement: '3:1',
        states: ['Focus visible'],
        description:
          'The focus outline must have at least 3:1 contrast with the area around it.',
      },
      {
        name: 'Disabled appearance',
        category: 'Color contrast',
        criterion: '1.4.3 and 1.4.11 exceptions',
        requirement: 'Not required',
        states: ['Disabled'],
        description:
          'Disabled controls do not need to meet these contrast ratios.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Group buttons that perform related actions on the same object, like copy, cut, paste on selected text.',
      },
      {
        guidance: true,
        description:
          'Use the same variant for all buttons in a group so they look like a single connected unit.',
      },
      {
        guidance: true,
        description:
          'Keep groups small (2–4 buttons). For more actions, use a Toolbar or DropdownMenu instead.',
      },
      {
        guidance: false,
        description:
          "Don't mix wildly different actions. A Save button next to a Delete button in the same group is confusing.",
      },
      {
        guidance: false,
        description:
          "Don't use ButtonGroup for navigation. Use SegmentedControl or TabList for switching between views.",
      },
      {
        guidance: false,
        description:
          "Don't nest ButtonGroups. If you need multiple groups, place them side by side with a gap.",
      },
      {
        guidance: true,
        description:
          "Name the group for what its buttons act on. The label is the group's accessible name and a screen reader reads it before each member.",
      },
      {
        guidance: true,
        description:
          'Keep the group a single Tab stop. Arrow keys move between members along the orientation, and Home/End jump to the ends. This is the WAI-ARIA APG roving tabindex technique: https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#kbd_roving_tabindex',
      },
      {
        guidance: false,
        description:
          "Don't disable the group to show that an action is in flight. Leave the group enabled and show progress on the button that started the work.",
      },
    ],
    anatomy: [
      {
        name: 'Button',
        required: true,
        description:
          'One or more Button or IconButton children that form the connected group.',
      },
      {
        name: 'Divider',
        required: false,
        description:
          'A thin border between buttons, rendered automatically by the group.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  components: [
    {
      name: 'ButtonGroup',
      displayName: 'Button Group',
      description:
        '将多个按钮组合在一起，带有连接样式：共享边框、正确的圆角处理（仅外边缘），以及水平或垂直方向。在触摸呈现下（主要指针为粗指针时），按下时按钮组像菜单一样跟踪按压：按下一个按钮并滑过其他按钮，高亮随之移动。松开时所在的按钮执行，在组外松开则什么都不执行。鼠标按下与原生按钮相同。使用手指时，每个按钮的触控目标向 44 px 扩展，按钮本身不变大：按钮之间各占间距的一半，两端的按钮保留向外的空间。手指下与本组同一容器内另一个控件的可见框优先，除非该控件包含本组，或浏览器不对其做命中测试（设置了 `pointer-events: none`、位于 `inert` 子树中，或位于 shadow root 或 iframe 内）。组内的菜单触发器保留自己的打开方式。',
      propDescriptions: {
        children: 'Button 或 IconButton 子元素。',
        label: '按钮组的无障碍标签 (aria-label)。',
        orientation: '按钮组的布局方向。',
        size: '组内按钮的默认尺寸。单个按钮可覆盖。',
        isDisabled: '组内所有按钮是否禁用。',
        elevation:
          '整个组的静止阴影深度。连接的按钮共享一个表面，阴影将它们作为整体抬起。',
        ref: '转发到根元素的引用。',
        xstyle: 'StyleX 样式，用于布局自定义。必须是 stylex.create() 的值。',
        'data-testid': '自动化测试的选择器。',
      },
    },
  ],
  usage: {
    description:
      'ButtonGroup 将相关操作连接成一个控件。当多个按钮表示对同一对象的相关操作时使用，如复制/剪切/粘贴，或撤销/重做。',
    bestPractices: [
      {
        guidance: true,
        description:
          '将对同一对象执行相关操作的按钮分组，如对选中文本的复制、剪切、粘贴。',
      },
      {
        guidance: true,
        description: '组内所有按钮使用相同的变体，使其看起来像一个连接的整体。',
      },
      {
        guidance: true,
        description:
          '保持组较小（2-4 个按钮）。更多操作请使用工具栏或下拉菜单。',
      },
      {
        guidance: false,
        description:
          '不要混合差异很大的操作，将保存按钮和删除按钮放在同一组中会令人困惑。',
      },
      {
        guidance: false,
        description:
          '不要使用 ButtonGroup 进行导航，使用 SegmentedControl 或 TabList 切换视图。',
      },
      {
        guidance: false,
        description: '不要嵌套 ButtonGroup。如需多个组，请并排放置并留有间隔。',
      },
      {
        guidance: true,
        description:
          '按钮组的标签应说明这些按钮作用于什么。该标签是按钮组的无障碍名称，屏幕阅读器会在每个成员之前朗读它。',
      },
      {
        guidance: true,
        description:
          '按钮组是单个 Tab 停靠点。方向键沿排列方向在成员间移动焦点，Home/End 跳到首尾，禁用成员会被跳过——即 WAI-ARIA APG 的 roving tabindex 技术。',
      },
      {
        guidance: false,
        description:
          '不要用禁用整个按钮组来表示操作进行中。请保持按钮组可用，并在发起操作的按钮上显示进度。',
      },
    ],
    anatomy: [
      {
        name: '按钮',
        required: true,
        description: '一个或多个 Button 或 IconButton 子元素，形成连接的组。',
      },
      {
        name: '分隔线',
        required: false,
        description: '按钮之间的细边框，由组自动渲染。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'connected button group w/ shared borders, outer-only radius, horizontal/vertical',
  usage: {
    description:
      'ButtonGroup joins related actions into a single connected control. Use for related operations on the same object.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Group related actions on the same object: copy/cut/paste, undo/redo.',
      },
      {
        guidance: true,
        description: 'Same variant for all buttons to look like one unit.',
      },
      {
        guidance: true,
        description:
          'Keep groups small (2–4 buttons). Use Toolbar or DropdownMenu for more.',
      },
      {
        guidance: false,
        description: "Don't mix unrelated actions in one group.",
      },
      {
        guidance: false,
        description:
          "Don't use for navigation. Use SegmentedControl or TabList.",
      },
      {guidance: false, description: "Don't nest ButtonGroups."},
      {
        guidance: true,
        description:
          'Label the group for what its buttons act on; it is the accessible name.',
      },
      {
        guidance: true,
        description:
          'Single Tab stop; arrows move between members, Home/End to ends (APG roving tabindex).',
      },
      {
        guidance: true,
        description:
          "Under the touch presentation a press tracks like a menu: slide across, the lifted button runs, a lift outside runs nothing. A mouse press acts as a native button's. Finger targets grow toward 44 px: half the gap between buttons, the end buttons keep their room outward, and another control's visible box under the finger, inside the same container as the group, wins unless it holds the group or is not hit-tested; a menu trigger keeps its own opening.",
      },
      {
        guidance: false,
        description:
          "Don't disable the group for an in-flight action; show progress on the active button instead.",
      },
    ],
  },
  components: [
    {
      name: 'ButtonGroup',
      displayName: 'Button Group',
      description:
        'connected button group w/ shared borders, outer-only radius',
      propDescriptions: {
        children: 'Button or IconButton children',
        label: 'a11y label (aria-label)',
        orientation: 'layout direction',
        size: 'default btn size; individual btns override',
        isDisabled: 'all btns disabled',
        elevation: 'resting shadow depth for whole group: none|low|med|high',
        xstyle: 'StyleX layout styles; must be stylex.create() value',
        'data-testid': 'test selector',
      },
    },
  ],
};
