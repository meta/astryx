// Copyright (c) Meta Platforms, Inc. and affiliates.

// Field family styles (rn-library.md section 4; proposal B §2.2). The label block, description, optional/required
// words and the label tooltip target are shared by every field in the batch (Field, FieldLabel, TextInput, TextArea,
// NumberInput, Switch, Slider, InputGroup), and so is the control box the text-entry fields draw (border, fill, size,
// focus, status, disabled). Heights are core's element sizes (size.elementSm/Md/Lg) grown with the text size.
import type {TextStyle, ViewStyle} from 'react-native';
import {isIOS, MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import type {ColorValue} from '../theme/generated/Tokens';
import {textStyle} from '../theme/typography';

export type FieldSize = 'sm' | 'md' | 'lg';
export type FieldStatusType = 'error' | 'warning' | 'success';

/** Core: the label icon, start icon and status icon draw at icon size `sm`. */
export const FIELD_ICON_SLOT = 'sm' as const;
export const FIELD_STATUS_ICONS = {
  error: 'error',
  warning: 'warning',
  success: 'success',
} as const;
/** Core InputClearButton: the clear (×) glyph. */
export const FIELD_CLEAR_ICON = 'close' as const;
/** The label tooltip trigger glyph. */
export const FIELD_INFO_ICON = 'info' as const;
/**
 * Core inputStyles: a focused field draws `inset 0 0 0 2px var(--color-accent-muted)` inside its border. The 2 px is a
 * literal in core (not a token), so it is a named constant here.
 */
export const FIELD_FOCUS_RING_WIDTH = 2;

export const useFieldStyles = createStyles(a => {
  const c = a.tokens.color;
  const sp = a.tokens.space;
  // Core FieldLabel: the label is the `label` size in the medium weight and secondary ink; the optional/required words and
  // the description are `supporting` in the normal weight.
  const face = (weight: 'normal' | 'medium') =>
    a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight[weight]);
  const label = {
    ...textStyle(a, 'label'),
    ...face('medium'),
    color: c.textSecondary,
  };
  const labelLine = label.lineHeight ?? label.fontSize ?? 0;
  const heights: Record<FieldSize, number> = {
    sm: a.scaled(a.tokens.size.elementSm),
    md: a.scaled(a.tokens.size.elementMd),
    lg: a.scaled(a.tokens.size.elementLg),
  };
  const statusIcon: Record<FieldStatusType, TextStyle & {color: ColorValue}> = {
    error: {color: c.iconError},
    warning: {color: c.iconWarning},
    success: {color: c.iconSuccess},
  };
  const statusBorder: Record<FieldStatusType, ViewStyle> = {
    error: {borderColor: c.borderError},
    warning: {borderColor: c.borderWarning},
    success: {borderColor: c.borderSuccess},
  };
  // iOS: a single-line UITextField puts all of a paragraph lineHeight's extra leading above the glyphs (React Native
  // applies no baseline offset on the input path), so the value sits low and the placeholder half as low. Single-line
  // inputs take the face and size only there; multiline inputs (UITextView) keep the body leading.
  const {lineHeight: bodyLeading, ...bodyFace} = textStyle(a, 'body');
  const singleLineLeading = isIOS() ? null : {lineHeight: bodyLeading};
  return {
    /** The field column: label block, control, status. Shrinks with its row (core: a row can shrink a field). */
    root: {alignSelf: 'stretch', flexShrink: 1, minWidth: 0},
    labelBlock: {gap: sp.s0_5, marginBottom: sp.s1},
    // FormLayout `horizontal-labels` with room: the label takes a third of the row at the control's inline start.
    besideRow: {flexDirection: 'row', alignItems: 'flex-start', gap: sp.s3},
    besideLabel: {flexBasis: '33%', flexShrink: 0, paddingTop: sp.s1},
    besideControl: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0},
    labelBlockAlone: {gap: sp.s0_5},
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: sp.s1,
    },
    label: {...label, flexShrink: 1},
    labelDisabled: {color: c.textDisabled},
    indicator: {
      ...textStyle(a, 'supporting'),
      ...face('normal'),
      color: c.textSecondary,
    },
    description: {
      ...textStyle(a, 'supporting'),
      ...face('normal'),
      color: c.textSecondary,
    },
    descriptionDisabled: {color: c.textDisabled},
    labelIcon: {color: c.iconSecondary},
    infoIcon: {color: c.iconSecondary},
    /** The label tooltip's touch area: the platform floor, pulled back to the label's line so the row keeps its height. */
    infoTarget: {
      minWidth: MIN_TOUCH_TARGET,
      minHeight: MIN_TOUCH_TARGET,
      marginVertical: -Math.max(0, (MIN_TOUCH_TARGET - labelLine) / 2),
      marginHorizontal: -Math.max(0, (MIN_TOUCH_TARGET - labelLine) / 2),
      alignItems: 'center',
      justifyContent: 'center',
    },

    /**
     * The control box of the text-entry fields (core `inputWrapperStyles.base`): `backgroundSurface` fill, the
     * `borderEmphasized` border at every contrast setting, `radius.element`, `spacing-2` inline padding and gap. Opaque
     * so an attached status can slide under its lower half. Block padding is replaced by centring in the element height.
     */
    box: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: c.borderEmphasized,
      borderRadius: a.tokens.radius.element,
      backgroundColor: c.backgroundSurface,
      paddingHorizontal: sp.s2,
      zIndex: 1,
    },
    boxSize: {
      sm: {minHeight: heights.sm},
      md: {minHeight: heights.md},
      lg: {minHeight: heights.lg},
    },
    /** Core Typeahead's wrapper spaces its lanes `spacing-1` instead of the shared `spacing-2`. */
    boxCompactGap: {gap: sp.s1},
    /** Core TextArea: the text area's own block padding, `spacing-1` (`spacing-2` at `lg`). */
    boxMultiline: {alignItems: 'flex-start', paddingVertical: sp.s1},
    boxMultilineLg: {paddingVertical: sp.s2},
    boxGrouped: {
      borderWidth: 0,
      borderRadius: 0,
      backgroundColor: 'transparent',
      boxShadow: [],
      flexGrow: 1,
      flexShrink: 1,
      alignSelf: 'stretch',
    },
    /** Focus with no status: the accent border (core `:focus-within`; a status keeps its own border colour on focus). */
    boxFocused: {borderColor: c.accent},
    /** Any focus, with or without a status: core's inset `accent-muted` ring inside the border. */
    boxFocusInset: {
      boxShadow: [
        {
          offsetX: 0,
          offsetY: 0,
          blurRadius: 0,
          spreadDistance: FIELD_FOCUS_RING_WIDTH,
          color: c.accentMuted,
          inset: true,
        },
      ],
    },
    /** Focus that did not arrive from a touch (Field/internal/focusVisible.ts): the theme's focus ring as well. */
    boxFocusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
    boxStatus: statusBorder,
    /** Core keeps the resting border on a disabled field and dims it; here the fill is `backgroundMuted` (never opacity). */
    boxDisabled: {
      backgroundColor: c.backgroundMuted,
      borderColor: c.borderEmphasized,
    },
    input: {
      ...bodyFace,
      ...singleLineLeading,
      flexGrow: 1,
      flexShrink: 1,
      alignSelf: 'stretch',
      minWidth: 0,
      margin: 0,
      paddingVertical: 0,
      paddingHorizontal: 0,
    },
    inputMultiline: {textAlignVertical: 'top', lineHeight: bodyLeading},
    inputDisabled: {color: c.textDisabled},
    /** Core inputs' `::placeholder` colour, `--color-text-secondary` (legible on a filled box in every theme). */
    placeholder: {color: c.textSecondary},
    adornment: {...textStyle(a, 'body'), color: c.textSecondary},
    statusIcon,
    /** The status icon with a tooltip (`statusVariant="tooltip"`): floor-tall, pulled back so the box keeps its height. */
    statusTarget: {
      minHeight: MIN_TOUCH_TARGET,
      marginVertical: -Math.max(0, (MIN_TOUCH_TARGET - heights.sm) / 2),
      alignItems: 'center',
      justifyContent: 'center',
    },
    /** Half the control's height: how far an attached status reaches under it (core `--_field-status-overlap`). */
    overlap: {
      sm: {height: heights.sm / 2, marginTop: -heights.sm / 2},
      md: {height: heights.md / 2, marginTop: -heights.md / 2},
      lg: {height: heights.lg / 2, marginTop: -heights.lg / 2},
    },
    overlapFill: {
      borderTopStartRadius: a.tokens.radius.element,
      borderTopEndRadius: a.tokens.radius.element,
    },
  };
});
