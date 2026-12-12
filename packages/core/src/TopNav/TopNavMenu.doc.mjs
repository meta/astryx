// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TopNavMenu',
  subComponentOf: 'TopNav',
  displayName: 'Top Nav Menu',
  description:
    'Navigation item that displays a hover-triggered popover menu with rich items containing an icon, title, and optional description.',
  // The trigger is a bar item: the preview draws it in a TopNav.
  playground: {
    wrapper: {component: 'TopNav'},
    defaults: {
      label: 'Products',
      items: [
        {
          title: 'Analytics',
          description: 'Usage metrics and trends',
          href: '#',
        },
        {title: 'Automation', description: 'Workflows and rules', href: '#'},
        {title: 'Billing', href: '#'},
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
      type: 'TopNavMenuItemData[]',
      description:
        "Menu items to display in the hover popover. Each item: title (required; the key is title, not label), description?, icon?, href?, onClick?, hasCloseOnSelect? (default true). Item href values follow the shared navigation rule described on Link; rejected destinations remain visible without navigation. In the popover an item with a non-empty accepted href is a plain anchor, so a LinkProvider router component does not apply and the browser follows the link itself (a page URL loads a new page); in drawer mode (the AppShell mobile drawer, or a TopNav in drawer render mode) the same item renders through the LinkProvider link. Picking an item with the keyboard, a finger or a pen closes the menu and returns focus to the trigger (a mouse pick leaves it open); set the item's `hasCloseOnSelect` to false to keep the menu open for an action that reports its result on the item. hasCloseOnSelect applies to the desktop menu only: in the AppShell mobile drawer any pick closes the drawer, except a modified click on a link.",
      required: true,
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
      description:
        'Delay in milliseconds before hiding the menu after the mouse leaves.',
      default: '200',
    },
  ],
};

export const docsZh = {
  name: 'TopNavMenu',
  displayName: 'Top Nav Menu',
  description:
    '导航项，在悬停时显示弹出菜单，包含带图标、标题和可选描述的丰富菜单项。',
  props: [
    {
      name: 'label',
      type: 'string',
      description: '触发按钮的可见标签。',
      required: true,
    },
    {
      name: 'items',
      type: 'TopNavMenuItemData[]',
      description:
        '在悬停弹出框中显示的菜单项。每一项包含：title（必填；键名是 title 而不是 label）、description?、icon?、href?、onClick?、hasCloseOnSelect?（默认 true）。项的 href 遵循 Link 中描述的共享导航规则；被拒绝的目标仍然可见，但不会导航。弹出框中带有非空且已接受 href 的项是普通锚点，LinkProvider 的路由组件不会生效，由浏览器自行打开链接（页面 URL 会加载新页面）；在抽屉模式下（AppShell 移动端抽屉，或处于抽屉渲染模式的 TopNav），同一项通过 LinkProvider 链接渲染。用键盘、手指或触控笔选择一项会关闭菜单并把焦点还给触发按钮（鼠标选择则保持打开）；如需让菜单保持打开，把该项的 `hasCloseOnSelect` 设为 false。hasCloseOnSelect 仅作用于桌面菜单：在 AppShell 移动抽屉中，选择任何一项都会关闭抽屉（对链接的修饰键点击除外）。',
      required: true,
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
      default: '200',
    },
  ],
};

export const docsDense = {
  name: 'TopNavMenu',
  displayName: 'Top Nav Menu',
  description:
    'Nav item w/ hover-triggered popover menu containing rich items w/ icon, title, optional description.',
  propDescriptions: {
    label: 'Trigger button visible label.',
    items:
      'Menu items in hover popover. Item: {title (required, not label), description?, icon?, href?, onClick?, hasCloseOnSelect? (default true)}. href follows the Link navigation rule; rejected destinations do not navigate. Popover items with a non-empty accepted href are plain <a> (no LinkProvider; browser follows the link); drawer-mode href items use the LinkProvider link. A keyboard/finger/pen pick closes the menu, focus to trigger (mouse keeps it open); item hasCloseOnSelect=false keeps it open (desktop only; in the AppShell mobile drawer any pick closes the drawer, modified link clicks excepted).',
    delay: 'Show delay ms on hover.',
    hideDelay: 'Hide delay ms after mouse leaves.',
  },
};
