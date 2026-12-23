// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ReferenceTranslationDoc} */

export const docsZh = {
  description:
    '如何使用和创建主题：请参阅"使用主题"了解如何应用主题，参阅"创作主题"了解如何创建和自定义主题。',
  sections: [
    {
      section: 'Make or change a theme',
      title: '创建或修改主题',
      content: [
        {
          type: 'prose',
          text: '在主题文件中创建或修改主题，不要写在页面代码里。要修改已安装的主题，请扩展它（在 `defineTheme` 中使用 `extends`）；要新建主题，`{@command theme template <path>}` 会写出一个带注释、解释每个字段的主题文件。每次修改后用 `{@command theme build <file>}` 构建。步骤：{@link generic:author-a-theme}。',
        },
      ],
    },
    {
      section: 'Look after each change',
      title: '每次修改后查看',
      content: [
        {
          type: 'prose',
          text: '每次修改后，重新构建并在两种颜色模式下查看应用，包括你没有写的状态：查看之前，主题修改不算完成。`{@command doctor}` 会检查已添加的本地主题中每项设置都按所写的样子显示。',
        },
      ],
    },
    {
      section: 'A denser or roomier app',
      title: '更紧凑或更宽松的应用',
      content: [
        {
          type: 'prose',
          text: '更紧凑或更宽松的应用也是主题修改，而不是页面代码：在主题中修改间距和控件高度令牌（`tokens` 中的 `--spacing-*`、`--size-element-*`），或在 `components` 中修改容器的 `padding`，然后重新构建并再次查看。参见 {@link generic:layout-spacing}。',
        },
      ],
    },
    {
      section: 'One kind of part',
      title: '某一类部件',
      content: [
        {
          type: 'prose',
          text: '修改某一类部件（侧边栏、它的选中项、表单中的间距）也是主题修改，而不是某个页面上的属性或样式：在主题的 `components` 块中为该组件设置样式（`base`、`variant:<value>`，或 `:hover` 等状态），然后重新构建。`{@command component <Name> --detail full}` 会列出组件读取的公开 CSS 变量。',
        },
      ],
    },
    {
      section: 'No app yet',
      title: '还没有应用',
      content: [
        {
          type: 'prose',
          text: '主题只在应用中显示。创建一个 React 应用，在其中运行 `{@command init}`，用 `{@command template <name> <path>}` 搭建页面，并用主题包裹该页面。如何使用和创建主题：请参阅"使用主题"了解如何应用主题，参阅"创作主题"了解如何创建和自定义主题。',
        },
      ],
    },
    {
      section: 'Share a theme with other teams',
      title: '与其他团队共享主题',
      content: [
        {
          type: 'prose',
          text: '要发布主题供其他团队使用，请把它放在一个包里：包的 themes 文件夹存放主题，用 `{@command theme build}` 构建，并像其他包一样发布。其他团队安装这个包后运行 `{@command theme add <name> --package <package>}`。参见 {@link generic:add-a-theme}。',
        },
      ],
    },
    {
      section: 'Wrap your app in a theme',
      title: '为应用添加主题',
      content: [
        {
          type: 'prose',
          text: "安装主题包，用 `<Theme>`（`import {Theme} from '@astryxdesign/core/theme'`）包裹应用，选择浅色或深色模式。完整指南——可用主题、集成主题、深色模式、嵌套主题和生产构建——请参阅 {@link generic:use-a-theme}。",
        },
      ],
    },
    {
      section: 'Create a custom theme',
      title: '创建自定义主题',
      content: [
        {
          type: 'prose',
          text: '使用 `defineTheme` 进行令牌覆盖、比例配置和组件样式覆盖。完整指南——调色板生成、扩展主题、自适应规则、自定义变体和生产构建——请参阅 {@link generic:author-a-theme}。',
        },
        null,
        {
          type: 'prose',
          text: '要新建一套协调的颜色系统，请运行 `{@command theme palette generate palette.config.json --out palette.generated.ts}`。审核并提交生成的调色板模块和收据，导入它的 `palette` 导出，再让语义令牌引用稳定的色阶。重新生成已接受的调色板时，所有保留这些引用的映射令牌会一并更新；生成操作不会改写主题。',
        },
        null,
      ],
    },
    {
      section: 'Icon sizes',
      title: '图标尺寸',
      content: [
        {
          type: 'prose',
          text: "主题在样式表中设置每个 Icon 尺寸的大小：在 `components.icon['size:sm']`（或 `xsm`、`md`、`lg`）上设置 `width` 和 `height`，即可调整该尺寸的图标，语义图标名称和直接传给 `Icon` 的 SVG 组件都适用。请使用 `px` 或 `rem` 设置尺寸：语义图标会据此设置自身的字号，因此 `em` 值也会放大它的外框。主题未设置的尺寸在 16px 根字号下保持 12、16、20 或 24px（`xsm`、`sm`、`md`、`lg`），并随根字号缩放；`rem` 可保留这种缩放。四个尺寸名称是固定的。",
        },
        null,
      ],
    },
    {
      section: 'Dark mode',
      title: '深色模式',
      content: [
        {
          type: 'prose',
          text: "在令牌值中使用 [浅色, 深色] 元组来自动切换模式。在 Theme 上使用 mode='system'（默认）来跟随操作系统偏好。完整指南：{@link generic:use-a-theme}。",
        },
      ],
    },
    {
      section: 'Integration themes',
      title: '集成主题',
      content: [
        {
          type: 'prose',
          text: '安装集成后，Astryx 会自动发现它的主题。用 `{@command theme add <name> --package <integration>}` 导入其中一个。只有需要独立的源码分支时才使用 `theme eject`。完整步骤请参阅 {@link generic:use-a-theme}。',
        },
      ],
    },
  ],
};
