// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: CheckboxInput, CheckboxList, RadioList, Switch, Slider, Indicator, SelectableCard.
 * Core: each component's own stylex (`<Folder>/<Component>.tsx`), the indicators in `Indicator/`; React Native: the
 * family's `*.styles.ts` tables. The label blocks (CheckboxInput, Switch, the lists) are core FieldLabel, audited in the
 * field family; SelectableCard's frame is Card's table (Card/Card.styles.ts, surfaces family) read through its own
 * re-export, and its corner check is CheckIndicator (below).
 */
import type {ParityEntry} from '../compare';

const SIZES = ['sm', 'md'] as const;

const CI = 'CheckboxInput/CheckboxInput.tsx#styles';
const RCI = 'CheckboxInput/CheckboxInput.styles.ts#useCheckboxInputStyles';
const CB = 'Indicator/CheckboxIndicator.tsx';
const RCB = 'Indicator/CheckboxIndicator.styles.ts#useCheckboxIndicatorStyles';
const RI = 'Indicator/RadioIndicator.tsx';
const RRI = 'Indicator/RadioIndicator.styles.ts#useRadioIndicatorStyles';
const CK = 'Indicator/CheckIndicator.tsx#styles';
const RCK = 'Indicator/CheckIndicator.styles.ts#useCheckIndicatorStyles';
const RL = 'RadioList/RadioList.tsx#styles';
const RRL = 'RadioList/RadioList.styles.ts#useRadioListStyles';
const ITEM = 'Item/Item.styles.ts#useItemStyles';
const SW = 'Switch/Switch.tsx';
const RSW = 'Switch/Switch.styles.ts#useSwitchStyles';
const SL = 'Slider/Slider.tsx#styles';
const RSL = 'Slider/Slider.styles.ts#useSliderStyles';
const CARD = 'Card/Card.tsx';
const SC = 'SelectableCard/SelectableCard.tsx#styles';
const RSC = 'SelectableCard/SelectableCard.styles.ts#useSelectableCardStyles';

const DISABLED_INDICATOR = {
  opacity: 'noOpacityDisabled',
  backgroundColor: 'noOpacityDisabled',
  color: 'noOpacityDisabled',
} as const;

const CARD_VARIANTS = [
  'default',
  'transparent',
  'muted',
  'blue',
  'cyan',
  'gray',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
] as const;
/** Core `selectedStyleForVariant`: the neutral variants ring in the accent, the named ones in their own border colour. */
const selectedNamespace = (variant: (typeof CARD_VARIANTS)[number]) =>
  variant === 'default' || variant === 'transparent' || variant === 'muted'
    ? 'selected'
    : `selected${variant[0]!.toUpperCase()}${variant.slice(1)}`;

export const SELECTION_ENTRIES: readonly ParityEntry[] = [
  // ── CheckboxInput ──
  ...SIZES.map((size): ParityEntry => ({
    component: 'CheckboxInput',
    part: 'row (box beside the label)',
    variant: `rest, size=${size}`,
    core: [`${CI}.container`],
    rn: [`${RCI}.row`, `${RCI}.gap.${size}`],
    // The row's corners only shape the platform press fill and focus ring over the whole row (core paints the box alone).
    deliberate: {borderRadius: 'rowPressFill'},
    ...(size === 'sm' ? {fixed: {gap: '$space.s1_5'}} : null),
  })),

  // ── Indicator: CheckboxIndicator ──
  ...SIZES.flatMap((size): ParityEntry[] => [
    {
      component: 'Indicator (CheckboxIndicator)',
      part: 'box',
      variant: `unchecked, size=${size}`,
      core: [
        `${CB}#styles.box`,
        `${CB}#boxSizeStyles.${size}`,
        `${CB}#styles.unchecked`,
      ],
      rn: [
        `${RCB}.box`,
        `${RCB}.size.${size}`,
        `${RCB}.paint.unchecked`,
        `${RCB}.ink.unchecked`,
      ],
    },
    {
      component: 'Indicator (CheckboxIndicator)',
      part: 'box',
      variant: `checked, size=${size}`,
      core: [
        `${CB}#styles.box`,
        `${CB}#boxSizeStyles.${size}`,
        `${CB}#styles.checked`,
      ],
      rn: [
        `${RCB}.box`,
        `${RCB}.size.${size}`,
        `${RCB}.paint.checked`,
        `${RCB}.ink.checked`,
      ],
    },
    {
      // The bar's fill is the box's ink (onAccent), set inline from `ink`; its colour is the checked entry's `color`.
      component: 'Indicator (CheckboxIndicator)',
      part: 'indeterminate bar',
      variant: `size=${size}`,
      core: [
        `${CB}#styles.indeterminateMark`,
        `${CB}#indeterminateSizeStyles.${size}`,
      ],
      rn: [`${RCB}.dash.${size}`],
      only: ['borderRadius', 'height'],
    },
  ]),
  {
    component: 'Indicator (CheckboxIndicator)',
    part: 'box',
    variant: 'disabled, unchecked',
    core: [
      `${CB}#styles.box`,
      `${CB}#boxSizeStyles.md`,
      `${CB}#styles.unchecked`,
      `${CB}#styles.disabled`,
      `${CB}#styles.disabledUnchecked`,
    ],
    rn: [
      `${RCB}.box`,
      `${RCB}.size.md`,
      `${RCB}.paint.disabledUnchecked`,
      `${RCB}.ink.disabledUnchecked`,
    ],
    deliberate: {opacity: 'noOpacityDisabled', color: 'noOpacityDisabled'},
  },
  {
    component: 'Indicator (CheckboxIndicator)',
    part: 'box',
    variant: 'disabled, checked',
    core: [
      `${CB}#styles.box`,
      `${CB}#boxSizeStyles.md`,
      `${CB}#styles.checked`,
      `${CB}#styles.disabled`,
    ],
    rn: [
      `${RCB}.box`,
      `${RCB}.size.md`,
      `${RCB}.paint.disabledChecked`,
      `${RCB}.ink.disabledChecked`,
    ],
    deliberate: DISABLED_INDICATOR,
    fixed: {borderColor: '$color.iconDisabled'},
  },
  {
    component: 'Indicator (CheckboxIndicator)',
    part: 'checkmark',
    variant: 'checked',
    core: [`${CB}#styles.checkmark`],
    rn: [`${RCB}.ink.checked`],
    only: ['color'],
  },

  // ── Indicator: RadioIndicator ──
  ...SIZES.flatMap((size): ParityEntry[] => [
    {
      component: 'Indicator (RadioIndicator)',
      part: 'circle',
      variant: `unchecked, size=${size}`,
      core: [
        `${RI}#styles.circle`,
        `${RI}#circleSizeStyles.${size}`,
        `${RI}#styles.unchecked`,
      ],
      rn: [`${RRI}.circle`, `${RRI}.size.${size}`, `${RRI}.paint.unchecked`],
      equivalent: {
        borderRadius:
          'Core 50 % of the square circle box; React Native radius.full. Both a circle.',
      },
    },
    {
      component: 'Indicator (RadioIndicator)',
      part: 'circle',
      variant: `checked, size=${size}`,
      core: [
        `${RI}#styles.circle`,
        `${RI}#circleSizeStyles.${size}`,
        `${RI}#styles.checked`,
      ],
      rn: [`${RRI}.circle`, `${RRI}.size.${size}`, `${RRI}.paint.checked`],
      equivalent: {
        borderRadius:
          'Core 50 % of the square circle box; React Native radius.full. Both a circle.',
      },
    },
    {
      // The dot's fill is the circle's ink (onAccent), set inline from `ink`.
      component: 'Indicator (RadioIndicator)',
      part: 'dot',
      variant: `checked, size=${size}`,
      core: [`${RI}#styles.dot`, `${RI}#dotSizeStyles.${size}`],
      rn: [`${RRI}.dot.${size}`],
      only: ['borderRadius', 'height'],
      equivalent: {
        borderRadius:
          'Core 50 % of the square dot; React Native radius.full. Both a circle.',
        height:
          'Core scales the circle’s outer side (100 % of its content box plus both borders) by 8/20 (sm) or 10/24 (md): 8 and 10, React Native’s values.',
      },
    },
  ]),
  {
    component: 'Indicator (RadioIndicator)',
    part: 'circle',
    variant: 'disabled, unchecked',
    core: [
      `${RI}#styles.circle`,
      `${RI}#circleSizeStyles.md`,
      `${RI}#styles.unchecked`,
      `${RI}#styles.disabled`,
      `${RI}#styles.disabledUnchecked`,
    ],
    rn: [`${RRI}.circle`, `${RRI}.size.md`, `${RRI}.paint.disabledUnchecked`],
    deliberate: {opacity: 'noOpacityDisabled'},
    equivalent: {
      borderRadius:
        'Core 50 % of the square circle box; React Native radius.full. Both a circle.',
    },
  },
  {
    component: 'Indicator (RadioIndicator)',
    part: 'circle',
    variant: 'disabled, checked',
    core: [
      `${RI}#styles.circle`,
      `${RI}#circleSizeStyles.md`,
      `${RI}#styles.checked`,
      `${RI}#styles.disabled`,
    ],
    rn: [`${RRI}.circle`, `${RRI}.size.md`, `${RRI}.paint.disabledChecked`],
    deliberate: {
      opacity: 'noOpacityDisabled',
      backgroundColor: 'noOpacityDisabled',
    },
    fixed: {borderColor: '$color.iconDisabled'},
    equivalent: {
      borderRadius:
        'Core 50 % of the square circle box; React Native radius.full. Both a circle.',
    },
  },

  // ── Indicator: CheckIndicator (also SelectableCard's corner check) ──
  {
    component: 'Indicator (CheckIndicator)',
    part: 'check glyph',
    variant: 'rest',
    core: [`${CK}.slot`, `${CK}.enabled`],
    rn: [`${RCK}.slot`, `${RCK}.ink.enabled`],
    only: ['color'],
  },
  {
    component: 'Indicator (CheckIndicator)',
    part: 'check glyph',
    variant: 'disabled',
    core: [`${CK}.slot`, `${CK}.disabled`],
    rn: [`${RCK}.slot`, `${RCK}.ink.disabled`],
    only: ['color'],
  },

  // ── CheckboxList ──
  {
    // The row's padding, words and density are Item's (lists family); the box is CheckboxIndicator (sm in a compact list).
    component: 'CheckboxList (CheckboxListItem)',
    part: 'row',
    variant: 'checked (not disabled or read-only)',
    core: ['CheckboxList/CheckboxListItem.tsx#styles.selected'],
    rn: [
      'CheckboxList/CheckboxListItem.styles.ts#useCheckboxListItemStyles.row',
      'CheckboxList/CheckboxListItem.styles.ts#useCheckboxListItemStyles.selected',
    ],
    only: ['backgroundColor'],
    fixed: {backgroundColor: '—'},
  },

  // ── RadioList ──
  {
    // Core's rows are bare and the group's gap spaces them; here each option is a pressable Item row whose block
    // padding (touchHeight, below) carries that spacing.
    component: 'RadioList',
    part: 'options',
    variant: 'vertical',
    core: [`${RL}.radiogroup`, `${RL}.vertical`],
    rn: [`${RRL}.options.vertical`],
    only: ['gap'],
    deliberate: {gap: 'structural'},
  },
  {
    // Each row's inline padding (s2) sits on both sides of the gap, so the group adds s1: s2 + s1 + s2 = core's s5.
    component: 'RadioList',
    part: 'options',
    variant: 'horizontal',
    core: [`${RL}.radiogroup`, `${RL}.horizontal`],
    rn: [`${RRL}.options.horizontal`],
    only: ['gap'],
    deliberate: {gap: 'structural'},
    fixed: {columnGap: '$space.s2'},
  },
  {
    component: 'RadioList (RadioListItem)',
    part: 'row',
    variant: 'rest',
    core: ['RadioList/RadioListItem.tsx#rowStyles.root'],
    rn: [
      `${ITEM}.root`,
      `${ITEM}.density.balanced`,
      'RadioList/RadioListItem.styles.ts#useRadioListItemStyles.row',
    ],
    skip: ['gap'],
    // Core's touch press paints the circle alone on a bare row; here the whole row is the press target with the
    // platform fill, so it keeps a pressable row's inset and corners, and its block padding toward the touch floor.
    deliberate: {
      paddingBlock: 'touchHeight',
      paddingInline: 'rowPressFill',
      borderRadius: 'rowPressFill',
    },
  },

  // ── Switch ──
  ...SIZES.map((size): ParityEntry => ({
    component: 'Switch',
    part: 'row (switch beside the label)',
    variant: `rest, size=${size}`,
    core: [`${SW}#styles.container`],
    rn: [`${RSW}.row`, `${RSW}.gap.${size}`],
    deliberate: {height: 'touchHeight'},
    ...(size === 'sm' ? {fixed: {gap: '$space.s1_5'}} : null),
  })),
  ...(['off', 'on'] as const).map((state): ParityEntry => ({
    component: 'Switch',
    part: 'track (system switch)',
    variant: `${state}, size=md`,
    core: [
      `${SW}#styles.track`,
      `${SW}#trackSizeStyles.md`,
      `${SW}#styles.track${state === 'on' ? 'On' : 'Off'}`,
    ],
    rn: [`${RSW}.track.${state}`],
    deliberate: {
      height: 'nativeSwitch',
      borderRadius: 'nativeSwitch',
      padding: 'nativeSwitch',
    },
  })),
  {
    component: 'Switch',
    part: 'track (system switch)',
    variant: 'disabled, off',
    core: [
      `${SW}#styles.track`,
      `${SW}#styles.trackOff`,
      `${SW}#styles.trackDisabled`,
      `${SW}#styles.trackDisabledOff`,
    ],
    rn: [`${RSW}.track.disabledOff`],
    only: ['backgroundColor', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
  },
  {
    component: 'Switch',
    part: 'track (system switch)',
    variant: 'disabled, on',
    core: [
      `${SW}#styles.track`,
      `${SW}#styles.trackOn`,
      `${SW}#styles.trackDisabled`,
    ],
    rn: [`${RSW}.track.disabledOn`],
    only: ['backgroundColor', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
  },
  {
    component: 'Switch',
    part: 'thumb (system switch)',
    variant: 'on, size=md',
    core: [
      `${SW}#styles.thumb`,
      `${SW}#thumbOnSizeStyles.md`,
      `${SW}#styles.thumbOn`,
    ],
    rn: [`${RSW}.thumb`],
    deliberate: {height: 'nativeSwitch', borderRadius: 'nativeSwitch'},
    fixed: {backgroundColor: '$color.onAccent (as the tint `color`)'},
  },
  ...SIZES.flatMap((size): ParityEntry[] =>
    (['off', 'on'] as const).flatMap((state): ParityEntry[] => {
      const Cap = state === 'on' ? 'On' : 'Off';
      const before = {
        sm: {
          height: '$space.s5',
          padding: '$space.s0_5',
          thumb: 'computed:-992',
        },
        md: {height: '$space.s6', padding: '$space.s1', thumb: 'computed:-993'},
      }[size];
      return [
        {
          component: 'Switch',
          part: 'track (token-drawn: the default; square under Y2K)',
          variant: `${state}, size=${size}`,
          core: [
            `${SW}#styles.track`,
            `${SW}#trackSizeStyles.${size}`,
            `${SW}#styles.track${Cap}`,
          ],
          rn: [
            `${RSW}.tokenTrack.box`,
            `${RSW}.tokenTrack.${size}`,
            `${RSW}.track.${state}`,
          ],
          fixed: {
            height: before.height,
            paddingInline: before.padding,
            paddingBlock: '—',
          },
        },
        {
          component: 'Switch',
          part: 'thumb (token-drawn: the default; square under Y2K)',
          variant: `${state}, size=${size}`,
          core: [
            `${SW}#styles.thumb`,
            `${SW}#thumb${Cap}SizeStyles.${size}`,
            `${SW}#styles.thumb${Cap}`,
          ],
          rn: [
            `${RSW}.tokenThumb.box`,
            `${RSW}.tokenThumb.${size}`,
            `${RSW}.thumb`,
          ],
          fixed: {height: before.thumb, backgroundColor: '$color.onAccent'},
          ...(state === 'off' ? {deliberate: {height: 'thumbScale'}} : null),
          equivalent: {
            borderRadius:
              'Core 50 % of the square thumb; React Native radius.full. Both a circle.',
          },
        },
      ];
    }),
  ),

  // ── Slider ──
  {
    component: 'Slider',
    part: 'touch area (track container)',
    variant: 'horizontal',
    core: [`${SL}.trackContainer`, `${SL}.trackContainerHorizontal`],
    rn: [`${RSL}.area`, `${RSL}.areaHorizontal`],
    only: ['height'],
    deliberate: {height: 'touchHeight'},
  },
  {
    component: 'Slider',
    part: 'touch area (track container)',
    variant: 'vertical',
    core: [`${SL}.trackContainer`, `${SL}.trackContainerVertical`],
    rn: [`${RSL}.area`, `${RSL}.areaVertical`],
    only: ['height'],
    fixed: {height: 'computed:4020'},
  },
  {
    component: 'Slider',
    part: 'touch area (track container)',
    variant: 'disabled',
    core: [`${SL}.trackContainer`, `${SL}.trackContainerDisabled`],
    rn: [`${RSL}.area`],
    only: ['opacity'],
    deliberate: {opacity: 'noOpacityDisabled'},
  },
  {
    component: 'Slider',
    part: 'track',
    variant: 'horizontal',
    core: [`${SL}.track`, `${SL}.trackHorizontal`],
    rn: [`${RSL}.track`, `${RSL}.trackHorizontal`],
    fixed: {height: '$space.s1'},
  },
  {
    // Core clips the fill to a 4 px box; here the fill is laid absolutely across the track (top/bottom 0), whose
    // height is the track entry's.
    component: 'Slider',
    part: 'fill',
    variant: 'horizontal',
    core: [
      `${SL}.fillClip`,
      `${SL}.fillClipHorizontal`,
      `${SL}.filledTrack`,
      `${SL}.filledTrackHorizontal`,
    ],
    rn: [`${RSL}.fill`, `${RSL}.fillHorizontal`],
    deliberate: {height: 'structural'},
  },
  {
    component: 'Slider',
    part: 'fill',
    variant: 'disabled',
    core: [`${SL}.filledTrack`],
    rn: [`${RSL}.fill`, `${RSL}.fillDisabled`],
    only: ['backgroundColor'],
    deliberate: {backgroundColor: 'noOpacityDisabled'},
  },
  {
    component: 'Slider',
    part: 'thumb',
    variant: 'rest',
    core: [`${SL}.thumb`],
    rn: [`${RSL}.thumb`],
    fixed: {
      backgroundColor: '$color.backgroundCard',
      borderWidth: '$size.borderWidth',
      borderColor: '$color.border',
      boxShadow: '$shadow.low',
      height: '$space.s5',
    },
  },
  {
    component: 'Slider',
    part: 'thumb',
    variant: 'disabled',
    core: [`${SL}.thumb`, `${SL}.thumbDisabled`],
    rn: [`${RSL}.thumb`, `${RSL}.thumbDisabled`],
    only: ['backgroundColor', 'borderWidth', 'borderColor'],
    fixed: {borderWidth: '$size.borderWidth', borderColor: '$color.border'},
  },
  {
    component: 'Slider',
    part: 'mark',
    variant: 'horizontal',
    core: [`${SL}.mark`, `${SL}.markHorizontal`],
    rn: [`${RSL}.mark`, `${RSL}.markCross`],
    fixed: {height: '$space.s2'},
  },
  {
    component: 'Slider',
    part: 'mark',
    variant: 'vertical',
    core: [`${SL}.mark`, `${SL}.markVertical`],
    rn: [`${RSL}.mark`, `${RSL}.markCrossVertical`],
    fixed: {height: '$space.s2'},
  },
  {
    component: 'Slider',
    part: 'mark',
    variant: 'filled',
    core: [`${SL}.mark`, `${SL}.markHorizontal`, `${SL}.markFilled`],
    rn: [`${RSL}.mark`, `${RSL}.markCross`, `${RSL}.markFilled`],
    only: ['backgroundColor'],
  },
  {
    component: 'Slider',
    part: 'mark',
    variant: 'filled, disabled',
    core: [`${SL}.mark`, `${SL}.markFilled`],
    rn: [`${RSL}.mark`, `${RSL}.markFilledDisabled`],
    only: ['backgroundColor'],
    deliberate: {backgroundColor: 'noOpacityDisabled'},
  },
  {
    component: 'Slider',
    part: 'mark label',
    variant: 'rest',
    core: [`${SL}.markLabel`],
    rn: [`${RSL}.markLabelWords`],
    only: ['font', 'color'],
  },
  {
    // Placement differs (core: beside the track in `sliderRow`; here: the label row's trailing slot); type and ink match.
    component: 'Slider',
    part: 'value text (valueDisplay=text)',
    variant: 'rest',
    core: [`${SL}.textValue`],
    rn: [`${RSL}.value`],
    only: ['font', 'color'],
    fixed: {
      fontSize: '$font.supporting.size',
      lineHeight: '$font.supporting.leading',
      fontWeight: '$font.supporting.weight',
      color: '$color.textSecondary',
    },
  },
  {
    component: 'Slider',
    part: 'value text (valueDisplay=text)',
    variant: 'disabled',
    core: [`${SL}.textValue`],
    rn: [`${RSL}.value`, `${RSL}.valueDisabled`],
    only: ['color'],
    deliberate: {color: 'noOpacityDisabled'},
  },

  // ── SelectableCard (frame = Card's table; core's ring is the `--_card-ring` custom property, not comparable here) ──
  {
    component: 'SelectableCard',
    part: 'frame',
    variant: 'rest, variant=default',
    core: [
      `${CARD}#styles.card`,
      `${CARD}#styles.withBorder`,
      `${CARD}#variantStyles.default`,
      `${SC}.interactive`,
    ],
    rn: [`${RSC}.frame`, `${RSC}.variant.default`, `${RSC}.shadow.none`],
    skip: ['padding', 'boxShadow'],
  },
  // Selected: the ring and the border colour come from Card's `selectedShadow` (surfaces family's table); on the
  // borderless variants core's selected `borderColor` lands on a card with no border width and draws nothing.
  ...CARD_VARIANTS.map((variant): ParityEntry => ({
    component: 'SelectableCard',
    part: 'frame',
    variant: `selected, variant=${variant}`,
    core: [
      `${CARD}#styles.card`,
      ...(variant === 'default' ? [`${CARD}#styles.withBorder`] : []),
      `${CARD}#variantStyles.${variant}`,
      `${SC}.${selectedNamespace(variant)}`,
    ],
    rn: [
      `${RSC}.frame`,
      `${RSC}.variant.${variant}`,
      `${RSC}.selectedShadow.${variant}.none`,
    ],
    skip: ['padding', 'boxShadow'],
  })),
  {
    component: 'SelectableCard',
    part: 'frame',
    variant: 'disabled',
    core: [
      `${CARD}#styles.card`,
      `${CARD}#styles.withBorder`,
      `${CARD}#variantStyles.default`,
      `${SC}.disabled`,
    ],
    rn: [
      `${RSC}.frame`,
      `${RSC}.variant.default`,
      `${RSC}.shadow.none`,
      `${RSC}.disabledFrame`,
    ],
    only: ['backgroundColor', 'borderColor', 'opacity'],
    deliberate: {opacity: 'noOpacityDisabled'},
  },
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const SELECTION_UNAUDITED: Readonly<Record<string, string>> = {};
