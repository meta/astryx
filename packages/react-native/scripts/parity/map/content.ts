// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: Text, Heading, Markdown, Avatar, AvatarGroup, Thumbnail, Icon, MetadataList, Chat.
 * Core: Text/text.stylex.ts (Text and Heading), each component's own stylex; React Native: each folder's `*.styles.ts`.
 */
import type {ParityEntry} from '../compare';

const TX = 'Text/text.stylex.ts';
const T = 'Text/Text.styles.ts#useTextStyles';
const H = 'Heading/Heading.styles.ts#useHeadingStyles';
const TYPES = [
  'body',
  'large',
  'label',
  'supporting',
  'code',
  'display-1',
  'display-2',
  'display-3',
] as const;
const COLORS = [
  'primary',
  'secondary',
  'disabled',
  'placeholder',
  'accent',
] as const;
const WEIGHTS = ['normal', 'medium', 'semibold', 'bold'] as const;
const SIZES = [
  '4xs',
  '3xs',
  '2xs',
  'xsm',
  'sm',
  'base',
  'lg',
  'xl',
  '2xl',
  '3xl',
  '4xl',
] as const;
const FAMILIES = ['body', 'heading', 'code'] as const;
const LEVELS = [1, 2, 3, 4, 5, 6] as const;

const TEXT: readonly ParityEntry[] = [
  ...TYPES.map((type): ParityEntry => ({
    component: 'Text',
    part: 'words',
    variant: `type=${type}`,
    core: [
      `${TX}#colorStyles.primary`,
      `${TX}#sizeByTypeStyles.${type}`,
      `${TX}#defaultWeightByTypeStyles.${type}`,
    ],
    rn: [`${T}.type.${type}`],
  })),
  ...COLORS.map((color): ParityEntry => ({
    component: 'Text',
    part: 'words',
    variant: `color=${color}`,
    core: [`${TX}#colorStyles.${color}`],
    rn: [`${T}.color.${color}`],
    only: ['color'],
  })),
  ...FAMILIES.flatMap(family =>
    WEIGHTS.map((weight): ParityEntry => ({
      component: 'Text',
      part: 'words',
      variant: `weight=${weight} (${family} family)`,
      core: [`${TX}#weightStyles.${weight}`],
      rn: [`${T}.weight.${family}.${weight}`],
      only: ['fontWeight'],
    })),
  ),
  // Core's leading is unitless (`--text-body-leading: 1.4286`), so a size override keeps the type's ratio; React Native
  // writes the same ratio as dp (`size × leading`), which the dump shows as computed. The size token is the comparison.
  ...SIZES.map((size): ParityEntry => ({
    component: 'Text',
    part: 'words',
    variant: `size=${size}`,
    core: [`${TX}#sizeByTypeStyles.body`, `${TX}#sizeStyles.${size}`],
    rn: [`${T}.type.body`, `${T}.size.body.${size}`],
    only: ['fontSize'],
  })),
  ...SIZES.map((size): ParityEntry => ({
    component: 'Text',
    part: 'words',
    variant: `type=inherit, size=${size}`,
    core: [`${TX}#sizeStyles.${size}`],
    rn: [`${T}.inheritedSize.${size}`],
    only: ['fontSize'],
  })),
];

const HEADING: readonly ParityEntry[] = [
  ...LEVELS.map((level): ParityEntry => ({
    component: 'Heading',
    part: 'words',
    variant: `level=${level}`,
    core: [`${TX}#colorStyles.primary`, `${TX}#sizeByLevelStyles.${level}`],
    rn: [`${H}.level.h${level}`],
  })),
  ...(['display-1', 'display-2', 'display-3'] as const).map(
    (type): ParityEntry => ({
      component: 'Heading',
      part: 'words',
      variant: `type=${type}`,
      core: [
        `${TX}#colorStyles.primary`,
        `${TX}#sizeByTypeStyles.${type}`,
        `${TX}#defaultWeightByTypeStyles.${type}`,
      ],
      rn: [`${H}.display.${type}`],
    }),
  ),
  ...COLORS.map((color): ParityEntry => ({
    component: 'Heading',
    part: 'words',
    variant: `color=${color}`,
    core: [`${TX}#colorStyles.${color}`],
    rn: [`${H}.color.${color}`],
    only: ['color'],
  })),
  ...WEIGHTS.map((weight): ParityEntry => ({
    component: 'Heading',
    part: 'words',
    variant: `weight=${weight}`,
    core: [`${TX}#weightStyles.${weight}`],
    rn: [`${H}.weight.${weight}`],
    only: ['fontWeight'],
  })),
];

const AV = 'Avatar/Avatar.tsx#styles';
const RAV = 'Avatar/Avatar.styles.ts#useAvatarStyles';
const DOT = 'Avatar/AvatarStatusDot.tsx#styles';
const RDOT = 'Avatar/AvatarStatusDot.styles.ts#useAvatarStatusDotStyles';
const OV = 'AvatarGroup/AvatarGroupOverflow.tsx#styles';
const ROV =
  'AvatarGroup/AvatarGroupOverflow.styles.ts#useAvatarGroupOverflowStyles';

// Round-5 review ("Avatar fallback gets a gray fill and an emphasized ring"): kept for the owner to decide (contrastReview).
const FALLBACK_REVIEW = {
  backgroundColor: 'contrastReview',
  color: 'contrastReview',
  borderColor: 'contrastReview',
  borderWidth: 'contrastReview',
} as const;

const AVATAR: readonly ParityEntry[] = [
  // Core's initials size is dynamic (size × 0.4, Avatar `dynamicStyles.fontSize`); React Native uses the same ratio. The
  // fallback's colours and weight do not vary by size, so one size stands for all.
  {
    component: 'Avatar',
    part: 'fallback (initials or silhouette)',
    variant: 'no photo (every size)',
    core: [`${AV}.fallback`, `${AV}.loneFallback`],
    rn: [`${RAV}.frame`, `${RAV}.fallbackRing`, `${RAV}.initials.md`],
    only: [
      'backgroundColor',
      'color',
      'fontWeight',
      'borderWidth',
      'borderColor',
    ],
    deliberate: FALLBACK_REVIEW,
    fixed: {fontWeight: '$font.label.weight'},
  },
  // Core's grouped ring: a 2 px content-box border and fill of `backgroundSurface` (AVATAR_GROUP_RING_DP).
  {
    component: 'Avatar',
    part: 'group ring',
    variant: 'in an AvatarGroup',
    core: ['Avatar/Avatar.tsx#groupStyles.ring'],
    rn: [`${RAV}.grouped.md`],
    only: ['borderWidth', 'borderColor', 'backgroundColor'],
    equivalent: {
      borderWidth:
        'Core reads its `avatarRing.width` constant (Avatar/avatarRing.stylex.ts: 2px); React Native draws 2.',
    },
    fixed: {
      borderWidth: '— (outline 2 × $size.borderWidth)',
      borderColor: '— (outline $color.backgroundCard)',
      backgroundColor: '—',
    },
  },
  // Status dot: core's ring width is dynamic (AvatarStatusDot `dynamicStyles.size`); colours are compared.
  ...(['success', 'neutral', 'error'] as const).map((variant): ParityEntry => ({
    component: 'AvatarStatusDot',
    part: 'dot',
    variant: `variant=${variant}`,
    core: [`${DOT}.dot`, `${DOT}.${variant}`],
    rn: [`${RDOT}.root`, `${RDOT}.size.md`, `${RDOT}.variant.${variant}`],
    only: ['backgroundColor', 'borderColor', 'borderRadius'],
    fixed:
      variant === 'neutral'
        ? {
            backgroundColor: '$color.backgroundCard',
            borderColor: '$color.backgroundCard',
          }
        : {borderColor: '$color.backgroundCard'},
  })),
];

const AVATAR_GROUP: readonly ParityEntry[] = [
  {
    component: 'AvatarGroupOverflow',
    part: '"+N" chip',
    variant: 'every size',
    core: [`${OV}.base`, `${OV}.button`],
    rn: [`${ROV}.root`, `${ROV}.size.md`, `${ROV}.words.md`],
    // Core's chip size and font size are dynamic (the avatar size; size × 0.35); the radius reads `--_avatar-radius`.
    only: [
      'backgroundColor',
      'color',
      'fontWeight',
      'borderWidth',
      'borderColor',
      'paddingInline',
    ],
    deliberate: FALLBACK_REVIEW,
    fixed: {
      fontWeight: '$font.label.weight',
      paddingInline: 'computed: round(avatar size / 6)',
    },
  },
  ...(['xsm', 'xl'] as const).map((size): ParityEntry => ({
    component: 'AvatarGroupOverflow',
    part: '"+N" chip',
    variant: `size=${size}`,
    core: [`${OV}.base`],
    rn: [`${ROV}.size.${size}`],
    only: ['paddingInline'],
    fixed: {paddingInline: 'computed: round(avatar size / 6)'},
  })),
  {
    component: 'AvatarGroupOverflow',
    part: 'group ring',
    variant: 'in an AvatarGroup',
    core: ['Avatar/Avatar.tsx#groupStyles.ring'],
    rn: [`${ROV}.root`, `${ROV}.grouped.md`],
    // The chip's own border is the round-5 review's ring, so core's surface ring is drawn as an outline around it.
    only: ['borderWidth', 'borderColor'],
    deliberate: {borderWidth: 'contrastReview', borderColor: 'contrastReview'},
  },
];

const TH = 'Thumbnail/Thumbnail.tsx#styles';
const RTH = 'Thumbnail/Thumbnail.styles.ts#useThumbnailStyles';

const THUMBNAIL: readonly ParityEntry[] = [
  {
    component: 'Thumbnail',
    part: 'frame',
    variant: 'rest',
    // Core: `root` width 64 + `imageContainer` aspect ratio 1 (no height declaration); React Native: a 64 dp square.
    // insetBorder first: its `borderRadius: inherit` would otherwise replace imageContainer's token.
    core: [`${TH}.root`, `${TH}.insetBorder`, `${TH}.imageContainer`],
    rn: [`${RTH}.root`, `${RTH}.surface`],
    skip: ['height'],
    // Core edges the image with an overlaid inset 1 px `color.border` shadow; React Native draws the same colour as the
    // frame's border (drawn over the clipped image), so the hairline sits on borderWidth/borderColor instead.
    deliberate: {
      boxShadow: 'structural',
      borderWidth: 'structural',
      borderColor: 'structural',
    },
    fixed: {
      backgroundColor: '$color.backgroundMuted',
      borderRadius: '$radius.inner',
    },
  },
  {
    component: 'Thumbnail',
    part: 'remove button',
    variant: 'rest',
    core: [`${TH}.removeButtonOverrides`],
    rn: [`${RTH}.remove`, `${RTH}.removeGlyph`],
    // Core's circle comes from IconButton's own radius; React Native draws the 20 px circle itself.
    skip: ['borderRadius'],
  },
  {
    component: 'Thumbnail',
    part: 'remove button',
    variant: 'disabled',
    core: [`${TH}.removeButtonOverrides`, `${TH}.disabled`],
    rn: [`${RTH}.remove`, `${RTH}.removeGlyphDisabled`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  {
    component: 'Thumbnail',
    part: 'upload overlay',
    variant: 'uploading',
    core: [`${TH}.uploadOverlay`],
    rn: [`${RTH}.uploadOverlay`],
    only: ['backgroundColor'],
  },
];

const ML = 'MetadataList/MetadataList.tsx#styles';
const RML = 'MetadataList/MetadataList.styles.ts#useMetadataListStyles';
const MLI = 'MetadataList/MetadataListItem.tsx#styles';
const RMLI =
  'MetadataList/MetadataListItem.styles.ts#useMetadataListItemStyles';

const METADATA_LIST: readonly ParityEntry[] = [
  {
    component: 'MetadataList',
    part: 'rows and label column',
    variant: 'columns=single, label=start',
    // Core's grid gap is rows s2, columns s4: React Native's row gap on the list, the label/value gap on each item.
    core: [`${ML}.gridSingle`],
    rn: [`${RML}.vertical.start`, `${RMLI}.start`],
    only: ['gap'],
    fixed: {rowGap: '$space.s3', columnGap: '$space.s3'},
  },
  {
    component: 'MetadataList',
    part: 'rows',
    variant: 'columns=single, label=top',
    core: [`${ML}.gridStackedSingle`],
    rn: [`${RML}.vertical.top`],
    only: ['rowGap'],
  },
  {
    component: 'MetadataList',
    part: 'rows',
    variant: 'columns=multi',
    core: [`${ML}.gridMulti`],
    rn: [`${RML}.multi`],
    only: ['rowGap'],
    fixed: {rowGap: '$space.s3'},
  },
  {
    component: 'MetadataList',
    part: 'rows',
    variant: 'columns=multi, label=top',
    core: [`${ML}.gridStackedMulti`],
    rn: [`${RML}.multi`],
    only: ['rowGap'],
    fixed: {rowGap: '$space.s3'},
  },
  {
    component: 'MetadataList',
    part: 'entries',
    variant: 'orientation=horizontal',
    core: [`${ML}.horizontal`],
    rn: [`${RML}.horizontal`],
    fixed: {rowGap: '$space.s3'},
  },
  {
    component: 'MetadataListItem',
    part: 'label to value',
    variant: 'label=start',
    core: [{ref: `${ML}.gridMulti`}],
    rn: [`${RMLI}.start`],
    only: ['columnGap'],
    fixed: {columnGap: '$space.s3'},
  },
  {
    component: 'MetadataListItem',
    part: 'label',
    variant: 'rest',
    core: [`${MLI}.label`],
    rn: [`${RMLI}.label`, `${RMLI}.labelWords`],
    // Core's `gap` on the label is the icon-to-words gap; React Native lays the row out with columnGap.
    only: ['color', 'font', 'columnGap'],
    fixed: {
      fontSize: '$font.supporting.size',
      lineHeight: '$font.supporting.leading',
      fontWeight: '$font.supporting.weight',
      columnGap: '$space.s1',
    },
  },
  {
    component: 'MetadataListItem',
    part: 'label',
    variant: 'label=top',
    core: [`${MLI}.stackedLabel`],
    rn: [`${RMLI}.label`, `${RMLI}.labelWords`],
    only: ['color', 'font', 'columnGap'],
    fixed: {
      fontSize: '$font.supporting.size',
      lineHeight: '$font.supporting.leading',
      fontWeight: '$font.supporting.weight',
      columnGap: '$space.s1',
    },
  },
  {
    component: 'MetadataListItem',
    part: 'label icon',
    variant: 'rest',
    core: [`${MLI}.iconWrapper`],
    rn: [`${RMLI}.icon`],
    only: ['color'],
    fixed: {color: '$color.iconSecondary'},
  },
  {
    component: 'MetadataListItem',
    part: 'value',
    variant: 'rest',
    core: [`${MLI}.value`],
    rn: [`${RMLI}.valueWords`],
    only: ['color', 'font'],
  },
  {
    component: 'MetadataListItem',
    part: 'value',
    variant: 'label=top',
    core: [`${MLI}.stackedValue`],
    rn: [`${RMLI}.valueWords`],
    only: ['color', 'font'],
  },
  {
    component: 'MetadataListItem',
    part: 'label to value',
    variant: 'label=top',
    core: [`${MLI}.stackedWrapper`],
    rn: [`${RMLI}.top`],
    only: ['rowGap'],
  },
];

const MD = 'Markdown/Markdown.tsx#styles';
const MDC = 'Markdown/Markdown.tsx#markdownTableCellStyles';
const RMD = 'Markdown/Markdown.styles.ts#useMarkdownStyles';

const MARKDOWN: readonly ParityEntry[] = [
  {
    component: 'Markdown',
    part: 'paragraph',
    variant: 'rest',
    core: [`${MD}.root`],
    rn: [`${RMD}.paragraph`],
    only: ['color', 'font'],
  },
  // Headings render through Heading (its level table); core's Markdown heading styles name the same ramp.
  ...LEVELS.map((level): ParityEntry => ({
    component: 'Markdown',
    part: 'heading',
    variant: `h${level}`,
    core: [`${MD}.headingBase`, `${MD}.h${level}`],
    rn: [`${H}.level.h${level}`],
    only: ['color', 'font'],
  })),
  {
    component: 'Markdown',
    part: 'strong',
    variant: 'rest',
    core: [`${MD}.bold`],
    rn: [`${RMD}.strong`],
    only: ['fontWeight'],
    fixed: {fontWeight: '$font.weight.bold'},
  },
  {
    component: 'Markdown',
    part: 'strikethrough',
    variant: 'rest',
    core: [`${MD}.strikethrough`],
    rn: [`${RMD}.delete`],
    only: ['color'],
    fixed: {color: '—'},
  },
  {
    component: 'Markdown',
    part: 'link',
    variant: 'rest',
    core: [`${MD}.link`],
    rn: [`${RMD}.link`],
    only: ['color'],
  },
  {
    component: 'Markdown',
    part: 'image',
    variant: 'loaded',
    core: [`${MD}.image`],
    rn: [`${RMD}.image`],
    only: ['backgroundColor', 'borderRadius'],
    fixed: {
      backgroundColor: '$color.backgroundMuted',
      borderRadius: '$radius.inner',
    },
  },
  {
    component: 'Markdown',
    part: 'table',
    variant: 'outer edge',
    core: [`${MDC}.tableOuterEdge`],
    rn: [`${RMD}.table`],
    // React Native's `radius.inner` corners were dropped (core's collapsed table is square); nothing left to compare.
  },
  {
    component: 'Markdown',
    part: 'table',
    variant: 'body cell',
    core: ['Table/TableCell.tsx#densityStyles.balanced', `${MDC}.cell`],
    rn: [`${RMD}.cell`, `${RMD}.cellText`],
    only: ['padding', 'fontSize', 'backgroundColor'],
    fixed: {paddingInline: '$space.s3'},
  },
  {
    component: 'Markdown',
    part: 'table',
    variant: 'header cell',
    core: [
      'Table/TableHeaderCell.tsx#densityStyles.balanced',
      'Table/TableHeaderCell.tsx#headerStyles.cell',
      `${MDC}.headerCell`,
    ],
    rn: [
      `${RMD}.cell`,
      `${RMD}.headerRow`,
      `${RMD}.cellText`,
      `${RMD}.headerText`,
    ],
    only: ['padding', 'font', 'color', 'backgroundColor'],
    fixed: {
      paddingInline: '$space.s3',
      backgroundColor: '$color.backgroundMuted',
      color: '$color.textPrimary',
      fontSize: '$font.body.size',
      lineHeight: '$font.body.leading',
    },
  },
  {
    component: 'Markdown',
    part: 'table',
    variant: 'cell divider (grid)',
    core: ['Table/TableCell.tsx#dividerColumnStyles.cell'],
    rn: [`${RMD}.cellDivider`],
    // Core draws each column line on the cell's end edge; React Native on the next cell's start edge (same line).
    only: ['borderEndColor'],
  },
];

const CH = 'Chat';
const DENSITIES = ['compact', 'balanced', 'spacious'] as const;
const cap = (d: string) => d[0]!.toUpperCase() + d.slice(1);
const CC = `${CH}/ChatComposer.tsx#styles`;
const RCC = `${CH}/ChatComposer.styles.ts#useChatComposerStyles`;
const RCB = `${CH}/internal/CircleButton.styles.ts#useCircleButtonStyles`;
const RTC = `${CH}/ChatToolCalls.styles.ts#useChatToolCallsStyles`;
const TC = `${CH}/ChatToolCalls.tsx#styles`;
const RDS = `${CH}/internal/Disclosure.styles.ts#useDisclosureStyles`;
const RFS = 'FieldStatus/FieldStatus.styles.ts#useFieldStatusStyles';
const F = 'Field/Field.styles.ts#useFieldStyles';

const composerFixed = (density: string): Record<string, string> => ({
  backgroundColor: '$color.backgroundCard',
  borderRadius: '$radius.page',
  ...(density === 'compact'
    ? {gap: '$space.s2'}
    : density === 'balanced'
      ? {gap: '$space.s3'}
      : {gap: '$space.s4', padding: '$space.s4'}),
});

const CHAT: readonly ParityEntry[] = [
  // ---- ChatComposer ----------------------------------------------------------------------------------------------------
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'ChatComposer',
    part: 'body',
    variant: `density=${density}, elevation=low`,
    // `root` sets `--_chat-composer-padding` (s3) and `--_chat-composer-radius` (`radius.chat`); `compact` sets s2.
    core: [
      `${CC}.root`,
      `${CC}.body`,
      `${CH}/ChatComposer.tsx#elevationStyles.low`,
      ...(density === 'compact' ? [`${CC}.compact`] : []),
    ],
    rn: [`${RCC}.body`, `${RCC}.pad.${density}`, `${RCC}.low`],
    fixed: composerFixed(density),
  })),
  {
    component: 'ChatComposer',
    part: 'body',
    variant: 'focus, elevation=low',
    // Core writes the focused shadow as a nested `':focus-within': {boxShadow}` block; React Native swaps to `shadow.med`.
    core: [
      {
        ref: `${CH}/ChatComposer.tsx#elevationStyles.low`,
        pseudo: ':focus-within',
      },
    ],
    rn: [`${RCC}.body`, `${RCC}.med`],
    only: ['boxShadow'],
  },
  {
    component: 'ChatComposer',
    part: 'body',
    variant: 'elevation=none',
    core: [
      `${CC}.root`,
      `${CC}.body`,
      `${CH}/ChatComposer.tsx#elevationStyles.none`,
    ],
    rn: [
      `${RCC}.body`,
      `${RCC}.pad.balanced`,
      `${RCC}.flat`,
      `${RCC}.flatPad.balanced`,
    ],
    only: ['borderWidth', 'borderColor', 'boxShadow', 'padding'],
    equivalent: {
      padding:
        'core calc(var(--_chat-composer-padding) − border width) = React Native flatPad: space.s3 − size.borderWidth',
    },
    fixed: {borderColor: '$color.border', padding: '$space.s3'},
  },
  {
    component: 'ChatComposer',
    part: 'body',
    variant: 'elevation=none, focus',
    core: [`${CH}/ChatComposer.tsx#elevationStyles.none`],
    state: ':focus-within',
    rn: [`${RCC}.body`, `${RCC}.flat`, `${RCC}.flatFocused`],
    only: ['borderColor', 'boxShadow'],
    fixed: {borderColor: '$color.border', boxShadow: '—'},
  },
  {
    component: 'ChatComposer',
    part: 'body',
    variant: 'disabled',
    core: [`${CC}.body`, `${CC}.rootDisabled`],
    rn: [`${RCC}.body`, `${RCC}.disabled`],
    only: ['backgroundColor', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
  },
  {
    component: 'ChatComposer',
    part: 'header and footer rows',
    variant: 'rest',
    core: [`${CC}.header`],
    rn: [`${RCC}.row`],
    only: ['gap'],
  },
  {
    component: 'ChatComposer',
    part: 'header and footer actions',
    variant: 'rest',
    core: [`${CC}.footerLeft`],
    rn: [`${RCC}.actions`],
    only: ['gap'],
  },
  ...(['error', 'warning'] as const).map((status): ParityEntry => ({
    component: 'ChatComposer',
    part: 'status bar',
    variant: `status=${status}`,
    core: [`${CC}.statusBar`, `${CC}.status${cap(status)}`],
    rn: [
      `${RFS}.root`,
      `${RFS}.fill.${status}`,
      `${RFS}.message`,
      `${RFS}.words.${status}`,
    ],
    // React Native shows the status as a detached FieldStatus beside the body; core tucks a bar under the body's edge
    // (padding grown by the composer radius, negative margin), so only its colours and type are compared.
    only: ['backgroundColor', 'color', 'fontSize'],
  })),
  {
    component: 'ChatComposerInput',
    part: 'input text',
    variant: 'rest',
    core: [`${CH}/ChatComposerInput.tsx#styles.editable`],
    rn: [`${F}.input`, `${F}.inputMultiline`],
    only: ['color', 'fontSize', 'lineHeight'],
    deliberate: {lineHeight: 'nativeText'},
  },
  {
    component: 'ChatComposerInput',
    part: 'input text',
    variant: 'placeholder',
    core: [`${CH}/ChatComposerInput.tsx#styles.placeholder`],
    rn: [`${F}.placeholder`],
    only: ['color'],
  },
  {
    component: 'ChatComposerDrawer',
    part: 'panel',
    variant: 'expanded',
    core: [`${CH}/ChatComposerDrawer.tsx#styles.root`],
    rn: [`${CH}/ChatComposerDrawer.styles.ts#useChatComposerDrawerStyles.root`],
    // Core draws the drawer as a `backgroundSurface` tab above the composer body (top corners `radius.chat`, bottom
    // padding grown by the radius it tucks under); React Native draws it inside the body above a divider.
    only: [
      'backgroundColor',
      'padding',
      'borderRadius',
      'borderWidth',
      'borderColor',
    ],
    deliberate: {
      backgroundColor: 'structural',
      padding: 'structural',
      borderTopStartRadius: 'structural',
      borderTopEndRadius: 'structural',
      borderBottomWidth: 'structural',
      borderBottomColor: 'structural',
    },
  },
  {
    component: 'ChatComposerDrawer',
    part: 'items',
    variant: 'expanded',
    core: [`${CH}/ChatComposerDrawer.tsx#styles.content`],
    rn: [
      `${CH}/ChatComposerDrawer.styles.ts#useChatComposerDrawerStyles.items`,
    ],
    only: ['gap'],
    fixed: {gap: '$space.s1_5'},
  },
  {
    component: 'ChatComposerDrawer',
    part: 'toggle words',
    variant: 'rest',
    core: [`${CH}/ChatComposerDrawer.tsx#styles.collapseLabel`],
    rn: [
      `${CH}/ChatComposerDrawer.styles.ts#useChatComposerDrawerStyles.label`,
    ],
    // Core sets the line box to `space.s5` to sit in its 20 px toggle row; React Native keeps the body leading.
    only: ['color', 'fontSize'],
    fixed: {fontSize: '$font.supporting.size'},
  },
  ...(['primary', 'secondary'] as const).map((variant): ParityEntry => ({
    component: 'ChatSendButton',
    part: 'button',
    variant: variant === 'primary' ? 'send (primary)' : 'stop (secondary)',
    core: [
      'Button/Button.tsx#styles.base',
      `Button/Button.tsx#variants.${variant}`,
      'Button/Button.tsx#sizeStyles.md',
    ],
    rn: [
      `${RCB}.root`,
      `${RCB}.size.md`,
      `${RCB}.fill.${variant}`,
      `${RCB}.glyph.${variant}`,
    ],
    // A circle: core rounds by `var(--_button-radius)` (chat radius − padding = a full circle at md); the icon-only
    // circle has no inline padding or label type.
    only: ['backgroundColor', 'color', 'height'],
    ...(variant === 'secondary'
      ? {fixed: {color: '$color.iconPrimary'}}
      : null),
  })),
  {
    component: 'ChatSendButton',
    part: 'button',
    variant: 'disabled',
    core: [
      'Button/Button.tsx#styles.base',
      'Button/Button.tsx#variants.primary',
      'Button/Button.tsx#styles.disabled',
    ],
    rn: [`${RCB}.root`, `${RCB}.disabledFill`, `${RCB}.disabledGlyph`],
    only: ['backgroundColor', 'color', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      color: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
  },
  {
    component: 'ChatDictationButton',
    part: 'button',
    variant: 'ghost',
    core: [
      'Button/Button.tsx#styles.base',
      'Button/Button.tsx#variants.ghost',
      'Button/Button.tsx#sizeStyles.md',
    ],
    rn: [
      `${RCB}.root`,
      `${RCB}.size.md`,
      `${RCB}.fill.ghost`,
      `${RCB}.glyph.ghost`,
    ],
    only: ['backgroundColor', 'color', 'height'],
    fixed: {color: '$color.iconPrimary'},
  },
  {
    component: 'ChatLayoutScrollButton',
    part: 'pill',
    variant: 'visible',
    core: [`${CH}/ChatLayoutScrollButton.tsx#styles.container`],
    rn: [
      `${CH}/ChatLayoutScrollButton.styles.ts#useChatLayoutScrollButtonStyles.pill`,
    ],
    fixed: {
      backgroundColor: '— (secondary Button: $color.neutral)',
      boxShadow: '— (Button elevation med)',
      height: '— (Button sm: $size.elementSm)',
      borderRadius: '— (Button: $radius.element)',
    },
  },
  {
    component: 'ChatLayoutScrollButton',
    part: 'button',
    variant: 'icon only',
    core: [
      'Button/Button.tsx#variants.ghost',
      'Button/Button.tsx#sizeStyles.md',
    ],
    rn: [
      'Button/Button.styles.ts#useButtonStyles.fill.ghost',
      'IconButton/IconButton.styles.ts#useIconButtonStyles.size.md',
    ],
    only: ['backgroundColor', 'height'],
    fixed: {backgroundColor: '$color.neutral', height: '$size.elementSm'},
  },
  // ---- ChatLayout ------------------------------------------------------------------------------------------------------
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'ChatLayout',
    part: 'message area',
    variant: `density=${density}`,
    core: [
      `${CH}/ChatLayout.tsx#styles.messageArea`,
      `${CH}/ChatLayout.tsx#styles.messageArea${cap(density)}`,
    ],
    rn: [
      `${CH}/ChatLayout.styles.ts#useChatLayoutStyles.root`,
      `${CH}/ChatLayout.styles.ts#useChatLayoutStyles.messages`,
      `${CH}/ChatLayout.styles.ts#useChatLayoutStyles.width.${density}`,
    ],
    only: ['backgroundColor', 'padding'],
    fixed: {
      backgroundColor: '$color.backgroundBody',
      paddingBottom: '—',
      paddingInline:
        density === 'compact'
          ? '$space.s3'
          : density === 'balanced'
            ? '$space.s4'
            : '$space.s6',
    },
  })),
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'ChatLayout',
    part: 'dock',
    variant: `density=${density}`,
    core: [
      `${CH}/ChatLayout.tsx#styles.dock`,
      `${CH}/ChatLayout.tsx#styles.dock${cap(density)}`,
      `${CH}/ChatLayout.tsx#styles.blurLayer`,
    ],
    rn: [
      `${CH}/ChatLayout.styles.ts#useChatLayoutStyles.dock`,
      `${CH}/ChatLayout.styles.ts#useChatLayoutStyles.dockPad.${density}`,
    ],
    // The blur layer's height is its fade; React Native draws no blur layer.
    only: ['backgroundColor', 'padding'],
    deliberate: {backgroundColor: 'noBlur'},
    fixed:
      density === 'compact'
        ? {paddingInline: '$space.s3', paddingTop: '$space.s2'}
        : density === 'balanced'
          ? {paddingInline: '$space.s4', paddingTop: '$space.s3'}
          : {
              paddingInline: '$space.s6',
              paddingTop: '$space.s4',
              paddingBottom: '$space.s4',
            },
  })),
  // ---- ChatMessageList -------------------------------------------------------------------------------------------------
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'ChatMessageList',
    part: 'rows',
    variant: `density=${density}`,
    core: [`${CH}/ChatMessageList.tsx#styles.gap${cap(density)}`],
    rn: [
      `${CH}/ChatMessageList.styles.ts#useChatMessageListStyles.content`,
      `${CH}/ChatMessageList.styles.ts#useChatMessageListStyles.pad.${density}`,
    ],
    // The row gap is the list's ItemSeparator (CHAT_LIST_DENSITY_GAP: 2/4/6 = core's s2/s4/s6), not a style leaf.
    only: ['padding'],
    fixed:
      density === 'compact'
        ? {paddingBlock: '$space.s4', paddingInline: '—'}
        : density === 'balanced'
          ? {paddingInline: '—'}
          : {paddingBlock: '$space.s4', paddingInline: '—'},
  })),
  {
    component: 'ChatMessageList',
    part: 'older-messages spinner',
    variant: 'loading',
    core: [`${CH}/ChatMessageList.tsx#styles.loadingTop`],
    rn: [`${CH}/ChatMessageList.styles.ts#useChatMessageListStyles.loading`],
    only: ['padding'],
  },
  // ---- ChatMessage -----------------------------------------------------------------------------------------------------
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'ChatMessage',
    part: 'avatar to body',
    variant: `density=${density}`,
    core: [`${CH}/ChatMessage.tsx#styles.rootGap${cap(density)}`],
    rn: [`${CH}/ChatMessage.styles.ts#useChatMessageStyles.gap.${density}`],
    only: ['gap'],
  })),
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'ChatMessage',
    part: 'between children',
    variant: `density=${density}`,
    core: [`${CH}/ChatMessage.tsx#styles.childrenGap${cap(density)}`],
    rn: [
      `${CH}/ChatMessage.styles.ts#useChatMessageStyles.children.${density}`,
    ],
    only: ['gap'],
    ...(density === 'balanced'
      ? null
      : {fixed: {gap: '$space.s1 (one body gap)'}}),
  })),
  {
    component: 'ChatMessage',
    part: 'name',
    variant: 'rest',
    core: [`${CH}/ChatMessage.tsx#styles.name`],
    rn: [`${CH}/ChatMessage.styles.ts#useChatMessageStyles.name`],
    only: ['color', 'font'],
  },
  {
    component: 'ChatMessage',
    part: 'metadata words',
    variant: 'rest',
    core: [`${CH}/ChatMessageMetadata.tsx#styles.meta`],
    rn: [`${CH}/ChatMessage.styles.ts#useChatMessageStyles.meta`],
    only: ['color', 'font'],
    fixed: {fontWeight: '$font.supporting.weight'},
  },
  // ---- ChatMessageBubble -----------------------------------------------------------------------------------------------
  ...(['assistant', 'user', 'ghost'] as const).map((variant): ParityEntry => ({
    component: 'ChatMessageBubble',
    part: 'bubble',
    variant: `${variant}, density=balanced`,
    core: [
      `${CH}/ChatMessageBubble.tsx#styles.content`,
      `${CH}/ChatMessageBubble.tsx#styles.paddingBalanced`,
      `${CH}/ChatMessageBubble.tsx#styles.${variant}`,
      ...(variant === 'ghost'
        ? [`${CH}/ChatMessageBubble.tsx#styles.paddingBlockNone`]
        : []),
    ],
    rn: [
      `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.bubble`,
      `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.${variant === 'ghost' ? 'ghost' : 'filled'}`,
      `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.pad.balanced`,
      ...(variant === 'ghost'
        ? [
            `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.ghostPad`,
          ]
        : []),
      `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.words`,
    ],
    // Core's bubble font size is the body size with the body leading inherited; React Native's words carry the body role.
    skip: ['fontWeight'],
  })),
  ...(['compact', 'spacious'] as const).map((density): ParityEntry => ({
    component: 'ChatMessageBubble',
    part: 'bubble',
    variant: `assistant, density=${density}`,
    core: [
      `${CH}/ChatMessageBubble.tsx#styles.content`,
      `${CH}/ChatMessageBubble.tsx#styles.padding${cap(density)}`,
      ...(density === 'compact'
        ? [`${CH}/ChatMessageBubble.tsx#styles.radiusCompact`]
        : []),
    ],
    rn: [
      `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.bubble`,
      `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.pad.${density}`,
      ...(density === 'compact'
        ? [
            `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.bubbleCompact`,
          ]
        : []),
    ],
    only: ['padding', 'borderRadius'],
    ...(density === 'compact'
      ? {fixed: {paddingBlock: '$space.s2', paddingInline: '$space.s3'}}
      : null),
  })),
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'ChatMessageBubble',
    part: 'name and metadata inset',
    variant: `density=${density}`,
    core: [`${CH}/ChatMessageBubble.tsx#styles.metadataPadding${cap(density)}`],
    rn: [
      `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.inlinePad.${density}`,
    ],
    only: ['paddingInline'],
    ...(density === 'compact' ? {fixed: {paddingInline: '$space.s3'}} : null),
  })),
  ...(
    [
      ['first', 'First'],
      ['middle', 'Middle'],
      ['last', 'Last'],
    ] as const
  ).flatMap(([position, Position]): ParityEntry[] => [
    {
      component: 'ChatMessageBubble',
      part: 'grouped corners',
      variant: `assistant, ${position}`,
      core: [
        `${CH}/ChatMessageBubble.tsx#styles.content`,
        `${CH}/ChatMessageBubble.tsx#styles.group${Position}Assistant`,
      ],
      rn: [
        `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.bubble`,
        `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.groupStart.${position}`,
      ],
      only: ['borderRadius'],
    },
    {
      component: 'ChatMessageBubble',
      part: 'grouped corners',
      variant: `user, ${position}`,
      core: [
        `${CH}/ChatMessageBubble.tsx#styles.content`,
        `${CH}/ChatMessageBubble.tsx#styles.group${Position}User`,
      ],
      rn: [
        `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.bubble`,
        `${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.groupEnd.${position}`,
      ],
      only: ['borderRadius'],
    },
  ]),
  {
    component: 'ChatMessageBubble',
    part: 'name',
    variant: 'rest',
    core: [`${CH}/ChatMessage.tsx#styles.name`],
    rn: [`${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.name`],
    only: ['color', 'font'],
  },
  {
    component: 'ChatMessageBubble',
    part: 'metadata words',
    variant: 'rest',
    core: [`${CH}/ChatMessageMetadata.tsx#styles.meta`],
    rn: [`${CH}/ChatMessageBubble.styles.ts#useChatMessageBubbleStyles.meta`],
    only: ['color', 'font'],
    fixed: {fontWeight: '$font.supporting.weight'},
  },
  // ---- ChatMessageMetadata ---------------------------------------------------------------------------------------------
  {
    component: 'ChatMessageMetadata',
    part: 'words',
    variant: 'rest',
    core: [`${CH}/ChatMessageMetadata.tsx#styles.meta`],
    rn: [
      `${CH}/ChatMessageMetadata.styles.ts#useChatMessageMetadataStyles.row`,
      `${CH}/ChatMessageMetadata.styles.ts#useChatMessageMetadataStyles.words`,
    ],
    only: ['color', 'font', 'gap'],
    fixed: {fontWeight: '$font.supporting.weight'},
  },
  {
    component: 'ChatMessageMetadata',
    part: 'status',
    variant: 'rest',
    core: [`${CH}/ChatMessageMetadata.tsx#styles.statusRow`],
    rn: [
      `${CH}/ChatMessageMetadata.styles.ts#useChatMessageMetadataStyles.statusRow`,
    ],
    only: ['gap'],
    fixed: {gap: '$space.s0_5'},
  },
  {
    component: 'ChatMessageMetadata',
    part: 'status',
    variant: 'error',
    core: [`${CH}/ChatMessageMetadata.tsx#styles.statusError`],
    rn: [
      `${CH}/ChatMessageMetadata.styles.ts#useChatMessageMetadataStyles.status.error`,
    ],
    only: ['color'],
  },
  // ---- ChatSystemMessage -----------------------------------------------------------------------------------------------
  {
    component: 'ChatSystemMessage',
    part: 'notice',
    variant: 'rest',
    core: [`${CH}/ChatSystemMessage.tsx#styles.root`],
    rn: [
      `${CH}/ChatSystemMessage.styles.ts#useChatSystemMessageStyles.root`,
      `${CH}/ChatSystemMessage.styles.ts#useChatSystemMessageStyles.dividerRow`,
      `${CH}/ChatSystemMessage.styles.ts#useChatSystemMessageStyles.words`,
    ],
    only: ['paddingBlock', 'gap', 'color', 'font'],
    // Core's root has no line-height of its own (it inherits the page's body leading); React Native carries the
    // supporting role's leading with its size.
    skip: ['lineHeight'],
    fixed: {
      paddingBlock: '$space.s2',
      gap: '$space.s3',
      fontWeight: '$font.supporting.weight',
    },
  },
  {
    component: 'ChatSystemMessage',
    part: 'icon to words',
    variant: 'rest',
    core: [`${CH}/ChatSystemMessage.tsx#styles.content`],
    rn: [`${CH}/ChatSystemMessage.styles.ts#useChatSystemMessageStyles.row`],
    only: ['gap'],
  },
  // ---- ChatToolCalls ---------------------------------------------------------------------------------------------------
  {
    component: 'ChatToolCalls',
    part: 'group header',
    variant: 'rest',
    core: [`${TC}.groupHeader`],
    rn: [`${RDS}.row`],
    only: ['gap', 'padding'],
    fixed: {paddingBlock: '—'},
  },
  {
    component: 'ChatToolCalls',
    part: 'group summary',
    variant: 'rest',
    core: [`${TC}.groupLabel`],
    rn: [`${RTC}.summary`],
    only: ['color', 'font'],
    fixed: {color: '$color.textPrimary'},
  },
  {
    component: 'ChatToolCalls',
    part: 'chevron',
    variant: 'rest',
    core: [`${TC}.chevron`],
    rn: [`${RDS}.chevron`],
    only: ['color'],
    fixed: {color: '$color.iconSecondary'},
  },
  {
    component: 'ChatToolCalls',
    part: 'call row',
    variant: 'rest',
    core: [`${TC}.callRow`],
    rn: [`${RTC}.row`],
    only: ['columnGap', 'paddingBlock'],
    fixed: {paddingBlock: '—'},
  },
  {
    component: 'ChatToolCalls',
    part: 'call name',
    variant: 'rest',
    core: [`${TC}.callName`],
    rn: [`${RTC}.name`],
    only: ['color', 'font'],
    fixed: {color: '$color.textPrimary', fontWeight: '$font.weight.semibold'},
  },
  {
    component: 'ChatToolCalls',
    part: 'call target',
    variant: 'rest',
    core: [`${TC}.callLabel`],
    rn: [`${RTC}.target`],
    only: ['color', 'font'],
    fixed: {
      fontSize: '$font.code.size',
      lineHeight: '$font.code.leading',
      fontWeight: '$font.code.weight',
    },
  },
  {
    component: 'ChatToolCalls',
    part: 'duration',
    variant: 'rest',
    core: [`${TC}.callDuration`],
    rn: [`${RTC}.words`],
    only: ['color', 'font'],
  },
  ...(
    [
      ['added', 'statsAdditions'],
      ['removed', 'statsDeletions'],
      ['errorMessage', 'errorText'],
    ] as const
  ).map(([leaf, ns]): ParityEntry => ({
    component: 'ChatToolCalls',
    part: leaf === 'errorMessage' ? 'error message' : `diff count (${leaf})`,
    variant: 'rest',
    core: [`${TC}.stats`, `${TC}.${ns}`],
    rn: [`${RTC}.${leaf}`],
    only: ['color', 'font'],
  })),
  ...(
    [
      ['pending', 'colorPending'],
      ['complete', 'colorComplete'],
      ['error', 'colorError'],
    ] as const
  ).map(([status, ns]): ParityEntry => ({
    component: 'ChatToolCalls',
    part: 'status glyph',
    variant: `status=${status}`,
    core: [`${TC}.${ns}`],
    rn: [`${RTC}.status.${status}`],
    only: ['color'],
    ...(status === 'pending' ? {fixed: {color: '$color.iconSecondary'}} : null),
  })),
];

// React Native icons are Images inked by `tintColor` (compared as `color`); sizes are core's rem fallbacks
// (`var(--_icon-height, 0.75rem)` … `1.5rem` at the 16 px root) against ICON_SIZE_DP drawn through `a.scaled()`.
const ICON_COLORS = [
  'primary',
  'secondary',
  'tertiary',
  'disabled',
  'accent',
  'info',
  'success',
  'error',
  'warning',
] as const;
const ICON: readonly ParityEntry[] = [
  ...(['xsm', 'sm', 'md', 'lg'] as const).map((size): ParityEntry => ({
    component: 'Icon',
    part: 'glyph',
    variant: `size=${size}`,
    core: [`Icon/IconSize.stylex.ts#iconSizeStyles.${size}`],
    rn: [`Icon/Icon.styles.ts#useIconStyles.size.${size}`],
    only: ['height'],
  })),
  ...ICON_COLORS.map((color): ParityEntry => ({
    component: 'Icon',
    part: 'glyph',
    variant: `color=${color}`,
    core: [`Icon/Icon.tsx#colorStyles.${color}`],
    rn: [`Icon/Icon.styles.ts#useIconStyles.color.${color}`],
    only: ['color'],
    ...(color === 'accent' ? {fixed: {color: '$color.iconAccent'}} : null),
  })),
];

export const CONTENT_ENTRIES: readonly ParityEntry[] = [
  ...TEXT,
  ...HEADING,
  ...AVATAR,
  ...AVATAR_GROUP,
  ...THUMBNAIL,
  ...ICON,
  ...METADATA_LIST,
  ...MARKDOWN,
  ...CHAT,
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const CONTENT_UNAUDITED: Readonly<Record<string, string>> = {};
