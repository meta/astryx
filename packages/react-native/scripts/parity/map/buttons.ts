// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: Button, IconButton, ToggleButton, ButtonGroup, SegmentedControl, Link.
 * Core: Button/Button.tsx (`styles`, `sizeStyles`, `variants`, `elevationStyles`, `groupStyles`, `loadingStyles`; IconButton
 * and ToggleButton render a core Button), ToggleButton's pressed fill and label weight, ButtonGroup's elevation,
 * SegmentedControl's track and segments, Link's words. React Native: Button/Button.styles.ts `useButtonStyles` (shared by
 * IconButton and ToggleButton), each component's own table, and Text/Text.styles.ts for Link's words.
 */
import type {ParityEntry} from '../compare';

const BTN = 'Button/Button.tsx';
const B = 'Button/Button.styles.ts#useButtonStyles';
const IB = 'IconButton/IconButton.styles.ts#useIconButtonStyles';
const TB = 'ToggleButton/ToggleButton.styles.ts#useToggleButtonStyles';
const TBG =
  'ToggleButton/ToggleButtonGroup.styles.ts#useToggleButtonGroupStyles';
const BG = 'ButtonGroup/ButtonGroup.styles.ts#useButtonGroupStyles';
const SC = 'SegmentedControl/SegmentedControl.tsx';
const SCI = 'SegmentedControl/SegmentedControlItem.tsx';
const RSC =
  'SegmentedControl/SegmentedControl.styles.ts#useSegmentedControlStyles';
const RSCI =
  'SegmentedControl/SegmentedControlItem.styles.ts#useSegmentedControlItemStyles';
const LINK = 'Link/Link.tsx';
const RL = 'Link/Link.styles.ts#useLinkStyles';
const TEXT = 'Text/Text.styles.ts#useTextStyles';

const SIZES = ['sm', 'md', 'lg'] as const;
const VARIANTS = ['primary', 'secondary', 'ghost', 'destructive'] as const;
const ELEVATIONS = ['low', 'med', 'high'] as const;
const CONCENTRIC =
  'max(0, radius.element − space.s0_5): the track radius less the track padding, as core’s max(0px, calc(--_segmented-control-radius − --_segmented-control-padding))';
const LAST_CHILD =
  ':nth-last-child(1 of :not([popover]):not(template):not(dialog))';

const buttonSizeFixed = (
  size: (typeof SIZES)[number],
): Record<string, string> => ({
  ...(size === 'sm' ? {paddingInline: '$space.s2', gap: '$space.s1'} : null),
  ...(size === 'md' ? {gap: '$space.s1_5'} : null),
  ...(size === 'lg' ? {paddingInline: '$space.s4'} : null),
});

export const BUTTONS_ENTRIES: readonly ParityEntry[] = [
  // ---- Button -------------------------------------------------------------------------------------------------------
  ...SIZES.map((size): ParityEntry => ({
    component: 'Button',
    part: 'frame',
    variant: `size=${size}`,
    core: [`${BTN}#styles.base`, `${BTN}#sizeStyles.${size}`],
    rn: [`${B}.root`, `${B}.size.${size}`],
    skip: ['font', 'color'],
    deliberate: {paddingBlock: 'touchHeight'},
    ...(Object.keys(buttonSizeFixed(size)).length
      ? {fixed: buttonSizeFixed(size)}
      : null),
  })),
  ...VARIANTS.map((variant): ParityEntry => ({
    component: 'Button',
    part: 'frame',
    variant: `variant=${variant}`,
    core: [`${BTN}#styles.base`, `${BTN}#variants.${variant}`],
    rn: [`${B}.root`, `${B}.fill.${variant}`],
    only: [
      'backgroundColor',
      'borderWidth',
      'borderColor',
      'boxShadow',
      'opacity',
    ],
    ...(variant === 'destructive'
      ? {
          fixed: {backgroundColor: '$color.errorMuted'},
          deliberate: {backgroundColor: 'textContrast' as const},
        }
      : null),
  })),
  ...VARIANTS.map((variant): ParityEntry => ({
    component: 'Button',
    part: 'label',
    variant: `variant=${variant}`,
    core: [`${BTN}#styles.base`, `${BTN}#variants.${variant}`],
    rn: [`${B}.label`, `${B}.words.${variant}`],
    only: ['font', 'color'],
    fixed:
      variant === 'destructive'
        ? {fontWeight: '$font.label.weight', color: '$color.textError'}
        : {fontWeight: '$font.label.weight'},
  })),
  ...VARIANTS.map((variant): ParityEntry => ({
    component: 'Button',
    part: 'frame',
    variant: `variant=${variant}, disabled`,
    core: [
      `${BTN}#styles.base`,
      `${BTN}#variants.${variant}`,
      `${BTN}#styles.disabled`,
    ],
    rn: [`${B}.root`, `${B}.disabledFill.${variant}`],
    only: [
      'backgroundColor',
      'borderWidth',
      'borderColor',
      'boxShadow',
      'opacity',
    ],
    deliberate:
      variant === 'ghost'
        ? {opacity: 'noOpacityDisabled'}
        : {backgroundColor: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  })),
  ...VARIANTS.map((variant): ParityEntry => ({
    component: 'Button',
    part: 'label',
    variant: `variant=${variant}, disabled`,
    core: [`${BTN}#styles.base`, `${BTN}#variants.${variant}`],
    rn: [`${B}.label`, `${B}.disabledWords`],
    only: ['color'],
    deliberate: {color: 'noOpacityDisabled'},
  })),
  {
    component: 'Button',
    part: 'label',
    variant: 'loading (label kept for width, ring drawn over it)',
    core: [`${BTN}#loadingStyles.hiddenContent`],
    rn: [`${B}.label`, `${B}.concealedLabel`],
    only: ['color'],
  },
  ...ELEVATIONS.map((elevation): ParityEntry => ({
    component: 'Button',
    part: 'frame',
    variant: `elevation=${elevation}`,
    core: [`${BTN}#elevationStyles.${elevation}`],
    rn: [`${B}.shadow.${elevation}`],
    only: ['boxShadow'],
  })),
  {
    component: 'Button',
    part: 'focus ring',
    variant: 'focus from a keyboard',
    core: [`${BTN}#styles.base`],
    state: ':focus-visible',
    rn: [`${B}.focusRing`],
    only: ['outlineOffset'],
  },
  {
    component: 'Button',
    part: 'focus ring',
    variant: 'variant=destructive, focus from a keyboard',
    core: [`${BTN}#variants.destructive`],
    state: ':focus-visible',
    rn: [`${B}.focusRing`, `${B}.destructiveFocusRing`],
    only: ['outlineColor'],
    fixed: {outlineColor: '$color.textError'},
  },

  // ---- IconButton (core renders a Button with `isIconOnly`) -----------------------------------------------------------
  ...SIZES.map((size): ParityEntry => ({
    component: 'IconButton',
    part: 'frame (square)',
    variant: `size=${size}`,
    core: [
      `${BTN}#styles.base`,
      `${BTN}#styles.iconOnly`,
      `${BTN}#sizeStyles.${size}`,
    ],
    rn: [`${B}.root`, `${B}.size.${size}`, `${IB}.size.${size}`],
    skip: ['font', 'color'],
    ...(size === 'lg'
      ? null
      : {fixed: {gap: size === 'sm' ? '$space.s1' : '$space.s1_5'}}),
  })),
  ...(['primary', 'secondary', 'ghost'] as const).map(
    (variant): ParityEntry => ({
      component: 'IconButton',
      part: 'icon ink',
      variant: `variant=${variant}`,
      core: [`${BTN}#variants.${variant}`],
      rn: [`${B}.words.${variant}`],
      only: ['color'],
    }),
  ),

  // IconButton `isPressed` (library addition, gap wave 3) borrows core ToggleButton's pressed fill: core has no pressed
  // IconButton, so the comparison is with the ToggleButton it imitates (a ghost Button plus `pressedStyles.background`).
  // `xl` has no core size to compare (core stops at lg).
  {
    component: 'IconButton',
    part: 'frame (toggle, library addition)',
    variant: 'isPressed, secondary or ghost',
    core: [
      `${BTN}#styles.base`,
      `${BTN}#variants.ghost`,
      'ToggleButton/ToggleButton.tsx#pressedStyles.background',
    ],
    rn: [`${B}.root`, `${TB}.fill.pressed`],
    only: [
      'backgroundColor',
      'borderWidth',
      'borderColor',
      'boxShadow',
      'opacity',
    ],
    fixed: {backgroundColor: '$color.neutral'},
  },
  {
    component: 'IconButton',
    part: 'frame (toggle, library addition)',
    variant: 'isPressed, disabled',
    core: [
      `${BTN}#styles.base`,
      `${BTN}#variants.ghost`,
      'ToggleButton/ToggleButton.tsx#pressedStyles.background',
      `${BTN}#styles.disabled`,
    ],
    rn: [`${B}.root`, `${TB}.fill.disabledPressed`],
    only: ['backgroundColor', 'borderWidth', 'borderColor', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
  },

  // ---- ButtonGroup (core: the members' `groupStyles`; RN: one clipped surface with divider views) ----------------------
  ...(['horizontal', 'vertical'] as const).map((orientation): ParityEntry => ({
    component: 'ButtonGroup',
    part: 'seam between members',
    variant: `orientation=${orientation}`,
    core: [`${BTN}#groupStyles.${orientation}`],
    rn: [`${BG}.divider.${orientation}`],
    only:
      orientation === 'horizontal'
        ? ['borderStartWidth', 'borderStartColor']
        : ['borderTopWidth', 'borderTopColor'],
    fixed:
      orientation === 'horizontal'
        ? {
            borderStartWidth: '— (a view `width: $size.borderWidth`)',
            borderStartColor: '— (a view filled `$color.border`)',
          }
        : {
            borderTopWidth: '— (a view `height: $size.borderWidth`)',
            borderTopColor: '— (a view filled `$color.border`)',
          },
  })),
  ...(['horizontal', 'vertical'] as const).map((orientation): ParityEntry => ({
    component: 'ButtonGroup',
    part: 'seam between members',
    variant: `orientation=${orientation}, before a primary or destructive member`,
    core: [
      `${BTN}#groupStyles.${orientation}`,
      `${BTN}#groupStyles.${orientation === 'horizontal' ? 'onSolidHorizontal' : 'onSolidVertical'}`,
    ],
    rn: [`${BG}.divider.${orientation}`, `${BG}.dividerOnSolid.${orientation}`],
    only:
      orientation === 'horizontal'
        ? ['borderStartWidth', 'borderStartColor']
        : ['borderTopWidth', 'borderTopColor'],
    fixed:
      orientation === 'horizontal'
        ? {borderStartColor: '$color.border'}
        : {borderTopColor: '$color.border'},
  })),
  {
    component: 'ButtonGroup',
    part: 'outer corners (first member)',
    variant: 'orientation=horizontal',
    core: [{ref: `${BTN}#groupStyles.horizontal`, state: ':first-child'}],
    rn: [`${B}.root`],
    only: ['borderTopStartRadius', 'borderBottomStartRadius'],
  },
  {
    component: 'ButtonGroup',
    part: 'outer corners (last member)',
    variant: 'orientation=horizontal',
    core: [{ref: `${BTN}#groupStyles.horizontal`, state: LAST_CHILD}],
    rn: [`${B}.root`],
    only: ['borderTopEndRadius', 'borderBottomEndRadius'],
  },
  {
    component: 'ButtonGroup',
    part: 'outer corners (group surface clip)',
    variant: 'orientation=vertical, first and last member',
    core: [{ref: `${BTN}#groupStyles.vertical`, state: ':first-child'}],
    rn: [`${BG}.surface`],
    only: ['borderTopStartRadius', 'borderTopEndRadius'],
  },
  ...ELEVATIONS.map((elevation): ParityEntry => ({
    component: 'ButtonGroup',
    part: 'group (one shadow under the whole surface)',
    variant: `elevation=${elevation}`,
    core: [
      `ButtonGroup/ButtonGroup.tsx#styles.group`,
      `ButtonGroup/ButtonGroup.tsx#elevationStyles.${elevation}`,
    ],
    rn: [`${BG}.root`, `${BG}.shadow.${elevation}`],
    only: ['boxShadow', 'borderRadius'],
  })),

  // ---- ToggleButton (core: a ghost Button plus the pressed fill and semibold words) ------------------------------------
  {
    component: 'ToggleButton',
    part: 'frame',
    variant: 'unpressed',
    core: [`${BTN}#styles.base`, `${BTN}#variants.ghost`],
    rn: [`${B}.root`, `${TB}.fill.unpressed`],
    only: [
      'backgroundColor',
      'borderWidth',
      'borderColor',
      'boxShadow',
      'opacity',
    ],
  },
  {
    component: 'ToggleButton',
    part: 'frame',
    variant: 'pressed',
    core: [
      `${BTN}#styles.base`,
      `${BTN}#variants.ghost`,
      'ToggleButton/ToggleButton.tsx#pressedStyles.background',
    ],
    rn: [`${B}.root`, `${TB}.fill.pressed`],
    only: [
      'backgroundColor',
      'borderWidth',
      'borderColor',
      'boxShadow',
      'opacity',
    ],
    fixed: {backgroundColor: '$color.neutral'},
  },
  {
    component: 'ToggleButton',
    part: 'frame',
    variant: 'unpressed, disabled',
    core: [
      `${BTN}#styles.base`,
      `${BTN}#variants.ghost`,
      `${BTN}#styles.disabled`,
    ],
    rn: [`${B}.root`, `${TB}.fill.disabledUnpressed`],
    only: ['backgroundColor', 'borderWidth', 'borderColor', 'opacity'],
    deliberate: {opacity: 'noOpacityDisabled'},
  },
  {
    component: 'ToggleButton',
    part: 'frame',
    variant: 'pressed, disabled',
    core: [
      `${BTN}#styles.base`,
      `${BTN}#variants.ghost`,
      'ToggleButton/ToggleButton.tsx#pressedStyles.background',
      `${BTN}#styles.disabled`,
    ],
    rn: [`${B}.root`, `${TB}.fill.disabledPressed`],
    only: ['backgroundColor', 'borderWidth', 'borderColor', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
  },
  {
    component: 'ToggleButton',
    part: 'label',
    variant: 'unpressed',
    core: [`${BTN}#styles.base`, `${BTN}#variants.ghost`],
    rn: [`${B}.label`, `${TB}.words.enabled`],
    only: ['font', 'color'],
    fixed: {fontWeight: '$font.label.weight'},
  },
  {
    component: 'ToggleButton',
    part: 'label',
    variant: 'pressed',
    core: [
      `${BTN}#styles.base`,
      `${BTN}#variants.ghost`,
      'ToggleButton/ToggleButton.tsx#labelStyles.pressed',
    ],
    rn: [`${B}.label`, `${TB}.words.enabled`, `${TB}.pressedWeight`],
    only: ['font', 'color'],
  },
  {
    component: 'ToggleButton',
    part: 'label',
    variant: 'disabled',
    core: [`${BTN}#styles.base`, `${BTN}#variants.ghost`],
    rn: [`${B}.label`, `${TB}.words.disabled`],
    only: ['color'],
    deliberate: {color: 'noOpacityDisabled'},
  },
  ...(['horizontal', 'vertical'] as const).map((orientation): ParityEntry => ({
    component: 'ToggleButtonGroup',
    part: 'group (separate toggles, no surface)',
    variant: `orientation=${orientation}`,
    core: [
      'ToggleButton/ToggleButtonGroup.tsx#styles.group',
      ...(orientation === 'vertical'
        ? ['ToggleButton/ToggleButtonGroup.tsx#styles.vertical']
        : []),
    ],
    rn: [`${TBG}.spacedRoot`, `${TBG}.spaced.${orientation}`],
    fixed: {
      gap: '— (connected ButtonGroup surface, no gap)',
      borderRadius: '$radius.element',
    },
  })),

  // ---- SegmentedControl ---------------------------------------------------------------------------------------------
  ...SIZES.map((size): ParityEntry => ({
    component: 'SegmentedControl',
    part: 'track',
    variant: `size=${size}`,
    core: [`${SC}#styles.container`, `${SC}#sizeStyles.${size}`],
    rn: [`${RSC}.track`, `${RSC}.size.${size}`],
    // Core sets the height on the segments (element height less the track padding); React Native on the track.
    deliberate: {height: 'structural'},
    fixed: {backgroundColor: '$color.backgroundMuted'},
  })),
  {
    component: 'SegmentedControl',
    part: 'track',
    variant: 'disabled',
    core: [`${SC}#styles.container`, `${SC}#styles.disabled`],
    rn: [`${RSC}.track`],
    only: ['backgroundColor', 'opacity'],
    deliberate: {opacity: 'noOpacityDisabled'},
  },
  // The segment and pill radius is core's `max(0px, calc(track radius - track padding))`; React Native computes the same
  // arithmetic on the same tokens.
  ...SIZES.map((size): ParityEntry => ({
    component: 'SegmentedControlItem',
    part: 'segment',
    variant: `size=${size}`,
    core: [`${SCI}#styles.base`, `${SCI}#sizeStyles.${size}`],
    rn: [`${RSCI}.segment`, `${RSCI}.padding.${size}`],
    skip: ['font', 'color'],
    deliberate: {height: 'structural'},
    equivalent: {borderRadius: CONCENTRIC},
    fixed:
      size === 'lg'
        ? {paddingInline: '$space.s4', borderRadius: '$radius.inner'}
        : {borderRadius: '$radius.inner'},
  })),
  ...SIZES.map((size): ParityEntry => ({
    component: 'SegmentedControlItem',
    part: 'label',
    variant: `size=${size}`,
    core: [`${SCI}#styles.base`, `${SCI}#sizeStyles.${size}`],
    rn: [`${RSCI}.label`, `${RSCI}.labelSize.${size}`],
    only: ['font', 'color'],
    deliberate: {color: 'textContrast' as const},
    fixed:
      size === 'sm'
        ? {fontSize: '$font.label.size', fontWeight: '$font.label.weight'}
        : {fontWeight: '$font.label.weight'},
  })),
  {
    component: 'SegmentedControlItem',
    part: 'label',
    variant: 'selected',
    core: [`${SCI}#styles.base`, `${SCI}#styles.selected`],
    rn: [`${RSCI}.label`, `${RSCI}.selectedLabel`],
    only: ['font', 'color'],
    fixed: {fontWeight: '$font.label.weight'},
  },
  {
    component: 'SegmentedControlItem',
    part: 'label',
    variant: 'disabled',
    core: [`${SCI}#styles.base`, `${SCI}#styles.disabled`],
    rn: [`${RSCI}.label`, `${RSCI}.disabledLabel`],
    only: ['color'],
  },
  {
    component: 'SegmentedControlItem',
    part: 'selected pill',
    variant: 'selected, size=md',
    core: [
      `${SCI}#styles.base`,
      `${SCI}#sizeStyles.md`,
      `${SCI}#styles.selected`,
    ],
    rn: [`${RSCI}.pill`],
    only: ['backgroundColor', 'boxShadow', 'borderRadius'],
    equivalent: {borderRadius: CONCENTRIC},
    fixed: {borderRadius: '$radius.inner'},
  },

  // ---- Link ---------------------------------------------------------------------------------------------------------
  {
    component: 'Link',
    part: 'link (words and trailing icon)',
    variant: 'rest',
    core: [`${LINK}#styles.base`],
    rn: [`${RL}.root`],
    // The React Native radius only shapes the press overlay and focus ring: no resting fill or border draws it.
    only: ['gap', 'backgroundColor', 'padding'],
  },
  {
    component: 'Link',
    part: 'words',
    variant: 'standalone, color=accent (default)',
    core: [
      `${LINK}#styles.base`,
      `${LINK}#styles.standalone`,
      `${LINK}#linkColorStyles.accent`,
    ],
    rn: [`${TEXT}.type.body`, `${TEXT}.color.accent`, `${RL}.words`],
    // Core's weight is `inherit` (the surrounding text's); React Native's standalone words take the body role's.
    only: ['fontSize', 'lineHeight', 'color'],
  },
  ...(['primary', 'secondary', 'placeholder'] as const).map(
    (color): ParityEntry => ({
      component: 'Link',
      part: 'words',
      variant: `color=${color}`,
      core: [`${LINK}#linkColorStyles.${color}`],
      rn: [`${TEXT}.color.${color}`],
      only: ['color'],
    }),
  ),
  {
    component: 'Link',
    part: 'words',
    variant: 'disabled',
    core: [`${LINK}#linkColorStyles.accent`, `${LINK}#styles.disabled`],
    rn: [`${RL}.disabled`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const BUTTONS_UNAUDITED: Readonly<Record<string, string>> = {};
