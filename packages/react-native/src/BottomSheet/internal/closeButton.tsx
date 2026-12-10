// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/BottomSheet/internal/closeButton.tsx
 * @input onPress, the inset from the sheet's top and trailing edges, whether it is drawn (else the screen-reader clip)
 * @output The sheet's Close: a 44 pt glass circle with the close glyph, at the sheet's top trailing corner
 * @position Drawn by the drawn sheet (BottomSheet.shared.tsx) and the native sheet's content (internal/NativeSheet.tsx).
 *
 * Measured on iOS 27 (simulator, iPhone 17 Pro; captures and measurements.md kept outside the repository): a system
 * sheet's close button is a 44 pt glass circle with a ~16 pt xmark, its centre at (R, R) from the sheet's corner,
 * where R is the sheet's corner radius — concentric with the rounded corner: 38 pt at the large detent (inset 16), 36
 * at a floating partial detent (inset 14). The circle is the library's glass IconButton (`surface="glass"`, `lg`: a
 * 44 pt circle, the touch target, with the 32 dp glyph frame that draws the xmark about 17 pt against iOS's 16): the
 * engine's glass when there is one, `color.neutral` (a tint over the sheet: darker in light mode, lighter in dark) and
 * a hairline rim in every paint, so it never disappears into the sheet's own surface. Circle and glyph grow with the
 * text size together. The inset is the shared concentric formula (`concentricInset`, platform/floatingInsets.ts) with
 * the sheet's corner: `NATIVE_SHEET_CORNER` here, the theme's `radius.page` for the drawn sheet — a sheet's corner, not
 * the display's.
 * `end` mirrors under RTL. While it is not drawn (a `form` sheet without a screen reader, a header sheet) it is the 1 × 1
 * clipped element, in the tree for screen readers only.
 */
import React from 'react';
import {View} from 'react-native';
import {IconButton} from '../../IconButton/IconButton';
import {useStrings} from '../../i18n/strings';
import {AccessibilityFocusTargetContext} from '../../internal/a11y';
import {MIN_TOUCH_TARGET} from '../../platform/constants';
import {createStyles} from '../../styles/createStyles';
import {useAstryx} from '../../theme/useAstryx';
import {useVisuallyHiddenStyles} from '../../VisuallyHidden/VisuallyHidden.styles';
import type {HostInstance} from 'react-native';

/** The circle's diameter: iOS's close button (measured) and the minimum touch target. */
export const SHEET_CLOSE_SIZE = MIN_TOUCH_TARGET;

/**
 * The corner radius of UIKit's sheet (iOS 27, measured): large detent and floating partial detents. The native sheet's
 * Close sits concentric with it; the drawn sheet uses the theme's `radius.page`.
 */
export const NATIVE_SHEET_CORNER = {large: 38, floating: 36} as const;

/**
 * The circle's diameter at the current text size: 44 pt at the default size, grown with it as the library's controls
 * are (UIKit keeps its toolbar button at 44 and offers the large-content viewer instead).
 */
export function useSheetCloseSize(): number {
  // Never below the touch target, as the glass IconButton it places (smaller text sizes keep 44 pt).
  const a = useAstryx();
  return Math.max(SHEET_CLOSE_SIZE, a.scaled(SHEET_CLOSE_SIZE));
}

/**
 * The room the Close takes below the grabber strip in the content's flow: the circle's bottom edge less the strip and
 * the content's own top padding (0 when the circle ends above the content).
 */
export function closeClearance(
  inset: number,
  stripHeight: number,
  contentTop: number,
  size: number = SHEET_CLOSE_SIZE,
): number {
  return Math.max(0, inset + size - stripHeight - contentTop);
}

const useCloseStyles = createStyles(a => {
  const size = Math.max(SHEET_CLOSE_SIZE, a.scaled(SHEET_CLOSE_SIZE));
  const half = size / 2;
  return {
    /** Where the glass IconButton sits: the circle's box at the sheet's top trailing corner (it draws its own circle). */
    anchor: {
      position: 'absolute',
      width: size,
      height: size,
      borderRadius: half,
      alignItems: 'center',
      justifyContent: 'center',
    },
  };
});

export function SheetCloseButton({
  onPress,
  inset,
  isDrawn,
  testID,
  reportNode,
}: {
  onPress: () => void;
  inset: number;
  isDrawn: boolean;
  testID?: string;
  reportNode?: (node: HostInstance | null) => void;
}): React.JSX.Element {
  const strings = useStrings();
  const s = useCloseStyles();
  const hidden = useVisuallyHiddenStyles();
  const button = (
    <AccessibilityFocusTargetContext.Provider value={reportNode ?? null}>
      {isDrawn ? (
        <IconButton
          label={strings.close}
          icon="close"
          variant="ghost"
          surface="glass"
          size="lg"
          onClick={onPress}
          {...(testID !== undefined ? {id: testID} : null)}
        />
      ) : (
        <IconButton
          label={strings.close}
          icon="close"
          variant="ghost"
          size="sm"
          onClick={onPress}
          {...(testID !== undefined ? {id: testID} : null)}
        />
      )}
    </AccessibilityFocusTargetContext.Provider>
  );
  if (!isDrawn) {
    return (
      <View
        style={hidden.root.clip}
        {...(testID !== undefined ? {testID: `${testID}-row`} : null)}>
        {button}
      </View>
    );
  }
  return (
    <View
      style={[s.anchor, {top: inset, end: inset}]}
      {...(testID !== undefined ? {testID: `${testID}-row`} : null)}>
      {button}
    </View>
  );
}
