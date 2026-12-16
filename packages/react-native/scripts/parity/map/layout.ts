// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: Layout, Stack, HStack, VStack, Grid, Center, AspectRatio, FormLayout, ScrollableArea, Resizable, Carousel, Divider, SizeContext, VisuallyHidden.
 * Most of this family is layout only; what core sets as a token here is spacing (the Stack gap scale, the Layout
 * padding scale every container shares, FormLayout and Carousel gaps), the Divider/Resizable/Layout lines and the
 * Carousel control pill. React Native draws every container padding and stack gap from one table set,
 * Stack/Stack.styles.ts `useStackStyles` (read by Layout regions, Center, Section, ScrollableArea through
 * Layout/internal/spacing.tsx and by Carousel directly).
 */
import type {ParityEntry} from '../compare';

const STEPS = [
  '0',
  '0.5',
  '1',
  '1.5',
  '2',
  '3',
  '4',
  '5',
  '6',
  '8',
  '10',
] as const;
const CAROUSEL_GAPS = ['0', '0.5', '1', '1.5', '2', '3', '4'] as const;
const STACK = 'Stack/Stack.styles.ts#useStackStyles';
const PAD = 'Layout';
const DIV = 'Divider/Divider.tsx';
const RDIV = 'Divider/Divider.styles.ts#useDividerStyles';
const RH = 'Resizable/ResizeHandle.tsx#styles';
const RRH = 'Resizable/ResizeHandle.styles.ts#useResizeHandleStyles';
const FL = 'FormLayout/FormLayout.tsx#styles';
const RFL = 'FormLayout/FormLayout.styles.ts#useFormLayoutStyles';

/** Core padding table (Layout/padding.stylex.ts; `paddingStyles` in its own module) → the React Native stack table that draws the same prop. */
const PADDING_TABLES: ReadonlyArray<readonly [core: string, rn: string]> = [
  ['paddingStyles.stylex.ts#paddingStyles', 'padding'],
  ['padding.stylex.ts#paddingInlineStyles', 'paddingInline'],
  ['padding.stylex.ts#paddingInlineStartStyles', 'paddingInlineStart'],
  ['padding.stylex.ts#paddingInlineEndStyles', 'paddingInlineEnd'],
  ['padding.stylex.ts#paddingBlockStyles', 'paddingBlock'],
  ['padding.stylex.ts#paddingBlockStartStyles', 'paddingBlockStart'],
  ['padding.stylex.ts#paddingBlockEndStyles', 'paddingBlockEnd'],
];

const stackGap = (component: string, hook: string): ParityEntry[] =>
  STEPS.map((step): ParityEntry => ({
    component,
    part: 'gap',
    variant: `gap=${step}`,
    core: [`Stack/stack.stylex.ts#gapStyles.${step}`],
    rn: [`${hook}.gap.${step}`],
    only: ['gap'],
  }));

export const LAYOUT_ENTRIES: readonly ParityEntry[] = [
  // Stack gap scale (Stack, HStack and VStack share one engine; HStack/VStack re-export the same hook).
  ...stackGap('Stack', STACK),
  ...stackGap('HStack', 'HStack/HStack.styles.ts#useHStackStyles'),
  ...stackGap('VStack', 'VStack/VStack.styles.ts#useVStackStyles'),

  // Container padding scale: core Layout/padding.stylex.ts, used by Stack, Center, Section, ScrollableArea and the
  // Layout regions' padding props.
  ...PADDING_TABLES.flatMap(([core, rn]) =>
    STEPS.map((step): ParityEntry => ({
      component:
        'Layout (container padding: Stack, Center, Section, ScrollableArea, Layout regions)',
      part: 'padding',
      variant: `${rn}=${step}`,
      core: [`${PAD}/${core}.${step}`],
      rn: [`${STACK}.${rn}.${step}`],
      only: ['padding'],
    })),
  ),
  // Region default inset: core writes `var(--layout-padding-…, {$space.s4})` (spacing 4 when neither the Layout nor
  // an enclosing container sets one); React Native draws LAYOUT_DEFAULT_INSET through the stack padding table.
  ...(
    [
      ['LayoutContent', 'Layout/LayoutContent.tsx#styles.content'],
      ['LayoutHeader', 'Layout/LayoutHeader.tsx#styles.inner'],
      ['LayoutFooter', 'Layout/LayoutFooter.tsx#styles.inner'],
      ['LayoutPanel', 'Layout/LayoutPanel.tsx#styles.panel'],
    ] as const
  ).map(([part, ref]): ParityEntry => ({
    component: 'Layout',
    part: `${part} default inset`,
    variant: 'no padding set (spacing 4)',
    core: [ref],
    rn: [`${STACK}.padding.4`],
    only: ['padding'],
  })),
  {
    component: 'Layout',
    part: 'LayoutHeader divider',
    variant: 'hasDivider',
    core: ['Layout/LayoutHeader.tsx#styles.divider'],
    rn: ['Layout/LayoutHeader.styles.ts#useLayoutHeaderStyles.divider'],
    only: ['borderBottomWidth', 'borderBottomColor'],
    fixed: {borderBottomWidth: '$size.borderWidth'},
  },
  {
    component: 'Layout',
    part: 'LayoutFooter divider',
    variant: 'hasDivider',
    core: ['Layout/LayoutFooter.tsx#styles.divider'],
    rn: ['Layout/LayoutFooter.styles.ts#useLayoutFooterStyles.divider'],
    only: ['borderTopWidth', 'borderTopColor'],
    fixed: {borderTopWidth: '$size.borderWidth'},
  },
  {
    component: 'Layout',
    part: 'LayoutPanel divider',
    variant: 'start panel (divider on its end edge)',
    core: ['Layout/LayoutPanel.tsx#styles.dividerEnd'],
    rn: ['Layout/LayoutPanel.styles.ts#useLayoutPanelStyles.divider.end'],
    only: ['borderEndWidth', 'borderEndColor'],
    fixed: {borderEndWidth: '$size.borderWidth'},
  },
  {
    component: 'Layout',
    part: 'LayoutPanel divider',
    variant: 'end panel (divider on its start edge)',
    core: ['Layout/LayoutPanel.tsx#styles.dividerStart'],
    rn: ['Layout/LayoutPanel.styles.ts#useLayoutPanelStyles.divider.start'],
    only: ['borderStartWidth', 'borderStartColor'],
    fixed: {borderStartWidth: '$size.borderWidth'},
  },

  // Divider.
  ...(['subtle', 'strong'] as const).map((variant): ParityEntry => ({
    component: 'Divider',
    part: 'line',
    variant: `horizontal, variant=${variant}`,
    core: [`${DIV}#lineStyles.horizontalLine`, `${DIV}#lineStyles.${variant}`],
    rn: [`${RDIV}.line.horizontal`, `${RDIV}.variant.${variant}`],
  })),
  ...(['subtle', 'strong'] as const).map((variant): ParityEntry => ({
    component: 'Divider',
    part: 'line',
    variant: `vertical, variant=${variant}`,
    core: [`${DIV}#lineStyles.verticalLine`, `${DIV}#lineStyles.${variant}`],
    rn: [`${RDIV}.line.vertical`, `${RDIV}.variant.${variant}`],
    only: ['backgroundColor', 'width'],
  })),
  {
    component: 'Divider',
    part: 'row',
    variant: 'horizontal, labelled',
    core: [`${DIV}#baseStyles.horizontal`],
    rn: [`${RDIV}.root.horizontal`],
    only: ['gap', 'padding'],
    fixed: {gap: '$space.s2'},
  },
  {
    component: 'Divider',
    part: 'column',
    variant: 'vertical, labelled',
    core: [`${DIV}#baseStyles.vertical`],
    rn: [`${RDIV}.root.vertical`],
    only: ['gap', 'padding'],
    fixed: {gap: '$space.s2'},
  },
  {
    component: 'Divider',
    part: 'label',
    variant: 'horizontal',
    core: [`${DIV}#labelStyles.label`],
    rn: [`${RDIV}.label`],
    fixed: {paddingInline: '—'},
  },
  {
    component: 'Divider',
    part: 'label',
    variant: 'vertical',
    core: [`${DIV}#labelStyles.label`, `${DIV}#labelStyles.verticalLabel`],
    rn: [`${RDIV}.label`, `${RDIV}.labelVertical`],
    fixed: {paddingBlock: '—'},
  },

  // FormLayout.
  {
    component: 'FormLayout',
    part: 'field spacing',
    variant: 'direction=vertical',
    core: [`${FL}.base`],
    rn: [`${RFL}.direction.vertical`],
  },
  {
    component: 'FormLayout',
    part: 'field spacing',
    variant: 'direction=horizontal',
    core: [`${FL}.base`, `${FL}.horizontal`],
    rn: [`${RFL}.direction.horizontal`],
    fixed: {gap: '$space.s3'},
  },
  {
    component: 'FormLayout',
    part: 'field spacing',
    variant:
      'direction=horizontal-labels, collapsed (window ≤ 480, or large text)',
    core: [
      `${FL}.base`,
      {ref: `${FL}.horizontalLabels`, pseudo: '@media (max-width: 480px)'},
    ],
    rn: [`${RFL}.direction.horizontal-labels`],
  },
  {
    component: 'FormLayout',
    part: 'field spacing',
    variant: 'direction=horizontal-labels, labels beside (window > 480)',
    core: [`${FL}.base`, `${FL}.horizontalLabels`],
    rn: [`${RFL}.direction.horizontal-labels`, `${RFL}.besideLabels`],
    only: ['gap'],
    fixed: {rowGap: '$space.s4'},
  },

  // Resizable (ResizeHandle).
  {
    component: 'Resizable',
    part: 'divider line',
    variant: 'vertical handle (between stacked panels), rest',
    core: [`${RH}.handle`, `${RH}.vertical`],
    rn: [`${RRH}.vertical`, `${RRH}.divider`],
    fixed: {height: '$size.borderWidth'},
  },
  {
    component: 'Resizable',
    part: 'divider line',
    variant: 'horizontal handle (between side-by-side panels), rest',
    core: [`${RH}.handle`, `${RH}.horizontal`],
    rn: [`${RRH}.horizontal`, `${RRH}.divider`],
    only: ['backgroundColor', 'width'],
    fixed: {width: '$size.borderWidth'},
  },
  {
    component: 'Resizable',
    part: 'divider line',
    variant: 'dragging',
    core: [`${RH}.handle`, `${RH}.vertical`, `${RH}.handleActive`],
    rn: [`${RRH}.vertical`, `${RRH}.divider`, `${RRH}.dividerActive`],
  },
  {
    component: 'Resizable',
    part: 'pill',
    variant: 'vertical handle, visible',
    core: [`${RH}.pill`, `${RH}.pillVertical`, `${RH}.pillVisible`],
    rn: [`${RRH}.pill`, `${RRH}.pillVertical`],
    only: ['backgroundColor', 'borderRadius', 'height', 'width', 'opacity'],
  },
  {
    component: 'Resizable',
    part: 'pill',
    variant: 'horizontal handle, visible',
    core: [`${RH}.pill`, `${RH}.pillHorizontal`, `${RH}.pillVisible`],
    rn: [`${RRH}.pill`, `${RRH}.pillHorizontal`],
    only: ['backgroundColor', 'borderRadius', 'height', 'width', 'opacity'],
  },
  {
    component: 'Resizable',
    part: 'pill',
    variant: 'dragging',
    core: [`${RH}.pill`, `${RH}.pillVertical`, `${RH}.pillActive`],
    rn: [`${RRH}.pill`, `${RRH}.pillVertical`, `${RRH}.pillActive`],
    only: ['backgroundColor', 'borderRadius', 'height', 'opacity'],
  },

  // Carousel.
  ...CAROUSEL_GAPS.map((step): ParityEntry => ({
    component: 'Carousel',
    part: 'item row',
    variant: `gap=${step}`,
    core: [`Carousel/Carousel.tsx#gapStyles.${step}`],
    rn: [`${STACK}.gap.${step}`],
    only: ['gap'],
  })),
  ...STEPS.map((step): ParityEntry => ({
    component: 'Carousel',
    part: 'item row',
    variant: `padding=${step}`,
    core: [`Carousel/Carousel.tsx#paddingStyles.${step}`],
    rn: [`${STACK}.paddingInline.${step}`],
    only: ['padding'],
  })),
  {
    component: 'Carousel',
    part: 'previous/next control pill',
    variant: 'rest (button inside: ghost, sm)',
    core: ['Carousel/Carousel.tsx#styles.buttonPill'],
    rn: ['Carousel/Carousel.styles.ts#useCarouselStyles.controlPill'],
    fixed: {
      backgroundColor: '— (IconButton secondary fill)',
      borderRadius: '—',
      boxShadow: '—',
    },
  },

  // AspectRatio, VisuallyHidden: their only resting decisions.
  {
    component: 'AspectRatio',
    part: 'box',
    variant: 'shape=ellipse',
    core: ['AspectRatio/AspectRatio.tsx#styles.ellipse'],
    rn: [
      'AspectRatio/AspectRatio.styles.ts#useAspectRatioStyles.shape.ellipse',
    ],
  },
  {
    component: 'VisuallyHidden',
    part: 'clip',
    variant: 'rest',
    core: ['VisuallyHidden/VisuallyHidden.tsx#styles.visuallyHidden'],
    rn: [
      'VisuallyHidden/VisuallyHidden.styles.ts#useVisuallyHiddenStyles.root.clip',
    ],
    only: [
      'height',
      'width',
      'padding',
      'borderWidth',
      'backgroundColor',
      'opacity',
    ],
  },
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const LAYOUT_UNAUDITED: Readonly<Record<string, string>> = {
  Grid: 'Layout only: no colour/border/radius. Its gap/rowGap/columnGap name the same space.s<n> steps as the Stack gap scale (audited under Stack); React Native reads them through `spaceValue` (Stack/Stack.styles.ts) and applies them as computed half-gap cell padding (Grid.tsx), so there is no static style leaf to compare. GridSpan only stretches to the row height.',
  Center:
    'Layout only: core Center sets flex alignment and sizing, no colour/border/radius/padding token of its own. Its padding props draw from the container padding scale audited under Layout.',
  ScrollableArea:
    'Layout only: the viewport draws nothing; its padding props are the container padding scale audited under Layout, and the platform scroll view draws its own indicators and edge effects (platformScroll; core scrollbar styling is web-only).',
};
