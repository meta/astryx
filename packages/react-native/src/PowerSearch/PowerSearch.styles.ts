// Copyright (c) Meta Platforms, Inc. and affiliates.

// PowerSearch styles (rn-library.md section 4; proposal B §2.2). The field column, label block and control box (border,
// fill, element height per size, focus ring, status, disabled fill) are B07's field family table; the panel is the
// selector family's; tokens are B08 Token. PowerSearch adds the token row inside the box: tokens and the query input
// wrap with `space.s1` between them (`space.s0_5` above and below so wrapped rows keep the box's rhythm), or stay on one
// line that scrolls sideways (`tokenOverflowBehavior`); the query keeps at least `space.s12` (scaled with text) to
// type in (library choice: core's CSS is not vendored); the result count is supporting text in `color.textSecondary`.
// The touch sheet's trigger (sheet presentation) is one press target in the same box: display-only tokens wrapping
// with the same gaps, or the placeholder in body text and `color.textSecondary` (`color.textDisabled` while disabled).
import {createStyles} from '../styles/createStyles';
import {singleLineInputText, textStyle} from '../theme/typography';

export const usePowerSearchStyles = createStyles(a => {
  const c = a.tokens.color;
  const sp = a.tokens.space;
  return {
    tokens: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
      minWidth: 0,
      alignSelf: 'stretch',
    },
    wrappedTokens: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: sp.s1,
      paddingVertical: sp.s0_5,
    },
    inlineTokens: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s1,
      paddingVertical: sp.s0_5,
    },
    // iOS: no line height on the one-line input (theme/typography singleLineInputText): it would set the typed line low.
    input: {
      ...singleLineInputText(textStyle(a, 'body')),
      color: c.textPrimary,
      flexGrow: 1,
      flexShrink: 1,
      minWidth: a.scaled(sp.s12),
      margin: 0,
      paddingVertical: 0,
      paddingHorizontal: 0,
    },
    inputDisabled: {color: c.textDisabled},
    placeholder: {color: c.textSecondary},
    count: {...textStyle(a, 'supporting'), color: c.textSecondary},
    /**
     * The trigger starts from its tokens' own width (flexBasis auto), then grows to fill the box and shrinks to wrap them:
     * a 0 basis gave it no width inside a box that sizes to its content, and the tokens (maxWidth 100%) collapsed.
     */
    trigger: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: sp.s1,
      paddingVertical: sp.s0_5,
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 'auto',
      minWidth: 0,
      alignSelf: 'stretch',
    },
    /** The trigger's display-only tokens wrap with the token row's gaps. */
    triggerTokens: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: sp.s1,
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
    },
    triggerPlaceholder: {
      ...textStyle(a, 'body'),
      color: c.textSecondary,
      flexShrink: 1,
    },
    triggerPlaceholderDisabled: {color: c.textDisabled},
  };
});
