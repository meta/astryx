// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Item',
  displayName: 'Item',
  group: 'Item',
  category: 'Table & List',
  isHiddenFromOverview: true,
  keywords: [
    'item',
    'list-item',
    'media-object',
    'row',
    'cell',
    'entity',
    'contact',
    'notification',
    'preview',
  ],
  playground: {
    defaults: {
      label: 'Item label',
      description: 'Supporting text',
    },
  },
  theming: {
    targets: [
      {
        className: 'astryx-item',
        visualProps: ['density', 'align'],
        states: ['highlighted', 'selected', 'disabled'],
      },
      {className: 'astryx-item-swipe-panel', visualProps: ['side']},
      {className: 'astryx-item-swipe-action', visualProps: ['variant']},
    ],
    vars: [
      {
        name: '--_item-label-color',
        description:
          'Color of the label line. Unset by default (the label uses the primary text token); a parent sets it to recolor the label it renders, as the destructive dropdown/context menu item does.',
        default: 'var(--color-text-primary)',
        private: true,
      },
      {
        name: '--_item-description-color',
        description:
          'Companion to --_item-label-color for the secondary description line.',
        default: 'var(--color-text-secondary)',
        private: true,
      },
      {
        name: '--_item-inset-inline',
        description:
          'Inline inset of the row. Item derives its paddingInline from this variable, and List reads it to place rows for its edge treatments (edge="flush", "outset", and "bleed"). Set paddingInline on `item` in a theme and both stay in sync.',
        default: 'var(--spacing-2) (var(--spacing-3) for density="spacious")',
        private: true,
      },
      {
        name: '--_item-marker-room',
        description:
          "Room a row keeps after its list marker, before its content, for a control its neighbours put there: a reorderable List row that stays put keeps its neighbours' handle room. Every row resets it, so a nested row never takes its parent's room.",
        default: '0px',
        private: true,
      },
    ],
    derived: [{property: 'paddingInline', vars: ['--_item-inset-inline']}],
  },
  components: [
    {
      name: 'Item',
      displayName: 'Item',
      description:
        'A universal item primitive that unifies the "start content + label + description + end content" layout pattern. Use as a building block for list items, menu items, contact rows, notifications, and more.',
      props: [
        {
          name: 'label',
          type: 'ReactNode',
          description:
            'Primary text identifying this item. Accepts string (auto-truncated) or ReactNode (for rich content).',
          required: true,
        },
        {
          name: 'marker',
          type: 'ReactNode',
          description:
            'Marker rendered before startContent as a direct flex child. Use for list bullets/counters that need custom baseline alignment.',
        },
        {
          name: 'startContent',
          type: 'ReactNode',
          description:
            'Content rendered before the label/description area, such as an icon, avatar, or checkbox.',
          slotElements: [
            {__element: 'Avatar', props: {name: 'Ada Lovelace', size: 'sm'}},
            {
              __element: 'Icon',
              props: {icon: 'info', size: 'sm', color: 'secondary'},
            },
          ],
        },
        {
          name: 'description',
          type: 'ReactNode',
          description:
            'Secondary text: subtitle, description, or supporting info. A string description truncates to one line with an ellipsis by default (any description does in `layout="inline"`); set descriptionLines to allow more lines.',
        },
        {
          name: 'endContent',
          type: 'ReactNode',
          description:
            'Content rendered after the label/description area, such as badges, metadata, timestamps, or action buttons.',
          slotElements: [
            {__element: 'Badge', props: {label: 3}},
            {
              __element: 'Text',
              props: {color: 'secondary'},
              children: '2h ago',
            },
          ],
        },
        {
          name: 'as',
          type: "'div' | 'li' | 'span' | ElementType",
          description:
            "What the root renders as: an HTML element, or a component for a caller that needs the root to be something else. A menu row that navigates passes the application's link component here, so the row's root IS the anchor. Give a component only when the row carries a role, and only when no interactive node sits in startContent or endContent.",
          default: "'div'",
        },
        {
          name: 'align',
          type: "'center' | 'start' | 'first-line'",
          description:
            "Vertical alignment of start/end content slots. 'center' centers each slot on the whole text block; 'start' lines up slot tops with the text's top; 'first-line' centers each slot on the label's first line, so a small mark stays level with the first line of a wrapped label. A slot taller than that line moves the text down. The `item` theme target reflects the value as `align`.",
          default: "'center'",
        },
        {
          name: 'density',
          type: "'compact' | 'balanced' | 'spacious'",
          description:
            'Spacing density. "compact" uses 4px block padding, "balanced" uses 8px, and "spacious" uses 12px block and inline padding.',
          default: "'balanced'",
        },
        {
          name: 'labelLines',
          type: 'number',
          description: 'Max lines before label truncates with ellipsis.',
        },
        {
          name: 'descriptionLines',
          type: 'number',
          description:
            'Max lines before description truncates with ellipsis. Unset, a string description (or any description in an inline row) shows one line.',
        },
        {
          name: 'layout',
          type: "'stacked' | 'inline'",
          description:
            'How the label and description sit together. stacked puts the description on its own line below the label; inline keeps both on one line, description ellipsizing first, so the row fits a fixed-height host.',
          default: "'stacked'",
        },
        {
          name: 'onClick',
          type: '(event: MouseEvent) => void',
          description:
            'Click handler. Makes the item clickable with button semantics through an invisible button. A row given `role` (option, menuitem, and so on) gets no invisible button: onClick goes on the root, and the parent that owns the role owns keyboard access.',
        },
        {
          name: 'interactiveRef',
          type: 'RefObject<HTMLElement | null>',
          description:
            "Ref to a nested control (e.g. a checkbox in startContent) that owns the item's keyboard access and action. The row becomes an enlarged click/tap target that delegates surface clicks to it (useClickableContainer) and renders no invisible button/anchor, so the row adds no second tab stop (WCAG 4.1.2). Mutually exclusive with onClick/href; those are ignored when set. While the row is selected it writes aria-current on the control unless the control has its own; do not set the row\'s value on the control yourself.",
        },
        {
          name: 'href',
          type: 'string',
          description:
            'Link URL. Makes the item a link via an invisible anchor element. A row whose root is already a link component (see `as`) carries the address on that root instead, and no invisible anchor is rendered. A row given `role` renders no invisible anchor, so `href` is ignored there unless `as` is a link component.',
        },
        {
          name: 'target',
          type: "'_blank' | '_self'",
          description:
            'Link target. Only used with href. target="_blank" automatically adds noopener noreferrer.',
        },
        {
          name: 'rel',
          type: 'string',
          description:
            'Link relationship tokens. noopener noreferrer are merged automatically for target="_blank".',
        },
        {
          name: 'isHighlighted',
          type: 'boolean',
          description: 'Highlighted state (hover/keyboard focus appearance).',
          default: 'false',
        },
        {
          name: 'isSelected',
          type: 'boolean',
          description:
            'Selected state. Exposed as aria-selected on roles that allow it (option, tab, row, gridcell, and so on), otherwise as aria-current="true", which an interactive row puts on its focusable element. A caller aria-current wins.',
          default: 'false',
        },
        {
          name: 'isDisabled',
          type: 'boolean',
          description:
            'Disabled state. Interactive rows stay keyboard-reachable but cannot activate.',
          default: 'false',
        },
        {
          name: 'swipe',
          type: 'Swipe',
          description:
            "Swipe actions for touch, made by createSwipe({leading?, trailing?, swipeBehavior?}): the verbs a sideways drag uncovers on each side, outermost last, each `{id, label, icon?, onActivate({id, itemKey}), isDisabled?, variant?: ItemSwipeActionVariant, hasRemoval?}`; `itemKey` is the `ListItem`'s, `undefined` on a plain `Item`. `leading` is uncovered by a drag toward the inline end, `trailing` toward the inline start. A finger, a pen or a trackpad's two-finger swipe drags the row; a mouse drag and a mouse wheel's notches never do, and a mostly vertical drag stays the scroller's. An open row closes on a touch tap on its own content, which activates nothing and paints no press, on a press elsewhere, when the list or page scrolls with focus outside it, and on Escape while focus is inside the open row. A finger swipe does not move focus into the row. The gesture is a touch accelerator and never a row's only path to a verb: a verb reachable only by swipe is unreachable by keyboard and by mouse, so every entry must also be reachable through the row's own content. Served on a row whose role permits interactive descendants (a listitem, a row with no role) and not on an option, a menu item, or a row that is the enlarged target of a native radio. The element containing the rows clips in the inline axis with overflow-inline: clip — List does; any other host does it once. `hasRemoval` only says the row holds out after the action fires instead of springing back. The swipe is the same on every device: a finger or a pen swipes the row whatever the primary pointer, a touchscreen laptop's included, and so does a trackpad's two-finger swipe, which moves the row with the fingers and lets it go at their speed; a mouse never does. The swipe's code comes with createSwipe, so a row given swipe is swipeable at its first paint and an app that never imports createSwipe ships none of it. Define the swipe once at module scope, or in useMemo when its handlers need component state. A new value with the same ids neither closes an open row nor restarts its settle; one with other ids closes it.",
        },
        {
          name: 'swipeActions',
          type: '{leading?: ItemSwipeAction[]; trailing?: ItemSwipeAction[]}',
          description:
            "Deprecated (DEP-0017): pass swipe={createSwipe({leading, trailing})} instead. Each entry is `{id?, label, icon?, onActivate, isDisabled?, variant?: 'neutral' | 'accent' | 'destructive', hasRemoval?}`. Still works, with the swipe's current behavior, loading the swipe the first time a row has it, and is ignored when swipe is set; astryx upgrade rewrites static uses.",
        },
        {
          name: 'swipeBehavior',
          type: "'reveal' | 'commit'",
          description:
            "Deprecated (DEP-0017): pass swipeBehavior in createSwipe's options instead. Still works beside swipeActions, with the swipe's current behavior, and is ignored when swipe is set; astryx upgrade rewrites static uses.",
          default: "'reveal'",
        },
        {
          name: 'ref',
          type: 'React.Ref<HTMLElement>',
          description:
            'Ref forwarded to the root element, whose type follows `as`.',
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value: not an inline style object like style={{}}.',
        },
        {
          name: 'className',
          type: 'string',
          description: 'CSS class name(s) for the root element.',
        },
        {
          name: 'style',
          type: 'React.CSSProperties',
          description: 'Inline styles for the root element.',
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
      'A single, flexible item primitive that unifies the "start content + label + description + end content" pattern across Astryx. Use it wherever you need a structured row: dropdown menus, selectors, contact lists, notifications, file browsers, and activity feeds.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use named slots (startContent, label, description, endContent) for the common layout. These cover the 80% case.',
      },
      {
        guidance: true,
        description:
          'Use density="compact" for menus and dense lists, "balanced" for standard rows, and "spacious" for roomier layouts.',
      },
      {
        guidance: true,
        description:
          'Set labelLines and descriptionLines to control truncation when content length varies.',
      },
      {
        guidance: true,
        description:
          'Use align="first-line" when a wrapping label sits beside a small mark (a status dot, a radio, a timestamp) that belongs to its first line. Use align="start" to line up the tops of a tall slot and the text.',
      },
      {
        guidance: true,
        description:
          'Give a swipe action a second home in the row (a menu or a button in endContent): the swipe is a touch accelerator, and a verb reachable only by swipe is unreachable by keyboard and by mouse.',
      },
      {
        guidance: false,
        description:
          "Don't nest interactive elements (buttons, links) in the label or description of an interactive Item; it creates confusing focus and click targets. Put a row action, such as a close button, in startContent or endContent: a press there runs that control, not the row's action.",
      },
      {
        guidance: false,
        description:
          "Don't use Item for navigation between views; use proper navigation components instead.",
      },
      {
        guidance: false,
        description:
          "Don't add read/unread or inbox-specific behavior directly; compose a thin wrapper like PreviewItem instead.",
      },
    ],
    anatomy: [
      {
        name: 'Marker',
        required: false,
        description:
          'Optional list bullet/counter rendered before start content.',
      },
      {
        name: 'Start content',
        required: false,
        description: 'Leading visual: avatar, icon, image, or checkbox.',
      },
      {
        name: 'Label',
        required: true,
        description: 'Primary text identifying the item.',
      },
      {
        name: 'Description',
        required: false,
        description: 'Secondary supporting text below the label.',
      },
      {
        name: 'End content',
        required: false,
        description:
          'End-aligned content: badges, timestamps, or action buttons.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  components: [
    {
      name: 'Item',
      displayName: 'Item',
      description:
        '通用项目原语，统一 "起始内容 + 标签 + 描述 + 结束内容" 布局模式。用作列表项、菜单项、联系人行、通知等的构建块。',
      propDescriptions: {
        label:
          '标识此项目的主要文本。接受字符串（自动截断）或 ReactNode（用于富内容）。',
        marker:
          '在 startContent 之前渲染的标记，作为直接 flex 子元素。用于需要自定义基线对齐的列表项目符号/计数器。',
        startContent: '在标签/描述区域之前渲染的内容，例如图标、头像或复选框。',
        description: '次要文本：副标题、描述或辅助信息。字符串描述默认截断为一行并显示省略号（在 layout="inline" 中任何描述都如此）；设置 descriptionLines 可显示更多行。',
        endContent:
          '在标签/描述区域之后渲染的内容，例如徽章、元数据、时间戳或操作按钮。',
        as: '根元素渲染成什么：HTML 元素，或调用方需要的组件。会导航的菜单行在这里传入应用的链接组件，使行的根元素本身就是锚点。仅当行带有 role，且 startContent 和 endContent 中没有交互节点时才传入组件。',
        align:
          "起始/结束内容插槽的垂直对齐方式：'center'（默认）、'start'（顶部对齐）或 'first-line'（以标签第一行为中心）。",
        density:
          '间距密度。"compact" 使用 4px 块内距，"balanced" 使用 8px，"spacious" 使用 12px 块内距和内联内距。',
        labelLines: '标签截断前的最大行数。',
        descriptionLines: '描述截断前的最大行数。未设置时，字符串描述（或 inline 行中的任何描述）只显示一行。',
        onClick: '点击处理函数。通过不可见按钮使项目可点击，具有按钮语义。带 role 的行（option、menuitem 等）没有不可见按钮：onClick 绑定在根元素上，由拥有该 role 的父组件负责键盘访问。',
        interactiveRef:
          '指向嵌套控件（如 startContent 中的复选框）的 ref，该控件承载项目的键盘访问和操作。行成为更大的点击/触摸目标，将表面点击委托给该控件（useClickableContainer），且不渲染不可见按钮/锚点，因此行不会增加第二个 Tab 停留点（WCAG 4.1.2）。与 onClick/href 互斥——设置后二者将被忽略。行被选中时，若控件没有自己的 aria-current，行会在控件上写入它；不要在控件上自行设置相同的值。',
        href: '链接 URL。通过不可见锚点元素使项目成为链接。带 role 的行不渲染不可见锚点，因此除非 as 是链接组件，否则会忽略 href。',
        target:
          '链接目标。仅与 href 一起使用。target="_blank" 会自动添加 noopener noreferrer。',
        rel: '链接关系标记。target="_blank" 会自动合并 noopener noreferrer。',
        isHighlighted: '高亮状态（悬停/键盘焦点外观）。',
        isSelected: '选中状态。在允许的 role（option、tab、row、gridcell 等）上表现为 aria-selected，否则为 aria-current="true"，交互式行会将其放在可聚焦元素上。调用方传入的 aria-current 优先。',
        isDisabled: '禁用状态。',
        ref: '转发到根元素的引用。',
        xstyle: 'StyleX 样式，用于布局自定义。必须是 stylex.create() 的值。',
        'data-testid': '自动化测试的选择器。',
        layout: '标签与描述的排列方式。stacked 将描述放在标签下方的单独一行；inline 将两者保持在一行，描述优先省略，使行适配固定高度的容器。',
        swipe: '触摸滑动操作，由 createSwipe({leading?, trailing?, swipeBehavior?}) 创建：横向拖动时在两侧露出的操作，最外侧的放在最后，每项为 `{id, label, icon?, onActivate({id, itemKey}), isDisabled?, variant?: ItemSwipeActionVariant, hasRemoval?}`；`itemKey` 为 `ListItem` 的键，普通 `Item` 上为 `undefined`。向行内结束方向拖动露出 `leading`，向行内起始方向拖动露出 `trailing`。手指、触控笔或触控板双指滑动会拖动该行；鼠标拖动和滚轮不会，偏垂直的拖动仍交给滚动容器。滑动只是触摸快捷方式，绝不是某个操作的唯一入口：每项操作也必须能通过行自身的内容触达。只在允许交互后代的行上生效（listitem 或无 role 的行），option、menuitem 或作为原生单选扩大点击区的行不支持。包含这些行的元素需在行内轴上 overflow-inline: clip（List 已处理）。在模块作用域定义一次 swipe，或在处理函数需要组件状态时放进 useMemo。',
        swipeActions: "已弃用（DEP-0017）：请改为传入 swipe={createSwipe({leading, trailing})}。每项为 `{id?, label, icon?, onActivate, isDisabled?, variant?: 'neutral' | 'accent' | 'destructive', hasRemoval?}`。仍然有效，首次有行使用时加载滑动功能；设置 swipe 时被忽略；astryx upgrade 会改写静态用法。",
        swipeBehavior: '已弃用（DEP-0017）：请改为在 createSwipe 的选项中传入 swipeBehavior。与 swipeActions 一起仍然有效；设置 swipe 时被忽略；astryx upgrade 会改写静态用法。',
      },
    },
  ],
  usage: {
    description:
      '通用项目原语，统一 Astryx 中 "起始内容 + 标签 + 描述 + 结束内容" 的布局模式。适用于下拉菜单、选择器、联系人列表、通知、文件浏览器和活动流等场景。',
    bestPractices: [
      {
        guidance: true,
        description:
          '使用命名插槽（startContent、label、description、endContent）处理常见布局。',
      },
      {
        guidance: true,
        description:
          '菜单和密集列表使用 density="compact"，标准行使用 "balanced"，宽松布局使用 "spacious"。',
      },
      {
        guidance: true,
        description:
          '设置 labelLines 和 descriptionLines 控制内容长度不定时的截断。',
      },
      {
        guidance: true,
        description:
          '当换行标签旁边是属于其第一行的小标记（状态点、单选按钮、时间戳）时，使用 align="first-line"。使用 align="start" 让较高插槽与文本顶部对齐。',
      },
      {
        guidance: false,
        description: '不要在交互式 Item 的标签或描述中嵌套交互元素（按钮、链接）；关闭按钮等行操作请放在 startContent 或 endContent 中，按下它们只会触发该控件，不会触发行的操作。',
      },
      {
        guidance: false,
        description: '不要使用 Item 进行视图间导航：使用适当的导航组件。',
      },
      {
        guidance: false,
        description:
          '不要直接添加已读/未读行为：组合一个薄包装器如 PreviewItem。',
      },
    ],
    anatomy: [
      {
        name: '标记',
        required: false,
        description: '在起始内容之前渲染的可选列表项目符号/计数器。',
      },
      {
        name: '起始内容',
        required: false,
        description: '前导视觉：头像、图标、图片或复选框。',
      },
      {name: '标签', required: true, description: '标识项目的主要文本。'},
      {name: '描述', required: false, description: '标签下方的次要辅助文本。'},
      {
        name: '结束内容',
        required: false,
        description: '末端对齐内容：徽章、时间戳或操作按钮。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'universal item primitive w/ startContent+label+description+endContent layout. building block for list items, menu items, contacts, notifications',
  usage: {
    description:
      'Flexible item primitive unifying the "start content + label + description + end content" pattern. Use for structured rows in menus, lists, contacts, notifications, file browsers.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Named slots (startContent, label, description, endContent) for the 80% case.',
      },
      {
        guidance: true,
        description:
          'density="compact" for menus/dense lists, "balanced" for standard rows, "spacious" for roomier layouts.',
      },
      {
        guidance: true,
        description: 'labelLines/descriptionLines for truncation control.',
      },
      {
        guidance: true,
        description:
          'align="first-line" for a small mark beside a wrapping label; align="start" to top-align a tall slot with the text.',
      },
      {
        guidance: false,
        description: "Don't nest interactive elements in an interactive Item's label/description; row actions go in startContent/endContent.",
      },
      {
        guidance: false,
        description: "Don't use for view navigation; use nav components.",
      },
      {
        guidance: false,
        description: "Don't add inbox-specific behavior; compose a wrapper.",
      },
    ],
  },
  components: [
    {
      name: 'Item',
      displayName: 'Item',
      description:
        'universal item primitive w/ startContent+label+description+endContent layout',
      propDescriptions: {
        label:
          'Primary text. String auto-truncates; ReactNode for rich content.',
        marker: 'List bullet/counter before startContent as direct flex child.',
        startContent:
          'Content before label/description: avatar, icon, checkbox, ReactNode.',
        description: 'Secondary text below label; a string description truncates to 1 line unless descriptionLines is set.',
        endContent:
          'Content after label/description: badges, timestamps, actions.',
        as: "root element: HTML tag, or a component (e.g. the app's link component, making the root the anchor); component only with a role and no interactive slot content.",
        align:
          "Start/end slot alignment: 'center' (default), 'start' (tops), or 'first-line' (centered on the label's first line).",
        density:
          'Spacing: "compact" (4px), "balanced" (8px), or "spacious" (12px).',
        labelLines: 'Max label lines before truncation.',
        descriptionLines: 'Max description lines before truncation; unset = 1 line for a string (or inline-row) description.',
        onClick: 'Click handler; enables button semantics. With role: no invisible button, onClick on root, parent owns keys.',
        interactiveRef:
          "Ref to a nested control that owns the item's keyboard access/action; row delegates surface clicks to it (useClickableContainer), no invisible button/anchor, no second tab stop (WCAG 4.1.2). Mutually exclusive with onClick/href. When selected, the row writes aria-current on the control.",
        href: 'Link URL; enables anchor semantics. Follows the shared navigation rule (see Link href). Ignored with role unless `as` is a link component.',
        target:
          'Link target, only with href. target="_blank" auto-adds noopener noreferrer.',
        rel: 'Link relationship tokens. noopener noreferrer are merged for target="_blank".',
        isHighlighted: 'Highlighted state.',
        isSelected: 'Selected state: aria-selected where the role allows, else aria-current="true" (on the focusable element of an interactive row); caller aria-current wins.',
        isDisabled: 'Disabled state.',
        xstyle: 'StyleX layout styles; must be stylex.create() value.',
        'data-testid': 'Test selector.',
        layout: 'label/description layout: stacked = description on its own line; inline = one line, description ellipsizes first',
        swipe: 'touch swipe actions from createSwipe({leading?, trailing?, swipeBehavior?}); each {id,label,icon?,onActivate({id,itemKey}),isDisabled?,variant?,hasRemoval?}; finger/pen/trackpad drag, never mouse; never the only path to a verb; host clips with overflow-inline: clip (List does); define once at module scope or in useMemo',
        swipeActions: 'deprecated (DEP-0017): use swipe={createSwipe({leading, trailing})}; ignored when swipe is set; astryx upgrade rewrites static uses',
        swipeBehavior: "deprecated (DEP-0017): pass swipeBehavior in createSwipe's options; ignored when swipe is set",
      },
    },
  ],
};
