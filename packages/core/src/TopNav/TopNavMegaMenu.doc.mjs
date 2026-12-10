// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TopNavMegaMenu',
  subComponentOf: 'TopNav',
  displayName: 'Top Nav Mega Menu',
  description: 'Navigation item that displays a wide mega menu panel (up to 960px) on hover. The panel opens below the navigation bar, aligned to the start, center or end of the trigger\'s TopNav slot. Uses a slots API with items and featured props. TopNavMegaMenuItem renders itself in both desktop and mobile drawer modes. Supports inline collapsible drawer via render mode context.',
  // The panel anchors to the nearest <nav>; wrap the preview in a TopNav so
  // it opens below the bar instead of pinning to the viewport corner (#4905).
  playground: {
    wrapper: {component: 'TopNav'},
    defaults: {
      label: 'Products',
      items: [
        {
          __element: 'TopNavMegaMenuItem',
          props: {title: 'Analytics', description: 'Usage metrics', href: '#'},
        },
        {
          __element: 'TopNavMegaMenuItem',
          props: {title: 'Automation', description: 'Workflows', href: '#'},
        },
      ],
    },
  },
  props: [
    {
      name: 'label',
      type: 'string',
      description: 'Visible label for the trigger button.',
      required: true,
    },
    {
      name: 'items',
      type: 'ReactNode',
      description: 'Menu items slot: typically TopNavMegaMenuItem components, but accepts any ReactNode.',
      slotElements: [
        {
          __element: 'TopNavMegaMenuItem',
          props: {
            title: 'Item',
            href: '#',
          },
        },
      ],
    },
    {
      name: 'featured',
      type: 'ReactNode',
      description: 'Featured content slot: rendered after the items on desktop (at the inline end, or below them when the panel is too narrow for both), and below the items in the mobile drawer.',
      slotElements: [
        {
          __element: 'Card',
          props: {
            padding: 4,
          },
          children: 'Featured content',
        },
      ],
    },
    {
      name: 'delay',
      type: 'number',
      description: 'Delay in milliseconds before showing the menu on hover.',
      default: '150',
    },
    {
      name: 'hideDelay',
      type: 'number',
      description: 'Delay in milliseconds before hiding the menu after the mouse leaves.',
      default: '250',
    },
    {
      name: 'onOpenChange',
      type: '(isOpen: boolean) => void',
      description: 'Callback fired when the desktop mega menu opens or closes. Useful for coordinating wrapper styles. It is not called when the section in the mobile drawer expands or collapses.',
    },
  ],
};

export const docsZh = {
  name: 'TopNavMegaMenu',
  displayName: 'Top Nav Mega Menu',
  description: '导航项，在悬停时显示宽幅超级菜单面板（最宽 960px）。面板显示在导航栏下方，与触发器所在 TopNav 插槽的起始、居中或末端对齐。使用插槽 API（items 和 featured）。TopNavMegaMenuItem 在桌面和移动抽屉模式中自行渲染。',
  props: [
    {
      name: 'label',
      type: 'string',
      description: '触发按钮的可见标签。',
      required: true,
    },
    {
      name: 'items',
      type: 'ReactNode',
      description: '菜单项插槽，通常为 TopNavMegaMenuItem 组件，但接受任何 ReactNode。',
    },
    {
      name: 'featured',
      type: 'ReactNode',
      description: '特色内容插槽：桌面端显示在项目之后（位于行内末端；面板宽度不足以并排时显示在项目下方），移动抽屉中显示在项目下方。',
    },
    {
      name: 'delay',
      type: 'number',
      description: '悬停时显示菜单前的延迟（毫秒）。',
      default: '150',
    },
    {
      name: 'hideDelay',
      type: 'number',
      description: '鼠标离开后隐藏菜单的延迟（毫秒）。',
      default: '250',
    },
    {
      name: 'onOpenChange',
      type: '(isOpen: boolean) => void',
      description: '桌面端超级菜单打开或关闭时触发的回调。用于协调包装器样式。移动抽屉中的分区展开或收起时不会调用。',
    },
  ],
};

export const docsDense = {
  name: 'TopNavMegaMenu',
  displayName: 'Top Nav Mega Menu',
  description: 'Nav item w/ wide (max 960px) mega menu panel on hover; opens below the nav bar, aligned to the start/center/end of the trigger\'s TopNav slot. Slots API w/ items+featured ReactNode props. Mobile drawer inline collapsible.',
  propDescriptions: {
    label: 'Trigger button visible label.',
    items: 'Menu items slot: typically TopNavMegaMenuItem, accepts any ReactNode.',
    featured: 'Featured content slot: after items on desktop (inline end; below them when the panel is narrow), below items in drawer.',
    delay: 'Show delay ms on hover.',
    hideDelay: 'Hide delay ms after mouse leaves.',
    onOpenChange: 'Fired on desktop open/close. For coordinating wrapper styles. Not called for drawer section expand/collapse.',
  },
};
