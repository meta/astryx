// Copyright (c) Meta Platforms, Inc. and affiliates.

// InputGroup styles (rn-library.md section 4; proposal B §2.2). The group draws the one border, fill and radius its
// addons and input share (the grouped input drops its own), sized to core's element height per `size` and grown with
// the text size; fill, border, focus treatment and status border are the field box's (Field/Field.styles.ts) values, as
// core draws each member with the shared input wrapper style.
import {FIELD_FOCUS_RING_WIDTH} from '../Field/Field.styles';
import {createStyles} from '../styles/createStyles';

export const useInputGroupStyles = createStyles(a => {
  const c = a.tokens.color;
  return {
    row: {
      flexDirection: 'row',
      alignItems: 'stretch',
      borderWidth: a.tokens.size.borderWidth,
      borderColor: c.borderEmphasized,
      borderRadius: a.tokens.radius.element,
      backgroundColor: c.backgroundSurface,
      overflow: 'hidden',
      zIndex: 1,
    },
    size: {
      sm: {minHeight: a.scaled(a.tokens.size.elementSm)},
      md: {minHeight: a.scaled(a.tokens.size.elementMd)},
      lg: {minHeight: a.scaled(a.tokens.size.elementLg)},
    },
    /** A member's focus with no status: the accent border; any focus: the inset `accent-muted` ring (core inputStyles). */
    focused: {borderColor: c.accent},
    focusInset: {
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
    /** The ring only when the member's focus did not arrive from a touch (Field/internal/focusVisible.ts). */
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
    status: {
      error: {borderColor: c.borderError},
      warning: {borderColor: c.borderWarning},
      success: {borderColor: c.borderSuccess},
    },
    disabled: {
      backgroundColor: c.backgroundMuted,
      borderColor: c.borderEmphasized,
    },
  };
});
