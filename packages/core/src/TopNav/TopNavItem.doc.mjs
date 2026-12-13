// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TopNavItem',
  subComponentOf: 'TopNav',
  displayName: 'Top Nav Item',
  isHiddenFromOverview: true,
  description: 'Navigation link item for use in TopNav startContent: renders as an anchor with hover and selected states. With onClick and no href it is an action that behaves as a button.',
  playground: {
    defaults: {label: 'Projects', href: '#', isSelected: true},
  },
  props: [
    {
      name: 'label',
      type: 'string',
      description: 'Accessible label for the nav item. Rendered as visible text by default. When isIconOnly is true, used as aria-label instead. On an item that is not icon-only, setting children drops label: it is neither rendered nor used as a name, so children must carry the accessible name.',
      required: true,
    },
    {
      name: 'href',
      type: 'string',
      description: 'Navigation target URL.',
    },
    {
      name: 'onClick',
      type: 'React.MouseEventHandler<HTMLAnchorElement>',
      description: 'Click handler. Without href the item becomes an action: role="button", one Tab stop, Enter activates on key down and Space on key up. With isDisabled it stays focusable, is announced as disabled, and does nothing.',
    },
    {
      name: 'target',
      type: 'string',
      description: 'Where to open the linked document. Dropped when isDisabled is true.',
    },
    {
      name: 'rel',
      type: 'string',
      description: 'Link relationship.',
    },
    {
      name: 'download',
      type: 'string | boolean',
      description:
        'Causes the browser to download the linked URL. A string suggests the file name.',
    },
    {
      name: 'referrerPolicy',
      type: 'HTMLAttributeReferrerPolicy',
      description: 'Referrer policy for the link.',
    },
    {
      name: 'isSelected',
      type: 'boolean',
      description: 'Whether this nav item is currently selected. Sets aria-current="page" and applies highlighted styles.',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: 'Whether the nav item is disabled. Sets aria-disabled, drops href/target so the item cannot navigate, and prevents interaction.',
      default: 'false',
    },
    {
      name: 'isIconOnly',
      type: 'boolean',
      description: 'Renders the item as a square icon-only element. When true, label becomes the aria-label and visible text is hidden. Requires icon to be set.',
      default: 'false',
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description:
        'Size of the item in the drawer, where it sets height and padding. No effect in the horizontal bar.',
      default: "'md'",
    },
    {
      name: 'icon',
      type: 'ReactNode',
      description: 'Optional icon to display before the label.',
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
      name: 'children',
      type: 'ReactNode',
      description: 'Custom content to render instead of the label text. It replaces label entirely, so it must carry the accessible name. Not rendered when isIconOnly is true.',
    },
    {
      name: 'as',
      type: 'LinkComponentType',
      description: 'Custom component to render instead of <a>. Overrides the provider-level default set by LinkProvider. Must accept href, className, style, and children props.',
    },
  ],
};

export const docsZh = {
  name: 'TopNavItem',
  isHiddenFromOverview: true,
  displayName: 'Top Nav Item',
  description: '用于 TopNav startContent 的导航链接项，渲染为具有悬停和选中状态的锚点。提供 onClick 但没有 href 时，它是一个行为与按钮相同的操作项。',
  props: [
    {
      name: 'label',
      type: 'string',
      description: '导航项的无障碍标签。默认作为可见文本渲染；isIconOnly 为 true 时改用作 aria-label。对于非仅图标项，设置 children 后 label 既不渲染也不用作名称，因此 children 必须提供无障碍名称。',
      required: true,
    },
    {
      name: 'href',
      type: 'string',
      description: '导航目标 URL。',
    },
    {
      name: 'isSelected',
      type: 'boolean',
      description: '此导航项是否为当前选中状态。设置 aria-current="page" 并应用高亮样式。',
      default: 'false',
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: '导航项是否被禁用。设置 aria-disabled，移除 href/target 使其无法导航，并阻止交互。',
      default: 'false',
    },
    {
      name: 'icon',
      type: 'ReactNode',
      description: '标签前显示的可选图标。',
    },
    {
      name: 'isIconOnly',
      type: 'boolean',
      description: '将项目渲染为方形的仅图标元素。为 true 时 label 变为 aria-label，可见文本被隐藏。需要设置 icon。',
      default: 'false',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: '替代标签文本渲染的自定义内容。它完全替代 label，因此必须提供无障碍名称。isIconOnly 为 true 时不渲染。',
    },
    {
      name: 'as',
      type: 'LinkComponentType',
      description: '替代 <a> 渲染的自定义组件。覆盖 LinkProvider 设置的提供者级别默认值。必须接受 href、className、style 和 children 属性。',
    },
    {name: 'onClick', type: 'React.MouseEventHandler<HTMLAnchorElement>', description: '点击处理函数。没有 href 时该项成为操作：role="button"，一个 Tab 停靠点，Enter 在按下时激活，Space 在松开时激活。设置 isDisabled 时仍可聚焦，被播报为禁用，且不执行任何操作。'},
    {name: 'target', type: 'string', description: '打开链接文档的位置。isDisabled 为 true 时丢弃。'},
    {name: 'rel', type: 'string', description: '链接关系。'},
    {name: 'download', type: 'string | boolean', description: '让浏览器下载链接的 URL。字符串为建议的文件名。'},
    {name: 'referrerPolicy', type: 'HTMLAttributeReferrerPolicy', description: '链接的 Referrer 策略。'},
    {name: 'size', type: "'sm' | 'md' | 'lg'", description: '该项在抽屉中的尺寸，设置高度和内边距。在水平栏中无效。', default: "'md'"},
  ],
};

export const docsDense = {
  name: 'TopNavItem',
  isHiddenFromOverview: true,
  displayName: 'Top Nav Item',
  description: 'Nav link for TopNav startContent; renders as anchor w/ hover+selected states.',
  propDescriptions: {
    label: 'Visible text or aria-label when isIconOnly is true. Not icon-only + children set: label unused; children must carry the name.',
    onClick: 'Click handler. No href → action: role=button, Enter (keydown)/Space (keyup) activate; isDisabled keeps it focusable + inert.',
    target: 'Link target; dropped when disabled.',
    rel: 'Link rel.',
    download: 'Download the linked URL.',
    referrerPolicy: 'Link referrer policy.',
    size: 'No effect in the horizontal bar; drawer item height/padding.',
    href: 'Navigation URL.',
    isSelected: 'Sets aria-current="page"+highlighted styles.',
    isDisabled: 'Sets aria-disabled, drops href/target (no navigation), prevents interaction.',
    icon: 'Icon before label.',
    children: 'Custom content instead of label text; replaces label, so it must carry the a11y name. Not rendered when isIconOnly.',
    as: 'Custom link component. Overrides LinkProvider default. Must accept href, className, style, children.',
    isIconOnly: 'square icon-only item; label becomes aria-label, text hidden; requires icon',
  },
};
