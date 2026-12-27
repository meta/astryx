// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ContextMenuItem',
  subComponentOf: 'ContextMenu',
  displayName: 'Context Menu Item',
  isHiddenFromOverview: true,
  description: 'Menu item component for compound mode. Re-exported from DropdownMenuItem for discoverability.',
  props: [
    {
      name: 'icon',
      type: 'ReactNode | IconType',
      description: 'Icon to display before the label; pass a built-in meaning such as \'search\' (see `astryx docs icons`), an icon component, or an icon element.',
    },
    {
      name: 'label',
      type: 'ReactNode',
      description: 'Primary label text.',
      required: true,
    },
    {
      name: 'description',
      type: 'ReactNode',
      description: 'Secondary description text displayed below the label.',
    },
    {
      name: 'onClick',
      type: '(event: MouseEvent) => void',
      description:
        "Callback when the item is selected. A keyboard activation arrives as a synthesized click carrying the key's modifiers. On a row with `href` it runs before the browser navigates and is skipped for a modified click (⌘, Ctrl, Shift, Alt, middle button), which is left to the browser.",
    },
    {
      name: 'href',
      type: 'string',
      description:
        'Address the row navigates to. The row then renders as a real anchor with role="menuitem" (through LinkProvider), so a modified click or a middle click keeps the browser\'s meaning — a new tab — instead of running onClick.',
    },
    {
      name: 'target',
      type: "'_blank' | '_self'",
      description: 'Link target. Only used with href.',
    },
    {
      name: 'rel',
      type: 'string',
      description:
        'Link relationship. noopener noreferrer is added for target="_blank". Only used with href.',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Whether the row is unavailable. Disabled rows expose aria-disabled, remove link destinations, and suppress activation.',
      default: 'false',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description: 'Additional content rendered after the label and description.',
    },
    {
      name: 'hasCloseOnSelect',
      type: 'boolean',
      description:
        'Whether activating the item closes the menu. Set false for an action that reports its result on the item itself.',
      default: 'true',
    },
    {
      name: 'variant',
      type: "'default' | 'destructive'",
      description:
        "Visual variant. 'destructive' renders the label, description, and icon in the error color for dangerous actions (e.g. Delete).",
      default: "'default'",
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: 'StyleX styles for layout customization.',
    },
    {
      name: 'ref',
      type: 'React.Ref<HTMLElement>',
      description:
        'Ref forwarded to the row root, the element carrying role="menuitem". Register the row with an element-keyed observer or overlay.',
    },
  ],
  playground: {
    defaults: {
      label: 'Edit',
      description: 'Modify this item',
    },
  },
};

export const docsZh = {
  name: 'ContextMenuItem',
  isHiddenFromOverview: true,
  displayName: 'Context Menu Item',
  description: '复合模式的菜单项组件。从 DropdownMenuItem 重新导出以便发现。',
  props: [
    {
      name: 'icon',
      type: 'ReactNode | IconType',
      description: '显示在标签前的图标；可传内置含义（如 \'search\'，见 `astryx docs icons`）、图标组件或图标元素。',
    },
    {
      name: 'label',
      type: 'ReactNode',
      description: '主标签文本。',
      required: true,
    },
    {
      name: 'description',
      type: 'ReactNode',
      description: '显示在标签下方的次要描述文本。',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description: '在标签和描述之后渲染的附加内容。',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: '根容器的 StyleX 样式。',
    },
    {name: 'onClick', type: '(event: MouseEvent) => void', description: '选中该项时的回调。键盘激活以携带按键修饰键的合成点击到达。在带 `href` 的行上，它在浏览器导航前运行；带修饰键的点击（⌘、Ctrl、Shift、Alt、中键）会跳过它，交给浏览器处理。'},
    {name: 'href', type: 'string', description: '该行导航到的地址。此时行渲染为带 role="menuitem" 的真实锚点（经由 LinkProvider），因此修饰键点击或中键点击保留浏览器的含义（新标签页），而不运行 onClick。'},
    {name: 'target', type: "'_blank' | '_self'", description: '链接目标。仅在设置 href 时使用。'},
    {name: 'rel', type: 'string', description: '链接关系。target="_blank" 时自动添加 noopener noreferrer。仅在设置 href 时使用。'},
    {name: 'isDisabled', type: 'boolean', description: '该行是否不可用。禁用的行暴露 aria-disabled、移除链接目标并阻止激活。', default: 'false'},
    {name: 'hasCloseOnSelect', type: 'boolean', description: '激活该项时是否关闭菜单。对在该项上报告结果的操作设为 false。', default: 'true'},
    {name: 'variant', type: "'default' | 'destructive'", description: "视觉变体。'destructive' 以错误色渲染标签、描述和图标，用于危险操作（如删除）。", default: "'default'"},
  ],
};

export const docsDense = {
  name: 'ContextMenuItem',
  isHiddenFromOverview: true,
  displayName: 'Context Menu Item',
  description: 're-exported DropdownMenuItem for compound mode',
  propDescriptions: {
    icon: 'icon before label; built-in meaning OK, e.g. \'search\' (`astryx docs icons`), or icon component/element.',
    label: 'primary label text',
    description: 'secondary text below label',
    endContent: 'additional content after label+description',
    xstyle: 'StyleX styles for root container',
    onClick: 'on select; keyboard = synthesized click w/ modifiers; with href runs before navigation, skipped for modified/middle click (browser handles)',
    href: 'row navigates here; renders a real anchor w/ role="menuitem" via LinkProvider, so modified/middle click opens a new tab',
    target: 'link target; only with href',
    rel: 'link rel; noopener noreferrer added for target="_blank"; only with href',
    isDisabled: 'unavailable: aria-disabled, no link destination, no activation',
    hasCloseOnSelect: 'close menu on activate; false for an action that reports its result on the item',
    variant: "visual variant; 'destructive' = error color label/description/icon for dangerous actions",
  },
};
