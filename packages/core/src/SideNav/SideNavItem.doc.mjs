// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'SideNavItem',
  subComponentOf: 'SideNav',
  displayName: 'Side Nav Item',
  isHiddenFromOverview: true,
  description: 'Navigation item with icon, selected state, optional end content, and nesting support via children.',
  playground: {
    defaults: {label: 'Dashboard', icon: 'viewColumns', isSelected: true},
  },
  props: [
    {
      name: 'label',
      type: 'string',
      description: 'Item label.',
      required: true,
    },
    {
      name: 'as',
      type: 'LinkComponentType',
      description: 'Custom link component.',
    },
    {
      name: 'icon',
      type: 'ReactNode | IconType',
      description: 'Icon displayed in the outline (unselected) variant; pass a built-in meaning such as \'search\' (see `astryx docs icons`), an icon component, or an icon element.',
    },
    {
      name: 'selectedIcon',
      type: 'ReactNode | IconType',
      description: 'Icon displayed when the item is selected (filled variant); pass a built-in meaning such as \'search\' (see `astryx docs icons`), an icon component, or an icon element.',
    },
    {
      name: 'isSelected',
      type: 'boolean',
      description: 'Marks this item as the current page.',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: 'Disabled state.',
      default: 'false',
    },
    {
      name: 'href',
      type: 'string',
      description: 'Navigation URL.',
    },
    {
      name: 'onClick',
      type: '(e: MouseEvent) => void',
      description: 'Click handler.',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description: 'Passive content only (badges, counts), after the label and before any chevron, expand toggle or actions: on the right of the label in a left-to-right layout, on the left in a right-to-left one. Interactive controls go in actions.',
      slotElements: [
        {
          __element: 'Icon',
          props: {
            icon: 'chevronDown',
            size: 'sm',
          },
        },
        {
          __element: 'Badge',
          props: {
            label: '3',
          },
        },
      ],
    },
    {
      name: 'actions',
      type: 'ReactNode',
      description:
        'Row-level secondary controls (icon buttons, menus) rendered as siblings of the primary element at the trailing edge of the row: after the expand/collapse toggle, before any nested children in DOM and focus order. Each control owns its accessible name and behavior. Controls inherit the row control size through SizeContext, so an unsized icon button matches the built-in expand/collapse toggle; an explicit size still wins. Hidden while the SideNav rail is collapsed. Use endContent for passive content (badges, counts); use actions for anything interactive.',
      slotElements: [
        {
          __element: 'Button',
          props: {label: 'Rename', variant: 'ghost', size: 'sm'},
        },
      ],
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Sub-items for nesting. Nested items span the full width of the nav list, like top-level items; their content is indented one step per nesting level.',
      slotElements: [
        {
          __element: 'SideNavItem',
          props: {
            label: 'Sub Item',
          },
        },
      ],
    },
    {
      name: 'collapsible',
      type: 'boolean | { defaultIsCollapsed?: boolean, isCollapsed?: boolean, onCollapsedChange?: (isCollapsed: boolean) => void }',
      description:
        'Collapse behavior for items with children, on unless false: false: no expand and collapse toggle, and in an expanded rail and the mobile drawer the children show (known issue: when collapsible changes to false after the first render, the item keeps its own collapsed state and ignores isCollapsed, so its children stay hidden if that state is collapsed); true is uncontrolled (starts expanded); an object with defaultIsCollapsed: true starts collapsed, and isCollapsed with onCollapsedChange controls the state. In an expanded rail, with href or onClick, the label navigates or runs onClick, and a separate chevron button expands and collapses the children; without either, clicking the row toggles them.',
      default: 'true',
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: 'Size variant for the nav item row.',
      default: "'md'",
    },
  ],
};

export const docsZh = {
  name: 'SideNavItem',
  isHiddenFromOverview: true,
  displayName: 'Side Nav Item',
  description: '导航项，支持图标、选中状态、可选尾部内容，以及通过 children 实现嵌套。',
  props: [
    {
      name: 'label',
      type: 'string',
      description: '项目标签。',
      required: true,
    },
    {
      name: 'as',
      type: 'LinkComponentType',
      description: '自定义链接组件。',
    },
    {
      name: 'icon',
      type: 'ReactNode | IconType',
      description: '轮廓（未选中）变体中显示的图标；可传内置含义（如 \'search\'，见 `astryx docs icons`）、图标组件或图标元素。',
    },
    {
      name: 'selectedIcon',
      type: 'ReactNode | IconType',
      description: '选中时显示的图标（填充变体）；可传内置含义（如 \'search\'，见 `astryx docs icons`）、图标组件或图标元素。',
    },
    {
      name: 'isSelected',
      type: 'boolean',
      description: '将此项标记为当前页面。',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: '禁用状态。',
      default: 'false',
    },
    {
      name: 'href',
      type: 'string',
      description: '导航 URL。',
    },
    {
      name: 'onClick',
      type: '(e: MouseEvent) => void',
      description: '点击处理函数。',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description: '仅用于被动内容（徽章、计数），位于标签之后、任何折叠箭头、展开切换按钮或 actions 之前：从左到右的布局中在标签右侧，从右到左的布局中在标签左侧。交互控件请使用 actions。',
    },
    {
      name: 'actions',
      type: 'ReactNode',
      description:
        '行级次要控件（图标按钮、菜单），作为主元素的同级节点渲染在行尾——位于展开/折叠切换按钮之后、任何嵌套子项之前（DOM 与焦点顺序一致）。每个控件自行负责其无障碍名称与行为。控件通过 SizeContext 继承行内控件尺寸，因此未指定尺寸的图标按钮会与内置的展开/折叠切换按钮保持同一尺寸；显式指定的 size 优先。侧边栏折叠为图标栏时隐藏。被动内容（徽章、计数）请使用 endContent；交互内容请使用 actions。',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: '用于嵌套的子项。嵌套项与顶层项一样占满导航列表的宽度；其内容每嵌套一层缩进一级。',
    },
    {
      name: 'collapsible',
      type: 'boolean | { defaultIsCollapsed?: boolean, isCollapsed?: boolean, onCollapsedChange?: (isCollapsed: boolean) => void }',
      description:
        '带子项时的折叠行为，默认开启：传 false 时去掉展开和折叠按钮，在展开的导航栏和移动端抽屉中显示子项（已知问题：首次渲染后 collapsible 变为 false 时，该项沿用自身的折叠状态并忽略 isCollapsed，若该状态为折叠则子项保持隐藏）；传 true 为非受控模式（默认展开）；传含 defaultIsCollapsed: true 的对象时初始折叠，isCollapsed 配合 onCollapsedChange 为受控状态。导航栏展开时，若设置了 href 或 onClick，标签负责导航或调用 onClick，由单独的箭头按钮展开和折叠子项；两者都没有时，点击整行即可切换。',
      default: 'true',
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: '导航项的尺寸变体。',
      default: "'md'",
    },
  ],
};

export const docsDense = {
  name: 'SideNavItem',
  isHiddenFromOverview: true,
  displayName: 'Side Nav Item',
  description: 'Navigation item w/ icon, selected state, optional end content, nesting via children.',
  propDescriptions: {
    label: 'Item label.',
    as: 'Custom link component.',
    icon: 'Icon displayed in outline (unselected) variant; built-in meaning OK, e.g. \'search\' (`astryx docs icons`), or icon component/element.',
    selectedIcon: 'Icon displayed when item selected (filled variant); built-in meaning OK, e.g. \'search\' (`astryx docs icons`), or icon component/element.',
    isSelected: 'Marks this item as current page.',
    isDisabled: 'Disabled state.',
    href: 'Navigation URL.',
    onClick: 'Click handler.',
    endContent:
      'Passive content only (badges, counts), after label, before any chevron/expand toggle/actions (right of label in LTR, left in RTL). Interactive controls go in actions.',
    actions:
      'Row-level secondary controls (icon buttons, menus) rendered as siblings of the primary element, after the expand/collapse toggle and before nested children in DOM/focus order. Inherit the row control size via SizeContext (explicit size wins). Hidden when rail collapsed. Passive content goes in endContent; interactive content goes here.',
    children: 'Sub-items for nesting. Nested rows stay full width; content indents one step per level.',
    collapsible:
      'Collapse for items w/ children, on unless false. false=no toggle; children shown (expanded rail, drawer); known issue: after a switch to false the item keeps its own collapsed state and ignores isCollapsed (children stay hidden if collapsed); true=uncontrolled (starts expanded); object: defaultIsCollapsed, or isCollapsed+onCollapsedChange (controlled). Expanded rail w/ href/onClick: a separate chevron toggles; label navigates (href) or runs onClick.',
    size: "Row size variant: 'sm' | 'md' | 'lg'.",
  },
};
