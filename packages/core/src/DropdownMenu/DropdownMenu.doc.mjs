// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Trigger button',
    required: true,
    description: 'Button that opens and closes the selected menu presentation.',
  },
  {
    name: 'Trigger indicator icon',
    required: false,
    description:
      'Optional trailing chevron shown by a labeled trigger when hasChevron is enabled.',
  },
  {
    name: 'Pointer menu surface',
    required: false,
    description:
      'Anchored top-level or nested menu panel used by the pointer presentation.',
  },
  {
    name: 'Pointer action row',
    required: false,
    description:
      'Action, selectable option, or submenu trigger row in an anchored menu.',
  },
  {
    name: 'Icon-rendered item icon',
    required: false,
    description:
      'Optional built-in meaning or icon component rendered through Icon at the start of an action row.',
  },
  {
    name: 'Caller-rendered item start content',
    required: false,
    description:
      'Optional arbitrary React content rendered directly at the start of an action row.',
  },
  {
    name: 'Checkbox indicator',
    required: false,
    description:
      'Decorative shared checkbox indicator for a checkbox action row.',
  },
  {
    name: 'Radio indicator',
    required: false,
    description:
      'Decorative shared radio indicator with an additional menu-owned target.',
  },
  {
    name: 'Pointer section heading',
    required: false,
    description:
      'Heading that labels a group of rows in an anchored menu: a data-driven section or a compound DropdownMenuGroup.',
  },
  {
    name: 'Pointer divider',
    required: false,
    description: 'Divider between groups in an anchored menu.',
  },
  {
    name: 'Pointer submenu indicator icon',
    required: false,
    description:
      'Trailing chevron that identifies an action row as a nested flyout trigger.',
  },
  {
    name: 'Touch sheet frame',
    required: false,
    description:
      'BottomSheet panel, content area, handle, and optional scrim that host touch actions.',
  },
  {
    name: 'Touch menu surface',
    required: false,
    description:
      'Menu-owned content panel rendered inside the touch sheet frame.',
  },
  {
    name: 'Touch heading',
    required: false,
    description:
      'Current action-sheet title, updated when a nested action view is opened.',
  },
  {
    name: 'Touch action list',
    required: false,
    description: 'Spacious List that groups actions in the touch presentation.',
  },
  {
    name: 'Touch action row',
    required: false,
    description:
      'ListItem button used for an action or drill-in entry in the touch presentation.',
  },
  {
    name: 'Touch divider',
    required: false,
    description: 'Divider between action groups in the touch presentation.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'DropdownMenu',
  displayName: 'Dropdown Menu',
  group: 'DropdownMenu',
  category: 'Action',
  keywords: [
    'dropdown',
    'menu',
    'popover',
    'select',
    'actions',
    'contextmenu',
    'overflow',
    'kebab',
    'menubutton',
  ],
  playground: {
    // Without seeded `items` the properties-tab preview renders an empty
    // trigger button. Provide a few actions so the preview
    // is meaningful.
    defaults: {
      button: {label: 'Actions'},
      presentation: 'popover',
      items: [
        {label: 'Edit project', icon: 'wrench'},
        {label: 'Duplicate project', icon: 'copy'},
        {label: 'Share project', icon: 'externalLink'},
        {label: 'Archive project', icon: 'stop'},
      ],
    },
  },
  theming: {
    targets: [
      {
        className: 'astryx-dropdown-menu',
        visualProps: ['presentation'],
      },
      {
        className: 'astryx-dropdown-menu-item',
        visualProps: ['size', 'variant'],
      },
      {
        className: 'astryx-dropdown-menu-radio',
        visualProps: ['size'],
        states: ['checked', 'disabled'],
      },
      {className: 'astryx-dropdown-menu-section-heading'},
      {className: 'astryx-dropdown-menu-divider'},
      {className: 'astryx-dropdown-menu-indicator-icon'},
    ],
    vars: [
      {
        name: '--_dropdown-menu-radius',
        description: 'Border radius of the menu popup',
        default: 'var(--radius-container)',
        private: true,
      },
      {
        name: '--_dropdown-menu-padding',
        description: 'Inner padding of the menu popup',
        default: 'var(--spacing-1)',
        private: true,
      },
    ],
    derived: [
      {property: 'borderRadius', vars: ['--_dropdown-menu-radius']},
      {property: 'padding', vars: ['--_dropdown-menu-padding']},
    ],
  },
  description:
    'Action menu with a trigger button and anchored, bottom-sheet, or adaptive presentation.',
  props: [
    {
      name: 'button',
      type: 'DropdownMenuButtonProps',
      description:
        'Props for the trigger button (Button props except onClick). Mutually exclusive with `renderTrigger`.',
      default: "{ label: 'Menu' }",
    },
    {
      name: 'renderTrigger',
      type: '(props: DropdownMenuTriggerProps) => ReactNode',
      description:
        'Render the control the menu hangs off — an IconButton, a chip, an avatar, a list row — instead of the built-in Button. Spread the given props onto it: they carry the press model (in the anchored popover a mouse opens on press-down and a finger or a pen opens as it presses), the keyboard opens (Enter, Space, ArrowDown or ArrowUp open the popover), the toggle click (the bottom sheet opens only on this click, which Enter or Space fires on a native button), and `aria-haspopup`/`aria-expanded`/`aria-controls`/`id`; the menu is then named by that control through `aria-labelledby`. Mutually exclusive with `button`.',
    },

    {
      name: 'items',
      type: 'DropdownMenuOption[]',
      description:
        'Array of menu entries; pass `items` or compound `children`, not both. Each entry is one of: an action item `{label, onClick?, href?, target?, rel?, icon?, description?, endContent?, isDisabled?, variant?, hasCloseOnSelect?, id?, items?}` (`items`, nested entries, turns the row into a submenu: in the popover, a flyout beside the row, or a drilled-in view with a Back row when a compact touch display (a narrow or short viewport with a coarse pointer) opened the menu; in the bottom sheet, always its own level with a Back button; `href` makes the row a real link, so a modified click keeps the browser\'s meaning; variant `"destructive"` renders it in the error color; `endContent` holds trailing content such as a keyboard-shortcut hint; `id` is the row\'s stable React key, needed only when the array reorders or filters), a divider `{type: "divider"}`, or a section `{type: "section", title?, id?, items: [...action items]}`.',
    },
    {
      name: 'presentation',
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description:
        "Presentation surface for data-driven items. 'popover' stays anchored, 'bottom-sheet' always renders the actions in a modal BottomSheet, and 'adaptive' uses a BottomSheet on a compact touch screen: a coarse primary pointer, and a viewport narrower than the theme `md` breakpoint (768px by default) or shorter than 500px, and stays anchored elsewhere. Compound children currently support popover only. Omitted, the menu is anchored, and under a finger or a pen, on every device, its trigger opens as it is pressed (inside a scroll view, after the 150 ms content-touch delay), and the opening finger picks after moving 10 px. Pass 'popover' to keep the pointer behavior on every device, a 500 ms hold included.",
    },
    {
      name: 'isMenuOpen',
      type: 'boolean',
      description:
        'Controlled open state for the menu. Mounting with true renders an anchored popover open without moving focus into it; focus moves to the first item only when the popover opens after mount. A menu presented as a bottom sheet is modal and manages its own initial focus, so focus moves inside it whenever it opens, on mount included.',
    },
    {
      name: 'onOpenChange',
      type: '(isOpen: boolean) => void',
      description: 'Callback fired when the open state changes.',
    },
    {
      name: 'menuWidth',
      type: 'number | string',
      description:
        'Minimum width for the popover presentation. Length values may grow for content; intrinsic and CSS-wide keywords select the preferred inline size. Every form is capped to the available viewport space. Defaults to matching the trigger width up to that cap.',
    },
    {
      name: 'menuMaxHeight',
      type: 'number',
      description:
        'Maximum height in pixels for the popover presentation, for a menu that must fit its rows. Lifts the default 300px cap; the viewport still bounds it.',
    },
    {
      name: 'header',
      type: 'ReactNode',
      description:
        'Content above the rows and outside the menu itself — a filter field, a toggle. A menu holds only its rows, so a control that is not a row goes here or in `footer`, never among the rows. It keeps its own keys and presses. With a header or footer the popover is a modal dialog around the menu: Tab and Shift+Tab move through the header, the menu and the footer and wrap at either end, and Escape closes. The bottom sheet shows it above the actions.',
    },
    {
      name: 'footer',
      type: 'ReactNode',
      description:
        'Content below the rows and outside the menu itself — a "Create" button. Tab from the menu moves into it, and Tab past its last control wraps to the start of the dialog (see `header`). The bottom sheet shows it below the actions.',
    },
    {
      name: 'placement',
      type: "'above' | 'below' | 'start' | 'end'",
      description:
        "Popover placement relative to the trigger. Ignored by the bottom-sheet presentation. Logical: start/end resolve against the menu's own inherited direction (RTL mirrors).",
      default: "'below'",
    },
    {
      name: 'alignment',
      type: "'start' | 'center' | 'end'",
      description:
        "Popover alignment along the placement axis. Ignored by the bottom-sheet presentation. Logical: start/end follow the menu's own inherited direction (RTL mirrors).",
      default: "'start'",
    },
    {
      name: 'onClick',
      type: '() => void',
      description:
        'Callback fired for accepted trigger activation. The trailing click from the same press that light-dismissed the menu is ignored.',
    },
    {
      name: 'hasChevron',
      type: 'boolean',
      description:
        'Shows a trailing chevron on a labeled trigger button. An icon-only trigger (`button.isIconOnly`) never shows it, and `button.endContent` replaces it.',
      default: 'true',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'Compound-mode menu content: DropdownMenuItem, DropdownMenuDivider, DropdownMenuSubMenu (a flyout on a laptop, a drilled-in view with a Back row on a phone), and the selectable items. Mutually exclusive with `items`.',
    },
  ],
  components: [
    {name: 'DropdownMenuItem'},
    {name: 'DropdownMenuDivider'},
    {name: 'DropdownMenuGroup'},
    {name: 'DropdownMenuCheckboxItem'},
    {name: 'DropdownMenuRadioGroup'},
    {name: 'DropdownMenuRadioItem'},
    {name: 'DropdownMenuSubMenu'},
  ],
  examples: [
    {
      label: 'Data-driven menu',
      code: `<DropdownMenu
  button={{label: 'Actions'}}
  items={[
    {label: 'Rename', onClick: onRename},
    {label: 'Delete', variant: 'destructive', onClick: onDelete},
  ]}
/>`,
    },
  ],
  usage: {
    anatomy,
    accessibility: [
      {
        name: 'Opening from the keyboard',
        category: 'Keyboard',
        description:
          'On the anchored popover trigger, Enter, Space or ArrowDown opens the menu with the first enabled row focused, and ArrowUp opens it with the last enabled row focused. A bottom sheet opens on Enter or Space.',
      },
      {
        name: 'Moving and closing',
        category: 'Keyboard',
        description:
          'In the anchored popover, the arrow keys move between rows and typing a letter jumps to the next row that starts with it. Escape closes the menu and returns focus to the trigger. Tab closes the menu and moves on from the trigger; with a `header` or `footer`, Tab and Shift+Tab move through the header, the rows and the footer instead. The bottom sheet is a modal sheet: its rows are ordinary Tab stops, Tab stays inside the sheet, and Escape closes it and returns focus to the trigger.',
      },
    ],
    description:
      'A dropdown menu that displays a list of actionable items in a popup triggered by a button. Use to present action options as a next step in a process, or to offer contextual actions without cluttering the interface. Like the menus of macOS and iOS, the row under the pointer when it is released is the row that acts, the highlight follows a held mouse or finger, in the anchored popover a mouse opens it on press and can drag straight into it, and a finger held on the trigger opens it with the finger down. The bottom-sheet presentation opens on a click (Enter or Space on the trigger).',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep menu items concise and action-oriented so users can scan options quickly.',
      },
      {
        guidance: true,
        description:
          'Let the menu return focus on close: to its trigger, or to a stand-in when the trigger is gone (a BottomSheet presentation keeps the sheet return). There is no option to turn this off; to send focus elsewhere, focus that element in onOpenChange.',
      },
      {
        guidance: true,
        description:
          'Use sections and dividers to group related actions when the menu has many items.',
      },
      {
        guidance: true,
        description:
          'Theme rows, section headings and dividers through `astryx-dropdown-menu-item`, `astryx-dropdown-menu-section-heading` and `astryx-dropdown-menu-divider` for the anchored popover only. The bottom sheet renders its own list rows, headings and dividers without these classes; style it through `astryx-dropdown-menu[data-presentation="bottom-sheet"]`.',
      },
      {
        guidance: true,
        description:
          'For a short, flat action set, use presentation="bottom-sheet" when product policy calls for a modal touch surface.',
      },
      {
        guidance: true,
        description:
          'Use presentation="adaptive" when the same short action set should remain anchored on pointer layouts and become a BottomSheet on compact coarse-pointer layouts.',
      },
      {
        guidance: true,
        description:
          'For a hierarchy that cannot fit as adjacent flyouts on a compact touch surface, a product may explicitly use a drill-in interaction with a Back action.',
      },
      {
        guidance: true,
        description:
          'Choose presentation explicitly in product code. `adaptive` applies one fixed rule: it uses a BottomSheet on a compact touch screen, which has a coarse primary pointer and a viewport narrower than the theme `md` breakpoint (768px by default) or shorter than 500px. For another device policy, choose popover or bottom-sheet yourself.',
      },
      {
        guidance: true,
        description:
          'When the content is no longer a short list of immediate actions, reevaluate the interaction and choose a component that matches the actual task; content traits alone do not determine the component.',
      },
      {
        guidance: false,
        description:
          'Use a DropdownMenu for navigation; use a navigation component instead.',
      },
      {
        guidance: false,
        description:
          'Place more than 10–12 items in a single menu without grouping them into sections.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  usage: {
    accessibility: [
      {
        name: '键盘打开',
        category: 'Keyboard',
        description:
          '在锚定弹出菜单的触发器上，按 Enter、Space 或 ArrowDown 打开菜单并聚焦第一个可用行，按 ArrowUp 打开菜单并聚焦最后一个可用行。底部面板在按 Enter 或 Space 时打开。',
      },
      {
        name: '移动与关闭',
        category: 'Keyboard',
        description:
          '在锚定弹出菜单中，方向键在行之间移动，输入字母会跳到下一个以该字母开头的行。Escape 关闭菜单并将焦点返回触发器。Tab 关闭菜单并从触发器继续移动焦点；设置了 `header` 或 `footer` 时，Tab 和 Shift+Tab 改为在头部、各行和底部之间移动。底部面板是模态面板：其中的行是普通的 Tab 停靠点，Tab 不会离开面板，Escape 关闭面板并将焦点返回触发器。',
      },
    ],
    description:
      '下拉菜单在由按钮触发的弹出层中显示一组可执行的操作项。用于在流程中提供下一步操作，或在不占用界面空间的情况下提供上下文操作。与 macOS 和 iOS 的菜单一样，松开指针时位于其下方的行就是执行操作的行，高亮会跟随按住的鼠标或手指；在锚定弹出菜单中，鼠标按下即打开菜单并可直接拖入菜单，手指按住触发器时菜单会在手指按下的状态下打开。底部面板呈现方式在点击时打开（在触发器上按 Enter 或 Space）。',
    bestPractices: [
      {
        guidance: true,
        description: '菜单项保持简洁、以操作为导向，便于用户快速浏览。',
      },
      {
        guidance: true,
        description:
          '让菜单在关闭时自行归还焦点：焦点回到触发器，触发器不存在时回到替代元素（以底部面板呈现时使用面板自身的焦点返回）。此行为无法关闭；如需将焦点移到别处，请在 onOpenChange 中聚焦该元素。',
      },
      {
        guidance: true,
        description: '菜单项较多时，使用分组和分隔线将相关操作归类。',
      },
      {
        guidance: true,
        description:
          '`astryx-dropdown-menu-item`、`astryx-dropdown-menu-section-heading` 和 `astryx-dropdown-menu-divider` 只为锚定弹出菜单的行、分组标题和分隔线设置主题。底部面板渲染自己的列表行、标题和分隔线，不带这些类名；请通过 `astryx-dropdown-menu[data-presentation="bottom-sheet"]` 为其设置样式。',
      },
      {
        guidance: true,
        description:
          '对于简短、扁平的操作集，当产品策略要求模态触控界面时，使用 presentation="bottom-sheet"。',
      },
      {
        guidance: true,
        description:
          '当同一组简短操作需要在指针布局中保持锚定、在紧凑的粗指针布局中变为 BottomSheet 时，使用 presentation="adaptive"。',
      },
      {
        guidance: true,
        description:
          '对于在紧凑触控界面上无法以相邻浮出菜单容纳的层级结构，产品可以明确使用带“返回”操作的逐级进入交互。',
      },
      {
        guidance: true,
        description:
          '在产品代码中明确选择 presentation。`adaptive` 采用一条固定规则：在紧凑触控屏上使用 BottomSheet，即主指针为粗略指针，且视口宽度小于主题的 `md` 断点（默认 768px）或高度小于 500px。如需其他设备策略，请自行选择 popover 或 bottom-sheet。',
      },
      {
        guidance: true,
        description:
          '当内容不再是一组简短的即时操作时，重新评估交互方式，选择与实际任务相符的组件；仅凭内容特征并不能决定使用哪个组件。',
      },
      {
        guidance: false,
        description: '用 DropdownMenu 做导航；请改用导航组件。',
      },
      {
        guidance: false,
        description: '在一个菜单中放置超过 10–12 个项目而不分组。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description: 'dropdown menu for actionable items in popup',
  usage: {
    anatomy,
    description:
      'A dropdown menu that displays a list of actionable items in a popup triggered by a button. Use to present action options as a next step in a process, or to offer contextual actions without cluttering the interface.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep menu items concise and action-oriented so users can scan options quickly.',
      },
      {
        guidance: true,
        description:
          'Focus returns on close, to the trigger or a stand-in (a sheet uses its own return); no off switch. Focus elsewhere in onOpenChange to redirect it.',
      },
      {
        guidance: true,
        description:
          'Use sections and dividers to group related actions when the menu has many items.',
      },
      {
        guidance: true,
        description:
          'item/section-heading/divider theme targets style the popover only; the sheet has none: target astryx-dropdown-menu[data-presentation="bottom-sheet"].',
      },
      {
        guidance: true,
        description:
          'For a short, flat action set, use presentation="bottom-sheet" when product policy calls for a modal touch surface.',
      },
      {
        guidance: true,
        description:
          'Use presentation="adaptive" when the same short action set should remain anchored on pointer layouts and become a BottomSheet on compact coarse-pointer layouts.',
      },
      {
        guidance: true,
        description:
          'For a hierarchy that cannot fit as adjacent flyouts on a compact touch surface, a product may explicitly use a drill-in interaction with a Back action.',
      },
      {
        guidance: true,
        description:
          'Choose presentation explicitly in product code. `adaptive` applies one fixed rule: it uses a BottomSheet on a compact touch screen, which has a coarse primary pointer and a viewport narrower than the theme `md` breakpoint (768px by default) or shorter than 500px. For another device policy, choose popover or bottom-sheet yourself.',
      },
      {
        guidance: true,
        description:
          'When the content is no longer a short list of immediate actions, reevaluate the interaction and choose a component that matches the actual task; content traits alone do not determine the component.',
      },
      {
        guidance: false,
        description:
          'Use a DropdownMenu for navigation; use a navigation component instead.',
      },
      {
        guidance: false,
        description:
          'Place more than 10–12 items in a single menu without grouping them into sections.',
      },
    ],
  },
};
