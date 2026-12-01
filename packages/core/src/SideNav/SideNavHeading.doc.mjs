// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'SideNavHeading',
  subComponentOf: 'SideNav',
  displayName: 'Side Nav Heading',
  isHiddenFromOverview: true,
  description: 'Product/suite/account heading with smart interaction boundary logic for links and a menu popover.',
  playground: {
    defaults: {heading: 'Acme Console', subheading: 'Production'},
  },
  props: [
    {
      name: 'heading',
      type: 'string',
      description: 'Product/app name.',
      required: true,
    },
    {
      name: 'icon',
      type: 'ReactNode',
      description: 'Product/app icon.',
      slotElements: [
        {
          __element: 'Icon',
          props: {
            icon: 'check',
            size: 'sm',
          },
        },
      ],
    },
    {
      name: 'headingHref',
      type: 'string',
      description: 'Link for the heading.',
    },
    {
      name: 'superheading',
      type: 'string',
      description: 'Text above the heading.',
    },
    {
      name: 'superheadingHref',
      type: 'string',
      description: 'Link for the superheading.',
    },
    {
      name: 'subheading',
      type: 'string',
      description: 'Text below the heading.',
    },
    {
      name: 'subheadingHref',
      type: 'string',
      description: 'Link for the subheading.',
    },
    {
      name: 'menu',
      type: 'ReactNode',
      description: 'Menu content rendered inside a popover.',
      slotElements: [
        {
          __element: 'Button',
          props: {
            label: 'Action',
            variant: 'ghost',
            size: 'sm',
          },
        },
      ],
    },
    {
      name: 'as',
      type: 'LinkComponentType',
      description: 'Custom link component for the icon link, the whole-heading link and, with `menu`, the heading link. It takes precedence over the link component set by LinkProvider. The superheading and subheading links, and the heading line when each line is its own link, use the Link component and do not receive it.',
    },
    {
      name: 'headerEndContent',
      type: 'ReactNode',
      description: 'Content at the trailing edge of the heading, after the text and, with `menu`, after the chevron. With `headingHref` it sits beside the link, not inside it. Useful for badges, status indicators, or compact action buttons. Hidden when collapsed.',
      slotElements: [
        {
          __element: 'Button',
          props: {
            label: 'Action',
            variant: 'ghost',
            size: 'sm',
          },
        },
      ],
    },
  ],
};

export const docsZh = {
  name: 'SideNavHeading',
  isHiddenFromOverview: true,
  displayName: 'Side Nav Heading',
  description: '产品/套件/账户头部，具有智能交互边界逻辑，支持链接和菜单弹出框。',
  props: [
    {
      name: 'heading',
      type: 'string',
      description: '产品/应用名称。',
      required: true,
    },
    {
      name: 'icon',
      type: 'ReactNode',
      description: '产品/应用图标。',
    },
    {
      name: 'headingHref',
      type: 'string',
      description: '标题的链接。',
    },
    {
      name: 'superheading',
      type: 'string',
      description: '标题上方的文本。',
    },
    {
      name: 'superheadingHref',
      type: 'string',
      description: '上方标题的链接。',
    },
    {
      name: 'subheading',
      type: 'string',
      description: '标题下方的文本。',
    },
    {
      name: 'subheadingHref',
      type: 'string',
      description: '下方标题的链接。',
    },
    {
      name: 'menu',
      type: 'ReactNode',
      description: '在弹出框内渲染的菜单内容。',
    },
    {
      name: 'as',
      type: 'LinkComponentType',
      description: '用于图标链接、整体标题链接以及（设置 `menu` 时）标题链接的自定义链接组件。优先于 LinkProvider 设置的链接组件。上方标题和下方标题链接，以及每行各自为链接时的标题行，使用 Link 组件，不接收此组件。',
    },
    {
      name: 'headerEndContent',
      type: 'ReactNode',
      description: '在标题尾部渲染的内容，位于文本之后；设置 `menu` 时位于箭头之后。设置 `headingHref` 时，它位于链接旁边，而不在链接内部。适用于徽章、状态指示器或紧凑操作按钮。折叠时隐藏。',
    },
  ],
};

export const docsDense = {
  name: 'SideNavHeading',
  isHiddenFromOverview: true,
  displayName: 'Side Nav Heading',
  description: 'Product/suite/account heading w/ smart interaction boundary logic for links + menu popover.',
  propDescriptions: {
    heading: 'Product/app name.',
    icon: 'Product/app icon.',
    headingHref: 'Link for heading.',
    superheading: 'Text above heading.',
    superheadingHref: 'Link for superheading.',
    subheading: 'Text below heading.',
    subheadingHref: 'Link for subheading.',
    menu: 'Menu content rendered inside popover.',
    as: 'Custom link component for icon link, whole-heading link, and heading link with menu. Super/subheading links, and the heading line when each line is its own link, use Link, not as.',
    headerEndContent: 'Content at trailing edge, after text (and chevron with menu); beside, not inside, a headingHref link. For badges, status, compact actions. Hidden when collapsed.',
  },
};
