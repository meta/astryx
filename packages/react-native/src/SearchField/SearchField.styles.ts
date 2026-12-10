// Copyright (c) Meta Platforms, Inc. and affiliates.

// SearchField styles (gap wave 3, LIBRARY ADDITION). Both platforms draw a filled capsule in `backgroundMuted`, no border
// (UISearchTextField on iOS 26; Material 3's search bar on Android), at least the touch floor tall:
// - iOS: the field is `MIN_TOUCH_TARGET` tall with a `sm` magnifier in `iconSecondary` and the clear button inside; the
//   trailing slot (an Avatar) or Cancel (a ghost Button) sits beside it, `space.s2` apart.
// - Android: Material 3's search bar, 56 dp (`MIN_TOUCH_TARGET` + `space.s2`), the leading icon becoming Back while
//   editing and the trailing slot inside the bar.
// Placeholder `textSecondary`, query `body` type in `textPrimary`, disabled `textDisabled` (never opacity).
import {Platform} from 'react-native';
import type {TextStyle, ViewStyle} from 'react-native';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {singleLineInputText, textStyle} from '../theme/typography';

/** The box Cancel lays out in before it is measured (dp): wider than any locale's Cancel label at large text. */
export const CANCEL_MEASURE_WIDTH = 320;

export const useSearchFieldStyles = createStyles(a => {
  const t = a.tokens;
  const c = t.color;
  const sp = t.space;
  return {
    row: {flexDirection: 'row', alignItems: 'center'} satisfies ViewStyle,
    // iOS: the field's share of the row. It takes the room Cancel leaves but never less than half the row (Cancel lays out
    // in at most the other half, its label capped at large text sizes: SearchField.tsx CANCEL_LABEL), so the query stays
    // readable.
    fieldBox: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: '50%',
      flexDirection: 'row',
    } satisfies ViewStyle,
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      flexGrow: 1,
      flexShrink: 1,
      gap: sp.s1_5,
      minHeight: Platform.select({
        ios: MIN_TOUCH_TARGET,
        default: MIN_TOUCH_TARGET + sp.s2,
      }),
      paddingStart: Platform.select({ios: sp.s3, default: sp.s1}),
      paddingEnd: sp.s1,
      borderRadius: t.radius.full,
      backgroundColor: c.backgroundMuted,
    } satisfies ViewStyle,
    /** `fill="surface"`: the field (Android) and the capsule (iOS) in the surface colour, for a field on the page's background. */
    fieldSurface: {backgroundColor: c.backgroundSurface} satisfies ViewStyle,
    /**
     * `fill="auto"` when its fill is faint on the page (1 pt in the emphasized border colour: the default border, a
     * translucent white in dark themes, is about as faint as the fill; a hairline was one device pixel, which build 57's
     * dark Search tab showed as practically invisible), and every fill under Increase Contrast (1 pt in the contrast
     * border, which is the emphasized one unless the theme defines its own).
     */
    fieldEdge: {
      borderWidth: t.size.borderWidth,
      borderColor: a.isIncreaseContrast ? a.border() : c.borderEmphasized,
    } satisfies ViewStyle,
    /** iOS: the capsule is drawn behind the field (NativeCapsule: it narrows on the native driver as Cancel comes). */
    fieldDrawn: {backgroundColor: 'transparent'} satisfies ViewStyle,
    capsule: {top: 0} satisfies ViewStyle,
    magnifier: {
      width: MIN_TOUCH_TARGET,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    /** Android: the Back and trailing slots, centred on the field's line whatever the control's own alignment. */
    slot: {justifyContent: 'center'} satisfies ViewStyle,
    icon: {color: c.iconSecondary} satisfies TextStyle,
    // iOS: no line height on the one-line input (theme/typography singleLineInputText): it would set the typed line low.
    input: {
      ...singleLineInputText(textStyle(a, 'body')),
      color: c.textPrimary,
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      margin: 0,
      paddingVertical: 0,
      paddingHorizontal: 0,
    } satisfies TextStyle,
    inputDisabled: {color: c.textDisabled} satisfies TextStyle,
    placeholder: {color: c.textSecondary} satisfies TextStyle,
    side: {marginStart: sp.s2} satisfies ViewStyle,
    // Never squeezed by the field: Cancel is already bounded by half the row (SearchField.tsx), so the field shrinks.
    cancelClip: {
      overflow: 'hidden',
      alignSelf: 'stretch',
      justifyContent: 'center',
      flexShrink: 0,
    } satisfies ViewStyle,
    cancelClosed: {width: 0} satisfies ViewStyle,
    /** iOS 26+: the glass circle's slot is not clipped (its halo reaches past the circle; a clip squared it off). */
    cancelGlass: {overflow: 'visible'} satisfies ViewStyle,
    // M4: the absolute Cancel was measured inside the clip while the clip was 0 wide, so Yoga shrank it to fit and the
    // label truncated ("C…") — then the clip only ever opened to that truncated width. It now lays out in a fixed-width
    // measuring box (wider than any Cancel label; the clip hides the rest) and the button keeps its natural width.
    cancel: {
      position: 'absolute',
      start: sp.s2,
      top: 0,
      bottom: 0,
      width: CANCEL_MEASURE_WIDTH,
      justifyContent: 'center',
      alignItems: 'flex-start',
    } satisfies ViewStyle,
    // Once the row is measured the box is at most half the row (SearchField.tsx), and the button may shrink to it: its
    // one-line label truncates rather than being cut by the clip.
    cancelButton: {maxWidth: '100%'} satisfies ViewStyle,
  };
});
