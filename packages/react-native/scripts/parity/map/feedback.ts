// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: Badge, Banner, Toast, Tooltip, ProgressBar, Spinner, Skeleton, StatusDot, EmptyState, Kbd, Citation, Code, CodeBlock, Blockquote.
 * Core: each component's own stylex (Tooltip's surface is `Tooltip/useTooltip.tsx`); React Native: each folder's `*.styles.ts`.
 */
import type {ParityEntry} from '../compare';

const BADGE = 'Badge/Badge.styles.ts#useBadgeStyles';
const BANNER = 'Banner/Banner.styles.ts#useBannerStyles';
const CB = 'Banner/Banner.tsx';
const TOAST = 'Toast/Toast.styles.ts#useToastStyles';
const TIP = 'Tooltip/Tooltip.styles.ts#useTooltipStyles';
const PB = 'ProgressBar/ProgressBar.styles.ts#useProgressBarStyles';
const CPB = 'ProgressBar/ProgressBar.tsx';
const SK = 'Skeleton/Skeleton.styles.ts#useSkeletonStyles';
const DOT = 'StatusDot/StatusDot.styles.ts#useStatusDotStyles';
/** The StatusDot properties whose derived 3:1 colour differs from core's token under the parity theme (nonTextContrast). */
const DOT_DELIBERATE = {
  success: {backgroundColor: 'nonTextContrast', color: 'nonTextContrast'},
  warning: {backgroundColor: 'nonTextContrast', color: 'nonTextContrast'},
  error: {backgroundColor: 'nonTextContrast', color: 'nonTextContrast'},
  accent: {backgroundColor: 'nonTextContrast', color: 'nonTextContrast'},
  neutral: {backgroundColor: 'nonTextContrast'},
} as const;
const ES = 'EmptyState/EmptyState.styles.ts#useEmptyStateStyles';
const CES = 'EmptyState/EmptyState.tsx#styles';
const KBD = 'Kbd/Kbd.styles.ts#useKbdStyles';
const CIT = 'Citation/Citation.styles.ts#useCitationStyles';
const CCIT = 'Citation/Citation.tsx#styles';
const CODE = 'Code/Code.styles.ts#useCodeStyles';
const BLOCK = 'CodeBlock/CodeBlock.styles.ts#useCodeBlockStyles';
const CBLOCK = 'CodeBlock/CodeBlock.tsx';
const QUOTE = 'Blockquote/Blockquote.styles.ts#useBlockquoteStyles';
const CQUOTE = 'Blockquote/Blockquote.tsx#styles';

const BADGE_VARIANTS = [
  'neutral',
  'info',
  'success',
  'warning',
  'error',
  'blue',
  'cyan',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
] as const;
const BANNER_STATUSES = ['info', 'warning', 'error', 'success'] as const;
const Cap = (word: string) => word[0]!.toUpperCase() + word.slice(1);
const PB_VARIANTS = [
  'accent',
  'success',
  'warning',
  'error',
  'neutral',
] as const;
const DOT_VARIANTS = [
  'success',
  'warning',
  'error',
  'accent',
  'neutral',
] as const;
const SKELETON_RADII = ['0', '1', '2', '3', '4', 'none', 'rounded'] as const;
const SKELETON_FIXED: Partial<
  Record<(typeof SKELETON_RADII)[number], Record<string, string>>
> = {
  '4': {borderRadius: '$radius.page'},
  none: {borderRadius: '$radius.none'},
};

export const FEEDBACK_ENTRIES: readonly ParityEntry[] = [
  // Badge ------------------------------------------------------------------------------------------------------------
  ...BADGE_VARIANTS.map((variant): ParityEntry => ({
    component: 'Badge',
    part: 'pill and words',
    variant: `variant=${variant}`,
    core: [
      'Badge/Badge.tsx#styles.base',
      `Badge/Badge.tsx#variants.${variant}`,
    ],
    rn: [
      `${BADGE}.root`,
      `${BADGE}.fill.${variant}`,
      `${BADGE}.label`,
      `${BADGE}.words.${variant}`,
    ],
    fixed: {
      paddingInline: '$space.s1_5',
      paddingBlock: '$space.s0_5',
      borderRadius: '$radius.inner',
      fontWeight: '$font.weight.semibold',
      height: '—',
    },
  })),

  // Banner -----------------------------------------------------------------------------------------------------------
  ...BANNER_STATUSES.map((status): ParityEntry => ({
    component: 'Banner',
    part: 'status header',
    variant: `status=${status}, container=card`,
    core: [
      `${CB}#styles.header`,
      `${CB}#statusStyles.${status}`,
      `${CB}#styles.headerCardStandalone`,
    ],
    rn: [
      `${BANNER}.statusSurface`,
      `${BANNER}.status.surface.${status}`,
      `${BANNER}.surfaceCard`,
      `${BANNER}.header`,
    ],
    // The header's on-colour is drawn by the words and icon (entries below), not by the surface view.
    skip: ['color'],
    fixed: {
      paddingInline: '$space.s3',
      paddingBlock: '$space.s2',
      rowGap: '$space.s2',
      borderWidth: '$size.borderWidth',
      borderColor: `$color.border${Cap(status)}`,
    },
  })),
  {
    component: 'Banner',
    part: 'status header',
    variant: 'container=card, with open content',
    core: [
      `${CB}#styles.header`,
      `${CB}#statusStyles.info`,
      `${CB}#styles.headerCardWithContent`,
    ],
    rn: [
      `${BANNER}.statusSurface`,
      `${BANNER}.status.surface.info`,
      `${BANNER}.surfaceCard`,
      `${BANNER}.surfaceCardWithContent`,
      `${BANNER}.header`,
    ],
    only: ['borderRadius'],
  },
  {
    component: 'Banner',
    part: 'status header',
    variant: 'container=section',
    core: [`${CB}#styles.header`, `${CB}#statusStyles.info`],
    rn: [
      `${BANNER}.statusSurface`,
      `${BANNER}.status.surface.info`,
      `${BANNER}.surfaceSection`,
      `${BANNER}.header`,
    ],
    skip: ['color'],
    fixed: {borderRadius: '$radius.none'},
  },
  ...BANNER_STATUSES.flatMap((status): ParityEntry[] => [
    {
      component: 'Banner',
      part: 'title',
      variant: `status=${status}`,
      core: [`${CB}#styles.title`, `${CB}#statusStyles.${status}`],
      rn: [`${BANNER}.title`, `${BANNER}.status.words.${status}`],
      only: ['font', 'color'],
      fixed: {fontWeight: '$font.label.weight'},
    },
    {
      component: 'Banner',
      part: 'description',
      variant: `status=${status}`,
      core: [`${CB}#styles.description`, `${CB}#statusStyles.${status}`],
      rn: [`${BANNER}.description`, `${BANNER}.status.words.${status}`],
      only: ['font', 'color'],
      fixed: {fontWeight: '$font.supporting.weight'},
    },
    {
      component: 'Banner',
      part: 'status icon (core: inherits the header colour)',
      variant: `status=${status}`,
      core: [`${CB}#statusStyles.${status}`],
      rn: [`${BANNER}.status.icon.${status}`],
      only: ['color'],
      fixed: {color: `$color.icon${Cap(status)}`},
    },
  ]),
  {
    component: 'Banner',
    part: 'end controls',
    variant: 'rest',
    core: [`${CB}#styles.endArea`],
    rn: [`${BANNER}.controls`],
    only: ['gap'],
    fixed: {gap: '$space.s1'},
  },
  {
    component: 'Banner',
    part: 'content area',
    variant: 'container=card',
    core: [`${CB}#styles.contentArea`, `${CB}#styles.contentAreaCard`],
    rn: [`${BANNER}.content`, `${BANNER}.contentCard`],
    fixed: {paddingInline: '$space.s3', borderTopColor: '$color.border'},
  },
  {
    component: 'Banner',
    part: 'content area',
    variant: 'container=section',
    core: [`${CB}#styles.contentArea`],
    rn: [`${BANNER}.content`, `${BANNER}.contentSection`],
    fixed: {
      paddingInline: '$space.s3',
      borderStartWidth: '0',
      borderEndWidth: '0',
      borderTopColor: '$color.border',
    },
  },
  ...(['low', 'med', 'high'] as const).map((elevation): ParityEntry => ({
    component: 'Banner',
    part: 'frame',
    variant: `elevation=${elevation}, container=card`,
    core: [
      `${CB}#styles.rootElevatedCard`,
      `${CB}#elevationStyles.${elevation}`,
    ],
    rn: [`${BANNER}.frameCard`, `${BANNER}.elevation.${elevation}`],
    only: ['boxShadow', 'borderRadius'],
  })),

  // Toast (style tokens only; the gesture is another worker's) ------------------------------------------------------
  ...(
    [
      ['info', 'variantDefault'],
      ['error', 'variantError'],
    ] as const
  ).map(([type, variant]): ParityEntry => ({
    component: 'Toast',
    part: 'card',
    variant: `type=${type}`,
    core: [
      'Toast/Toast.tsx#styles.root',
      `Toast/Toast.tsx#styles.${variant}`,
      'Toast/Toast.tsx#styles.inner',
    ],
    rn: [`${TOAST}.card.box`, `${TOAST}.card.${type}`],
    // Core's root font is a computed body size its body text inherits (React Native: the body Text's own body type);
    // its opacity is the swipe variable (the gesture's, not a resting token).
    skip: ['font', 'opacity'],
    fixed: {
      paddingStart: '$space.s3',
      paddingEnd: '$space.s1',
      paddingBlock: '$space.s2',
      gap: '$space.s2',
      height: '44',
    },
  })),
  {
    component: 'Toast',
    part: 'end content (actions and dismiss)',
    variant: 'rest',
    core: ['Toast/Toast.tsx#styles.endContent'],
    rn: [`${TOAST}.card.end`],
    only: ['gap'],
  },
  {
    component: 'Toast',
    part: 'region (space between toasts)',
    variant: 'rest',
    core: ['Toast/ToastViewport.tsx#styles.toastWrapperGap'],
    rn: [`${TOAST}.region.box`],
    only: ['gap', 'paddingBottom'],
    // Core spaces stacked toasts with bottom padding on each wrapper; React Native with the region column's gap.
    deliberate: {gap: 'structural', paddingBottom: 'structural'},
  },

  // Tooltip ----------------------------------------------------------------------------------------------------------
  {
    component: 'Tooltip',
    part: 'surface',
    variant: 'rest',
    core: [
      'Tooltip/useTooltip.tsx#styles.container',
      'Tooltip/useTooltip.tsx#styles.content',
    ],
    rn: [`${TIP}.surface.box`],
    skip: ['font', 'color'],
    fixed: {
      backgroundColor: '$color.backgroundInverted',
      borderRadius: '$radius.inner',
      boxShadow: '$shadow.med',
    },
  },
  {
    component: 'Tooltip',
    part: 'words',
    variant: 'rest',
    core: ['Tooltip/useTooltip.tsx#styles.container'],
    rn: [`${TIP}.surface.words`],
    only: ['font', 'color'],
    // Before: `textStyle(a, 'supporting')` inline in TooltipSurface.tsx under the inverse MediaTheme.
    fixed: {
      fontSize: '$font.supporting.size',
      lineHeight: '$font.supporting.leading',
      fontWeight: '$font.supporting.weight',
      color: '$color.textPrimary (inverse theme)',
    },
  },

  // ProgressBar ------------------------------------------------------------------------------------------------------
  {
    component: 'ProgressBar',
    part: 'stack (label row to track)',
    variant: 'rest',
    core: [`${CPB}#styles.container`],
    rn: [`${PB}.root`],
    only: ['gap'],
  },
  {
    component: 'ProgressBar',
    part: 'label',
    variant: 'rest',
    core: [`${CPB}#styles.label`],
    rn: [`${PB}.label`],
    only: ['font', 'color'],
    fixed: {
      fontSize: '$font.label.size',
      lineHeight: '$font.label.leading',
      fontWeight: '$font.label.weight',
    },
  },
  {
    component: 'ProgressBar',
    part: 'label',
    variant: 'disabled',
    core: [`${CPB}#styles.label`, `${CPB}#styles.labelDisabled`],
    rn: [`${PB}.label`, `${PB}.disabledWords`],
    only: ['color'],
  },
  {
    component: 'ProgressBar',
    part: 'value',
    variant: 'rest',
    core: [`${CPB}#styles.valueLabel`],
    rn: [`${PB}.value`],
    only: ['font', 'color'],
    fixed: {
      fontSize: '$font.supporting.size',
      lineHeight: '$font.supporting.leading',
      fontWeight: '$font.supporting.weight',
    },
  },
  {
    component: 'ProgressBar',
    part: 'value',
    variant: 'disabled',
    core: [`${CPB}#styles.valueLabel`, `${CPB}#styles.valueLabelDisabled`],
    rn: [`${PB}.value`, `${PB}.disabledWords`],
    only: ['color'],
  },
  {
    component: 'ProgressBar',
    part: 'track',
    variant: 'rest',
    core: [`${CPB}#styles.track`],
    rn: [`${PB}.track`],
    fixed: {backgroundColor: '$color.track', height: '$space.s1'},
  },
  ...PB_VARIANTS.map((variant): ParityEntry => ({
    component: 'ProgressBar',
    part: 'fill',
    variant: `variant=${variant}`,
    core: [`${CPB}#styles.fill`, `${CPB}#variantStyles.${variant}`],
    rn: [`${PB}.fillBase`, `${PB}.fill.${variant}`],
    ...(variant === 'neutral'
      ? {fixed: {backgroundColor: '$color.iconSecondary'}}
      : null),
  })),
  {
    component: 'ProgressBar',
    part: 'fill',
    variant: 'disabled',
    core: [`${CPB}#styles.fill`, `${CPB}#variantStyles.disabled`],
    rn: [`${PB}.fillBase`, `${PB}.disabledFill`],
    fixed: {backgroundColor: '$color.iconDisabled'},
  },
  {
    component: 'ProgressBar',
    part: 'indeterminate segment',
    variant: 'variant=accent',
    core: [`${CPB}#styles.indeterminateFill`, `${CPB}#variantStyles.accent`],
    rn: [`${PB}.segment`, `${PB}.fill.accent`],
    only: ['backgroundColor', 'borderRadius'],
  },
  ...PB_VARIANTS.map((variant): ParityEntry => ({
    component: 'ProgressBar',
    part: 'mark inside the fill',
    variant: `variant=${variant}`,
    core: [`${CPB}#markOnFillStyles.${variant}`],
    rn: [`${PB}.markOnFill.${variant}`],
    only: ['backgroundColor'],
    ...(variant === 'neutral'
      ? {fixed: {backgroundColor: '$color.backgroundSurface'}}
      : null),
  })),
  {
    component: 'ProgressBar',
    part: 'mark inside the fill',
    variant: 'disabled',
    core: [`${CPB}#markOnFillStyles.disabled`],
    rn: [`${PB}.markOnDisabledFill`],
    only: ['backgroundColor'],
    fixed: {backgroundColor: '$color.backgroundSurface'},
  },
  {
    component: 'ProgressBar',
    part: 'mark on the bare track',
    variant: 'rest',
    core: [`${CPB}#markOnTrackStyles.track`],
    rn: [`${PB}.markOnTrack`],
    only: ['backgroundColor'],
  },
  {
    component: 'ProgressBar',
    part: 'mark on the bare track',
    variant: 'disabled',
    core: [`${CPB}#markOnTrackStyles.trackDisabled`],
    rn: [`${PB}.markOnDisabledTrack`],
    only: ['backgroundColor'],
  },

  // Spinner (ring colours are core custom properties; see Spinner.styles.ts) -----------------------------------------
  {
    component: 'Spinner',
    part: 'ring to label',
    variant: 'rest',
    core: ['Spinner/Spinner.tsx#styles.wrapper'],
    rn: ['Spinner/Spinner.styles.ts#useSpinnerStyles.root'],
    only: ['gap'],
    fixed: {gap: '$space.s1'},
  },

  // Skeleton ---------------------------------------------------------------------------------------------------------
  ...SKELETON_RADII.map((radius): ParityEntry => ({
    component: 'Skeleton',
    part: 'block',
    variant: `radius=${radius}`,
    core: [
      'Skeleton/Skeleton.tsx#styles.root',
      `Skeleton/Skeleton.tsx#radiusStyles.${radius}`,
    ],
    rn: [`${SK}.root`, `${SK}.fill`, `${SK}.radius.${radius}`],
    // Size is the caller's (core dynamicStyles.dimensions; React Native fills its parent when omitted).
    skip: ['height'],
    deliberate: {borderWidth: 'skeletonEdge', borderColor: 'skeletonEdge'},
    fixed: {opacity: '—', ...SKELETON_FIXED[radius]},
  })),

  // StatusDot --------------------------------------------------------------------------------------------------------
  ...DOT_VARIANTS.map((variant): ParityEntry => ({
    component: 'StatusDot',
    part: 'dot',
    variant: `variant=${variant}`,
    core: [
      'StatusDot/StatusDot.tsx#styles.base',
      `StatusDot/StatusDot.tsx#variants.${variant}`,
    ],
    rn: [
      `${DOT}.root`,
      `${DOT}.size.plain`,
      `${DOT}.dot`,
      `${DOT}.round.plain`,
      `${DOT}.dotFill.${variant}`,
      `${DOT}.dotInk.${variant}`,
    ],
    fixed: {height: '$space.s2', borderRadius: '$radius.full'},
    // The dot's fill and an icon's ink are derived for 3:1 (theme/contrast indicatorFill / indicatorInkFor), so they differ
    // from core's token wherever the parity theme's token falls short (its probe colours do for most variants).
    deliberate: DOT_DELIBERATE[variant],
    equivalent: {
      borderRadius:
        'Core 50 % of the dot; React Native half the dot’s side in dp (circleRadius: a percentage drew a square at large text sizes). Both a circle.',
    },
  })),
  {
    component: 'StatusDot',
    part: 'dot',
    variant: 'with icon, variant=success',
    core: [
      'StatusDot/StatusDot.tsx#styles.base',
      'StatusDot/StatusDot.tsx#styles.icon',
      'StatusDot/StatusDot.tsx#variants.success',
    ],
    rn: [
      `${DOT}.root`,
      `${DOT}.size.withIcon`,
      `${DOT}.dot`,
      `${DOT}.round.withIcon`,
      `${DOT}.dotFill.success`,
      `${DOT}.dotInk.success`,
    ],
    deliberate: DOT_DELIBERATE.success,
    // PARITY-REQUEST: core draws a caller's icon into the 8 px field; the library draws the named icon at Icon `xsm`
    // (12 dp, the smallest Icon size), so the dot is `space.s4` (16 dp). Needs an 8 dp Icon size (Icon is another
    // family's) or a design call; not compared until then. Core's `lineHeight: 0` only collapses the icon's line box.
    skip: ['height', 'lineHeight'],
    fixed: {borderRadius: '$radius.full'},
    equivalent: {
      borderRadius:
        'Core 50 % of the dot; React Native half the dot’s side in dp (circleRadius). Both a circle.',
    },
  },

  // EmptyState -------------------------------------------------------------------------------------------------------
  {
    component: 'EmptyState',
    part: 'container',
    variant: 'rest',
    core: [`${CES}.container`],
    rn: [`${ES}.root`],
    fixed: {paddingInline: '$space.s8', gap: '$space.s3'},
  },
  {
    component: 'EmptyState',
    part: 'container',
    variant: 'compact',
    core: [`${CES}.container`, `${CES}.containerCompact`],
    rn: [`${ES}.root`, `${ES}.compact`],
  },
  {
    component: 'EmptyState',
    part: 'title',
    variant: 'rest',
    core: [`${CES}.title`],
    rn: [`${ES}.title`],
    only: ['font', 'color'],
    fixed: {
      fontSize: '$font.heading4.size',
      lineHeight: '$font.heading4.leading',
      fontWeight: '$font.heading4.weight',
    },
  },
  {
    component: 'EmptyState',
    part: 'title',
    variant: 'compact',
    core: [`${CES}.title`, `${CES}.titleCompact`],
    rn: [`${ES}.titleCompact`],
    only: ['font', 'color'],
    equivalent: {
      lineHeight:
        'Core keeps `font.large.leading` (a ratio) at label size; React Native draws label size × that ratio.',
    },
    fixed: {
      fontSize: '$font.heading5.size',
      fontWeight: '$font.heading5.weight',
    },
  },
  {
    component: 'EmptyState',
    part: 'description',
    variant: 'rest',
    core: [`${CES}.description`],
    rn: [`${ES}.description`],
    only: ['font', 'color'],
    fixed: {fontWeight: '$font.body.weight'},
  },
  {
    component: 'EmptyState',
    part: 'description',
    variant: 'compact',
    core: [`${CES}.description`, `${CES}.descriptionCompact`],
    rn: [`${ES}.descriptionCompact`],
    only: ['font', 'color'],
    equivalent: {
      lineHeight:
        'Core keeps `font.body.leading` (a ratio) at supporting size; React Native draws supporting size × that ratio.',
    },
    fixed: {fontSize: '$font.body.size', fontWeight: '$font.body.weight'},
  },
  {
    component: 'EmptyState',
    part: 'actions',
    variant: 'rest',
    core: [`${CES}.actions`],
    rn: [`${ES}.actions`],
    only: ['gap'],
  },

  // Kbd --------------------------------------------------------------------------------------------------------------
  {
    component: 'Kbd',
    part: 'key',
    variant: 'rest',
    core: ['Kbd/Kbd.tsx#styles.kbd'],
    rn: [`${KBD}.key`, `${KBD}.words`],
    fixed: {
      backgroundColor: '$color.backgroundMuted',
      borderTopWidth: '$size.borderWidth',
      borderStartWidth: '$size.borderWidth',
      borderEndWidth: '$size.borderWidth',
      borderBottomWidth: '$size.borderWidth',
      borderColor: '$color.border',
      color: '$color.textSecondary',
      paddingBlock: '500.5',
      height: '—',
    },
  },
  {
    component: 'Kbd',
    part: 'keys',
    variant: 'rest',
    core: ['Kbd/Kbd.tsx#styles.wrapper'],
    rn: [`${KBD}.root`],
    only: ['gap'],
    fixed: {gap: '$space.s0_5'},
  },

  // Citation (hover looks: noHover, not drawn) -----------------------------------------------------------------------
  {
    component: 'Citation',
    part: 'chip',
    variant: 'variant=label',
    core: [`${CCIT}.label`],
    rn: [`${CIT}.root`, `${CIT}.label`, `${CIT}.words`],
    fixed: {
      backgroundColor: '$color.backgroundMuted',
      borderRadius: '$radius.inner',
      paddingInline: '$space.s1_5',
      paddingBlock: '$space.s0_5',
      borderWidth: '—',
      borderColor: '—',
      height: '—',
    },
  },
  {
    component: 'Citation',
    part: 'chip',
    variant: 'variant=label, with icon',
    core: [`${CCIT}.label`, `${CCIT}.labelWithIcon`],
    rn: [`${CIT}.root`, `${CIT}.label`, `${CIT}.labelWithIcon`],
    only: ['paddingInline'],
    fixed: {paddingStart: '$space.s1_5'},
  },
  {
    component: 'Citation',
    part: 'chip',
    variant: 'variant=number',
    core: [`${CCIT}.number`],
    rn: [`${CIT}.root`, `${CIT}.number`, `${CIT}.numberWords`],
    fixed: {
      backgroundColor: '$color.backgroundMuted',
      borderRadius: '$radius.full',
      fontSize: '$font.size.xs',
      lineHeight: 'computed:2518.39',
      fontWeight: '$font.?.weight',
      height: '—',
    },
  },
  {
    component: 'Citation',
    part: 'icon surface',
    variant: 'variant=label, with icon',
    core: [`${CCIT}.iconWrap`],
    rn: [`${CIT}.iconWrap`],
    fixed: {
      backgroundColor: '—',
      borderWidth: '—',
      borderColor: '—',
      borderRadius: '$radius.inner (on the image)',
      height: '$space.s3 (the image)',
    },
  },

  // Code -------------------------------------------------------------------------------------------------------------
  {
    component: 'Code',
    part: 'inline code',
    variant: 'color=primary',
    core: ['Code/Code.tsx#styles.base', 'Code/Code.tsx#colorStyles.primary'],
    rn: [`${CODE}.root`, `${CODE}.color.primary`],
    fixed: {paddingBlock: '—'},
  },
  {
    component: 'Code',
    part: 'inline code',
    variant: 'color=secondary',
    core: ['Code/Code.tsx#styles.base', 'Code/Code.tsx#colorStyles.secondary'],
    rn: [`${CODE}.root`, `${CODE}.color.secondary`],
    only: ['color'],
  },

  // CodeBlock (syntax colours come from SyntaxTheme spans, B02: core's `var(--color-syntax-*)` is not a token) -------
  {
    component: 'CodeBlock',
    part: 'frame',
    variant: 'container=card',
    core: [`${CBLOCK}#styles.root`, `${CBLOCK}#containerStyles.card`],
    rn: [`${BLOCK}.root`, `${BLOCK}.container.card`],
    skip: ['backgroundColor'],
    fixed: {borderRadius: '$radius.container'},
  },
  {
    component: 'CodeBlock',
    part: 'frame',
    variant: 'container=section',
    core: [`${CBLOCK}#styles.root`, `${CBLOCK}#containerStyles.section`],
    rn: [`${BLOCK}.root`, `${BLOCK}.container.section`],
    // Core resets the border to width 0 / `transparent`: no border is drawn on either platform.
    skip: ['backgroundColor', 'borderColor'],
    fixed: {borderRadius: '$radius.none'},
  },
  {
    component: 'CodeBlock',
    part: 'header',
    variant: 'with line numbers (divider)',
    core: [
      `${CBLOCK}#styles.header`,
      `${CBLOCK}#styles.headerRow`,
      `${CBLOCK}#styles.headerWithDivider`,
    ],
    rn: [`${BLOCK}.header`, `${BLOCK}.headerDivider`],
    skip: ['backgroundColor'],
    fixed: {
      paddingInline: '$space.s3',
      paddingBlock: '$space.s1_5',
      gap: '$space.s2',
    },
  },
  {
    component: 'CodeBlock',
    part: 'header',
    variant: 'without line numbers (compact)',
    core: [
      `${CBLOCK}#styles.header`,
      `${CBLOCK}#styles.headerRow`,
      `${CBLOCK}#styles.headerCompact`,
    ],
    rn: [`${BLOCK}.header`],
    skip: ['backgroundColor'],
    fixed: {
      paddingInline: '$space.s3',
      paddingBlock: '$space.s1_5',
      gap: '$space.s2',
      borderBottomWidth: '$size.borderWidth',
      borderBottomColor: '$color.border',
    },
  },
  {
    component: 'CodeBlock',
    part: 'title',
    variant: 'rest',
    core: [`${CBLOCK}#styles.headerTitle`],
    rn: [`${BLOCK}.title`],
    only: ['font'],
    fixed: {
      fontSize: '$font.label.size',
      lineHeight: '$font.label.leading',
      fontWeight: '$font.label.weight',
    },
  },
  {
    component: 'CodeBlock',
    part: 'language label (core: in the title)',
    variant: 'rest',
    core: [`${CBLOCK}#styles.headerTitle`],
    rn: [`${BLOCK}.language`],
    only: ['font'],
    fixed: {fontWeight: '$font.supporting.weight'},
  },
  {
    component: 'CodeBlock',
    part: 'code body',
    variant: 'rest',
    core: [`${CBLOCK}#styles.code`],
    rn: [`${BLOCK}.body`],
    only: ['paddingBlock'],
    fixed: {paddingBlock: '$space.s2'},
  },
  {
    component: 'CodeBlock',
    part: 'code line',
    variant: 'rest',
    core: [`${CBLOCK}#styles.code`],
    rn: [`${BLOCK}.line`],
    only: ['paddingInline'],
    fixed: {paddingInline: '$space.s3'},
  },
  {
    component: 'CodeBlock',
    part: 'code line',
    variant: 'highlighted',
    core: [`${CBLOCK}#styles.lineHighlighted`],
    rn: [`${BLOCK}.line`, `${BLOCK}.highlighted`],
    only: ['backgroundColor', 'paddingInline'],
    fixed: {paddingInline: '$space.s3'},
  },
  {
    component: 'CodeBlock',
    part: 'code type',
    variant: 'size=md',
    core: [`${CBLOCK}#styles.line`, `${CBLOCK}#styles.sizeMd`],
    rn: [`${BLOCK}.code.md`],
    only: ['fontSize', 'lineHeight'],
  },
  {
    component: 'CodeBlock',
    part: 'code type',
    variant: 'size=sm',
    core: [`${CBLOCK}#styles.line`, `${CBLOCK}#styles.sizeSm`],
    rn: [`${BLOCK}.code.sm`],
    only: ['fontSize', 'lineHeight'],
    equivalent: {
      lineHeight:
        'Core keeps `font.code.leading` (a ratio) at supporting size; React Native draws supporting size × that ratio.',
    },
    fixed: {fontSize: '$font.size.xs'},
  },
  {
    component: 'CodeBlock',
    part: 'diff glyph',
    variant: 'context line',
    core: [`${CBLOCK}#styles.diffMarker`],
    rn: [`${BLOCK}.glyph`],
    only: ['color'],
    fixed: {color: '$color.textPrimary'},
  },

  // Blockquote -------------------------------------------------------------------------------------------------------
  {
    component: 'Blockquote',
    part: 'rule and inset',
    variant: 'rest',
    core: [`${CQUOTE}.root`],
    rn: [`${QUOTE}.root`],
    // The words' colour is on the quotation (next entry).
    skip: ['color'],
    // Core spaces the attribution with the cite's top margin; React Native with the column gap (same `space.s2`).
    deliberate: {gap: 'structural'},
    fixed: {
      borderStartWidth: 'computed:3600',
      paddingBlock: '$space.s1',
      borderTopColor: '$color.borderEmphasized',
      borderBottomColor: '$color.borderEmphasized',
      borderEndColor: '$color.borderEmphasized',
    },
  },
  {
    component: 'Blockquote',
    part: 'quotation',
    variant: 'rest',
    core: [`${CQUOTE}.root`],
    rn: [`${QUOTE}.quotation`],
    only: ['color'],
  },
  {
    component: 'Blockquote',
    part: 'attribution',
    variant: 'rest',
    core: [`${CQUOTE}.root`, `${CQUOTE}.cite`],
    rn: [`${QUOTE}.cite`],
    only: ['font', 'color'],
  },
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const FEEDBACK_UNAUDITED: Readonly<Record<string, string>> = {};
