// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'IconNext',
  displayName: 'IconNext',
  category: 'Content',
  keywords: [
    'icon',
    'glyph',
    'topoicon',
    'weight',
    'filled',
    'duotone',
    'themeable icon',
    'svg',
  ],
  props: [
    {
      name: 'icon',
      type: 'IconName | NamespacedIconName | IconType | TopoiconGlyph',
      description:
        'What to draw. A semantic name, a namespaced name or an SVG component renders exactly as in Icon. A topoicon glyph (from topoiconGlyphs() or topoiconStarterGlyphs) is drawn from its topology and follows weight, variant, pixelGrid and size.',
      required: true,
    },
    {
      name: 'variant',
      type: "IconVariant | 'outline' | 'filled' | 'duotone'",
      description:
        "For a name: the theme's alternate artwork, as in Icon. For a glyph: the glyph variant. A variant the glyph does not ship draws its outline, with the same axes.",
      default: "'outline'",
    },
    {
      name: 'weight',
      type: "'inherit' | number | TopoiconTextType",
      description:
        "Glyph only. Stroke weight, as a CSS font weight. 'inherit' takes the weight of the text around the icon, from any CSS that sets it. A text type ('body', 'large', 'label', 'supporting', 'code', 'display-1' to 'display-3', 'heading-1' to 'heading-6') takes the theme's weight for that text. A number sets that weight. The drawing changes between 300 and 700, and stops earlier where a counter or gap would close. CSS cannot set the weight on a pixel grid, in another set, or for a glyph whose model has no weight limits, such as the filled starter glyphs. There a number is a value of the set's weight axis (100 to 900 in the mono set), and 'inherit' and a text type draw the set's default.",
      default: "'inherit'",
    },
    {
      name: 'pixelGrid',
      type: '0 | 8 | 10 | 12 | 16 | 24',
      description:
        'Glyph only. Draws the glyph on square cells across the frame. 0 draws it smooth.',
      default: '0',
    },
    {
      name: 'set',
      type: 'TopoiconSet',
      description:
        'Glyph only. The icon set that owns the axes: topoiconStandardSet (default), topoiconMonoSet, or a set from defineTopoiconSet / withTopoiconAxis.',
    },
    {
      name: 'axes',
      type: 'Record<string, number>',
      description:
        "Glyph only. Values for the glyph's own axes, such as a battery level. Undeclared axes are ignored. When set, the value wording becomes the accessible name unless label is given.",
    },
    {
      name: 'color',
      type: 'IconColor',
      description:
        'Colour role, as in Icon. Glyphs paint with currentColor; a duotone glyph washes its counters with --icon-wash (currentColor by default) at 45% opacity.',
      default: "'inherit'",
    },
    {
      name: 'size',
      type: "'xsm' | 'sm' | 'md' | 'lg'",
      description:
        'Size, as in Icon. For a glyph with an explicit size, the drawing is made for that pixel size: it grows into the frame and lands on whole pixels.',
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Accessible name, as in Icon. Omit it for a decorative icon. A glyph given `axes` is named by its value wording (for example "Battery 60%") unless `label` is set; `label=""` keeps it decorative.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: 'StyleX styles merged into the icon, as in Icon.',
    },
  ],
  theming: {
    targets: [{className: 'astryx-icon', visualProps: ['size', 'color']}],
  },
  usage: {
    description:
      'Experimental successor to Icon. It does everything Icon does and also draws topoicon glyphs: one glyph renders outline, filled or duotone, at any size and on a pixel grid, and its outline and duotone at every weight, with no separate file per variant. A filled glyph draws at its drawn weight when its model carries no weight limits for the filled variant, as the starter and gallery models do.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep glyph objects at module scope (topoiconGlyphs() once per model), so each render reuses the cached drawing.',
      },
      {
        guidance: true,
        description:
          'Put the icon inside the text it belongs to, such as a Heading, Text or Button, and omit weight, so the icon follows that text. For an icon beside the text, pass the text type (weight="heading-1").',
      },
      {
        guidance: true,
        description:
          'Set --icon-wash in CSS to colour the second tone of duotone glyphs; no new render is needed.',
      },
      {
        guidance: false,
        description:
          'Call topoiconGlyphs() inside a component render; it parses the model again.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'IconNext',
  displayName: 'IconNext',
  props: [
    {
      name: 'icon',
      type: 'IconName | NamespacedIconName | IconType | TopoiconGlyph',
      description:
        '要绘制的图标。语义名称、带命名空间的名称或 SVG 组件与 Icon 完全一致。topoicon 字形（来自 topoiconGlyphs() 或 topoiconStarterGlyphs）根据拓扑绘制，并跟随 weight、variant、pixelGrid 和 size。',
      required: true,
    },
    {
      name: 'variant',
      type: "IconVariant | 'outline' | 'filled' | 'duotone'",
      description:
        '对于名称：主题的替代图稿，与 Icon 相同。对于字形：字形变体。字形没有的变体会绘制其线框。',
      default: "'outline'",
    },
    {
      name: 'weight',
      type: "'inherit' | number | TopoiconTextType",
      description:
        "仅字形。笔画粗细，使用 CSS 字重。'inherit' 取图标周围文本的字重，无论由哪条 CSS 设置。文本类型（'body'、'large'、'label'、'supporting'、'code'、'display-1' 到 'display-3'、'heading-1' 到 'heading-6'）取主题中该文本的字重。数值直接设置字重。图形在 300 到 700 之间变化，若内部空白或间隙将要闭合则提前停止。在像素格上、使用其他图标集时，或模型没有为字形提供粗细限制时（如填充的入门字形），CSS 无法设置粗细：此时数值是图标集粗细轴的取值（mono 集为 100 到 900），'inherit' 和文本类型绘制图标集的默认粗细。",
      default: "'inherit'",
    },
    {
      name: 'pixelGrid',
      type: '0 | 8 | 10 | 12 | 16 | 24',
      description: '仅字形。在方形像素格上绘制字形。0 表示平滑绘制。',
      default: '0',
    },
    {
      name: 'set',
      type: 'TopoiconSet',
      description:
        '仅字形。拥有各个轴的图标集：topoiconStandardSet（默认）、topoiconMonoSet，或由 defineTopoiconSet / withTopoiconAxis 创建的集。',
    },
    {
      name: 'axes',
      type: 'Record<string, number>',
      description:
        '仅字形。字形自身轴的取值，例如电池电量。未声明的轴会被忽略。',
    },
    {
      name: 'color',
      type: 'IconColor',
      description:
        '颜色角色，与 Icon 相同。字形使用 currentColor 绘制；双色字形以 --icon-wash（默认 currentColor）按 45% 不透明度填充内部空白。',
      default: "'inherit'",
    },
    {
      name: 'size',
      type: "'xsm' | 'sm' | 'md' | 'lg'",
      description:
        '尺寸，与 Icon 相同。对于显式指定尺寸的字形，图形按该像素尺寸绘制：向边框内放大并对齐整像素。',
    },
    {
      name: 'label',
      type: 'string',
      description:
        '无障碍名称，与 Icon 相同。装饰性图标请省略。传入 `axes` 的字形会以其数值文字（例如 "Battery 60%"）命名，除非设置了 `label`；`label=""` 保持装饰性。',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: '合并到图标中的 StyleX 样式，与 Icon 相同。',
    },
  ],
  theming: {
    targets: [{className: 'astryx-icon', visualProps: ['size', 'color']}],
  },
  usage: {
    description:
      'Icon 的实验性继任者。它具备 Icon 的全部功能，并能绘制 topoicon 字形：同一个字形可以以线框、填充或双色、任意尺寸以及像素格渲染，线框和双色可用任意粗细，无需为每个变体单独提供文件。当模型没有为填充变体提供粗细限制时（如入门和图库模型），填充字形按其绘制粗细显示。',
    bestPractices: [
      {
        guidance: true,
        description:
          '把字形对象放在模块作用域（每个模型只调用一次 topoiconGlyphs()），以便每次渲染复用缓存的图形。',
      },
      {
        guidance: true,
        description:
          '把图标放在它所属的文本内（如 Heading、Text 或 Button）并省略 weight，图标便会跟随该文本的字重。若图标位于文本旁边，请传入文本类型（weight="heading-1"）。',
      },
      {
        guidance: true,
        description:
          '在 CSS 中设置 --icon-wash 来为双色字形的第二色着色，无需重新渲染。',
      },
      {
        guidance: false,
        description: '在组件渲染中调用 topoiconGlyphs()；这会重新解析模型。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Icon plus topoicon glyphs: one glyph outline/filled/duotone at any size or pixel grid; outline and duotone at any weight.',
  usage: docs.usage,
  propDescriptions: {
    icon: 'Name, namespaced name, SVG component (as Icon), or topoicon glyph.',
    variant: "Name: theme artwork. Glyph: 'outline' | 'filled' | 'duotone'.",
    weight:
      "Glyph: 'inherit' (default, the surrounding text's font weight), a number, or a text type ('label', 'heading-1') for the theme's weight of that text. Draws 300-700. Pixel grid, other sets and glyphs without weight limits: a number is an axis value; else the set's default.",
    pixelGrid: 'Glyph: 0 | 8 | 10 | 12 | 16 | 24 cells.',
    set: 'Glyph: icon set that owns the axes.',
    axes: "Glyph: values of the glyph's own axes.",
    color: 'Colour role, as Icon.',
    size: 'Size, as Icon; glyph geometry made for that px size.',
    label:
      'Accessible name; omit when decorative. With axes, a glyph is named by its value unless label is set; label="" stays decorative.',
    xstyle: 'StyleX styles, as Icon.',
  },
};
