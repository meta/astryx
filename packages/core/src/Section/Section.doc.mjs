// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Section container',
    required: true,
    description: 'Painted container that groups a page region.',
  },
  {
    name: 'Consumer content',
    required: false,
    description:
      'Caller-provided content rendered inside the section container.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Section',
  displayName: 'Section',
  group: 'Layout',
  category: 'Layout',
  keywords: [
    'section',
    'panel',
    'container',
    'group',
    'fieldset',
    'region',
    'block',
  ],
  props: [
    {
      name: 'variant',
      type: "'section' | 'transparent' | 'muted'",
      description: 'Background variant applied to the section container.',
      default: "'section'",
    },
    {
      name: 'width',
      type: 'SizeValue',
      description:
        'Width of the section; a number is interpreted as pixels, a string is used as-is.',
    },
    {
      name: 'height',
      type: 'SizeValue',
      description:
        'Height of the section; a number is interpreted as pixels, a string is used as-is.',
    },
    {
      name: 'maxWidth',
      type: 'SizeValue',
      description: 'Maximum width of the section.',
    },
    {
      name: 'minHeight',
      type: 'SizeValue',
      description: 'Minimum height of the section.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Content rendered inside the section.',
    },
    {
      name: 'dividers',
      type: "Array<'top' | 'bottom' | 'start' | 'end'>",
      description: 'Which sides of the section have divider borders.',
    },
    {
      name: 'padding',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        "Internal padding using the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). Use padding={0} for edge-to-edge content. When omitted, each edge takes the theme's per-edge or per-axis section padding, then the nearest ancestor Section's explicit padding (not across an overlay or a layout root such as AppShell), then the theme's section padding, then 4.",
      default: '4',
    },
    {
      name: 'paddingInline',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        'Inline (horizontal) padding override. Overrides only the inline-axis padding while preserving block padding from `padding` or the container theme default. Accepts the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10).',
    },
    {
      name: 'paddingInlineStart',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        'Inline-start padding override (left in LTR, right in RTL). Overrides paddingInline and padding on that edge only.',
    },
    {
      name: 'paddingInlineEnd',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        'Inline-end padding override (right in LTR, left in RTL). Overrides paddingInline and padding on that edge only.',
    },
    {
      name: 'paddingBlock',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        'Block (vertical) padding override. Overrides only the block-axis padding while preserving inline padding from `padding` or the container theme default. Accepts the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10).',
    },
    {
      name: 'paddingBlockStart',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        'Block-start (top) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.',
    },
    {
      name: 'paddingBlockEnd',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        'Block-end (bottom) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.',
    },
    {
      name: 'isScrollable',
      type: 'boolean',
      description:
        'Makes the section scroll its own overflow (overflow: auto) — the "this pane scrolls on its own" prop. The background and dividers stay put and the padding scrolls with the content. role, aria-label and aria-labelledby go to the scrolling surface. While it overflows, the surface is a Tab stop and, with no role, a group named by aria-label (or a translated "Content"). The section still needs a bounded height to scroll against: give it a height, or put it in a Stack that has one. Wrapped in a StackItem (a plain block box), give it height="100%" so it fills the item. Like isScrollable on LayoutContent and LayoutPanel, it names the region while it overflows; unlike them, it is also a Tab stop.',
      default: 'false',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value, not an inline style object.',
    },
  ],
  theming: {
    container: true,
    targets: [{className: 'astryx-section', visualProps: ['variant']}],
    derived: [{property: 'padding', expand: 'container'}],
  },
  usage: {
    anatomy,
    description:
      "Section is the correct way to create page regions and group related content on a page. Use it for settings groups, form sections, sidebar areas, or any time you need visual separation between parts of a page. If you are tempted to use a Card for a page section, use Section instead. Placed directly in a padded container (Card, Dialog, a parent Section), a Section reaches that container's inline edges, and its block edges when it is the first or last child.",
    bestPractices: [
      {
        guidance: true,
        description:
          'Use Section for page-level grouping: settings panels, form groups, sidebar regions. These are sections of a page, not discrete items.',
      },
      {
        guidance: true,
        description:
          'Start with the default variant. Use muted only to call attention to a specific region.',
      },
      {
        guidance: true,
        description:
          'Add dividers between same-background sections that need separation.',
      },
      {
        guidance: true,
        description:
          'Combine with a heading + Stack for a typical page section pattern.',
      },
      {
        guidance: false,
        description:
          'Use Card when you mean Section. Cards are for discrete items (one notification, one profile). Sections are for page regions.',
      },
      {
        guidance: true,
        description:
          "To center a Section, set marginInlineStart and marginInlineEnd to 'auto' in xstyle. If Astryx source is compiled in your app's own StyleX pass, the marginInline shorthand loses to Section's own inline margins.",
      },
    ],
  },
  examples: [
    {
      label: 'Center a Section with a maximum width',
      code: `import * as stylex from '@stylexjs/stylex';
import {Section} from '@astryxdesign/core/Section';

const styles = stylex.create({
  centered: {marginInlineStart: 'auto', marginInlineEnd: 'auto'},
});

function Page({children}: {children: React.ReactNode}) {
  return (
    <Section maxWidth={1280} xstyle={styles.centered}>
      {children}
    </Section>
  );
}`,
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'Section',
  displayName: 'Section',
  props: [
    {
      name: 'variant',
      type: "'section' | 'transparent' | 'muted'",
      description: '应用于区域容器的背景变体。',
      default: "'section'",
    },
    {
      name: 'width',
      type: 'SizeValue',
      description:
        '区域的宽度；数字类型会被解释为像素值，字符串类型按原样使用。',
    },
    {
      name: 'height',
      type: 'SizeValue',
      description:
        '区域的高度；数字类型会被解释为像素值，字符串类型按原样使用。',
    },
    {
      name: 'maxWidth',
      type: 'SizeValue',
      description: '区域的最大宽度。',
    },
    {
      name: 'minHeight',
      type: 'SizeValue',
      description: '区域的最小高度。',
    },
    {
      name: 'isScrollable',
      type: 'boolean',
      description:
        '让区域滚动自身的溢出内容（overflow: auto）。背景和分隔线保持不动，内边距随内容一起滚动。role、aria-label 和 aria-labelledby 会移到滚动表面上。内容溢出时，滚动表面可通过 Tab 键聚焦；未设置 role 时，它是一个分组（group），以 aria-label 命名，未设置时使用翻译后的 "Content"。区域仍需要有界的高度才能滚动：设置 height，或放入有高度的 Stack 中。包裹在 StackItem 中时，设置 height="100%" 以填满该元素。',
      default: 'false',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: '在区域内部渲染的内容。',
    },
    {
      name: 'dividers',
      type: "Array<'top' | 'bottom' | 'start' | 'end'>",
      description: '区域的哪些边具有分隔线边框。',
    },
    {
      name: 'padding',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        '使用间距比例的内部内边距（0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10）。使用 padding={0} 实现全宽内容。省略时，每条边依次取主题的单边或单轴区域内边距、最近的上层 Section 显式设置的 padding（不跨越浮层或 AppShell 等布局根）、主题的区域内边距，最后为 4。',
      default: '4',
    },
    {
      name: 'paddingInline',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        '行内（水平）方向内边距覆盖。仅覆盖行内轴内边距，同时保留来自 padding 或容器主题默认值的块内边距。使用间距比例（0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10）。',
    },
    {
      name: 'paddingInlineStart',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        '行内起始内边距覆盖（LTR 中为左侧，RTL 中为右侧）。仅在该边上覆盖 paddingInline 和 padding。',
    },
    {
      name: 'paddingInlineEnd',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        '行内结束内边距覆盖（LTR 中为右侧，RTL 中为左侧）。仅在该边上覆盖 paddingInline 和 padding。',
    },
    {
      name: 'paddingBlock',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        '块（垂直）方向内边距覆盖。仅覆盖块轴内边距，同时保留来自 padding 或容器主题默认值的行内内边距。使用间距比例（0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10）。',
    },
    {
      name: 'paddingBlockStart',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        '块起始（顶部）内边距，使用间距刻度。仅在该边上覆盖 paddingBlock 和 padding。',
    },
    {
      name: 'paddingBlockEnd',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description:
        '块结束（底部）内边距，使用间距刻度。仅在该边上覆盖 paddingBlock 和 padding。',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        '用于布局自定义的 StyleX 样式（外边距、定位、尺寸）。必须是 stylex.create() 的值，不能是内联样式对象。',
    },
  ],
  theming: {
    container: true,
    targets: [{className: 'astryx-section', visualProps: ['variant']}],
    derived: [{property: 'padding', expand: 'container'}],
  },
  usage: {
    anatomy,
    description:
      'Section 是创建页面区域、组织页面上相关内容的正确方式。可用于设置分组、表单分区、侧边栏区域，或任何需要在页面各部分之间形成视觉分隔的场景。如果你想用 Card 作为页面分区，请改用 Section。直接放在带内边距的容器（Card、Dialog、父级 Section）中时，Section 会延伸到该容器的行内边缘；作为第一个或最后一个子元素时，也会延伸到对应的块方向边缘。',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use Section for page-level grouping: settings panels, form groups, sidebar regions. These are sections of a page, not discrete items.',
      },
      {
        guidance: true,
        description:
          'Start with the default variant. Use muted only to call attention to a specific region.',
      },
      {
        guidance: true,
        description:
          'Add dividers between same-background sections that need separation.',
      },
      {
        guidance: true,
        description:
          'Combine with a heading + Stack for a typical page section pattern.',
      },
      {
        guidance: false,
        description:
          'Use Card when you mean Section. Cards are for discrete items (one notification, one profile). Sections are for page regions.',
      },
      {
        guidance: true,
        description:
          "要让 Section 居中，在 xstyle 中把 marginInlineStart 和 marginInlineEnd 设为 'auto'。如果 Astryx 源码在你的应用自己的 StyleX 编译中处理，marginInline 简写会输给 Section 自身的行内外边距。",
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Page-level container for grouping content into regions. Use INSTEAD of Card for settings panels, form groups, and page sections.',
  usage: {
    anatomy,
    description:
      "Section creates page regions. Use for settings groups, form sections, sidebar areas. If you want to visually separate a part of a page, use Section, not Card. Cards are for discrete items (one profile, one notification). Directly in a padded container (Card, Dialog, parent Section) it reaches the container's inline edges, and block edges as first/last child.",
    bestPractices: [
      {
        guidance: true,
        description:
          'Use Section for page-level grouping: settings panels, form groups, sidebar regions. Page sections, not discrete items.',
      },
      {
        guidance: true,
        description:
          'Start w/ default variant. Use muted only to call attention to a specific region.',
      },
      {
        guidance: true,
        description:
          'Add dividers between same-background sections that need separation.',
      },
      {
        guidance: true,
        description:
          'Combine w/ heading + Stack for typical page section pattern.',
      },
      {
        guidance: false,
        description:
          'Use Card when you mean Section. Cards = discrete items (one notification, one profile). Sections = page regions.',
      },
      {
        guidance: true,
        description:
          "Center: xstyle marginInlineStart + marginInlineEnd 'auto'. If Astryx source goes through your app's StyleX pass, marginInline shorthand loses to Section's inline margins.",
      },
    ],
  },
  propDescriptions: {
    variant: 'Background variant applied to section container.',
    width: 'Section width; number interpreted as pixels, string used as-is.',
    height: 'Section height; number interpreted as pixels, string used as-is.',
    maxWidth: 'Maximum width of section.',
    minHeight: 'Minimum height of section.',
    isScrollable:
      'Scrolls its own overflow; padding scrolls with content. role/aria-label go to the scrolling surface. While overflowing: a Tab stop; with no role, a group named by aria-label or "Content". Needs a bounded height.',
    children: 'Content rendered inside section.',
    dividers: 'Which sides of section have divider borders.',
    padding: 'Internal padding via spacing scale; 0 for edge-to-edge content.',
    paddingInline:
      'Inline-axis padding override; preserves block padding from padding/theme.',
    paddingInlineStart:
      'Inline-start (left in LTR) padding override; wins over paddingInline/padding on that edge.',
    paddingInlineEnd:
      'Inline-end (right in LTR) padding override; wins over paddingInline/padding on that edge.',
    paddingBlock:
      'Block-axis padding override; preserves inline padding from padding/theme.',
    paddingBlockStart:
      'Block-start (top) padding override; wins over paddingBlock/padding on that edge.',
    paddingBlockEnd:
      'Block-end (bottom) padding override; wins over paddingBlock/padding on that edge.',
    xstyle:
      'StyleX styles for layout customization; must be stylex.create() value.',
  },
};
