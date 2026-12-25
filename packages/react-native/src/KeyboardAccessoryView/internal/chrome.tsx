// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/KeyboardAccessoryView/internal/chrome.tsx
 * @input The accessory's `chrome` ('glass' | 'solid' | 'none'), whether it sits over another material (a sheet), whether
 *   the keyboard covers the frame's bottom
 * @output `DockChrome`: the dock's bar behind the composer, filling the whole frame (the keyboard or home-indicator
 *   padding included, so the bar reaches the keyboard's top or the screen's bottom edge), with a top edge
 *   - glass: the library's chrome glass through the glassEngine seam (GlassSurface: the platform's glass view, its
 *     material view, or the translucent fill), the chrome tint
 *   - solid: the solid surface (`material="opaque"`)
 *   - Reduce Transparency / Increase Contrast: solid with the reference app's edge (GlassSurface's opaque paints)
 *   - never glass edge-to-edge with another material: solid inside a sheet (OverMaterialContext), and solid while the
 *     keyboard covers the frame's bottom (the bar would sit flush on the system keyboard, its own material, and draw a
 *     rim on the seam); glass only at rest, over the home indicator
 *   The top edge (a separator) is drawn only on the drawn paints (opaque, translucent): the platform's glass and material
 *   views carry their own rim, as GlassSurface draws none on them. It is a bar separator, so `StyleSheet.hairlineWidth`
 *   (UIToolbar's top line) rather than GlassSurface's `size.borderWidth` frame, except under Reduce Transparency and
 *   Increase Contrast, where it is the reference app's 1 pt edge. Decorative: hidden from both screen readers, so the
 *   composer's controls are the dock's only elements.
 * @position Behind the children in KeyboardAccessoryView's frame (both paths: the native dock and the plain View).
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {
  GlassSurface,
  useGlassPaint,
} from '../../platform/capabilities/GlassSurface';
import {OverMaterialContext} from '../../internal/overMaterial';
import {useAstryx} from '../../theme/useAstryx';
import {useKeyboardFrame} from '../../platform/keyboard';

export type DockChromeKind = 'glass' | 'solid' | 'none';

/** After a hide's own duration, how much longer the bar stays solid before it turns back to glass (ms). */
export const HIDE_SETTLE_MS = 50;

/**
 * Whether the bar still sits on the keyboard. It turns on when the keyboard covers the frame. On a hide it stays on for
 * the hide's own animation, as React Native publishes the hidden frame at the hide's START (keyboardWillHide) while the
 * keyboard is still sliding down under the bar: the bar would otherwise turn back to glass and ride the sliding keyboard
 * flush for the whole dismissal. The latch is cleared after the hide event's duration (+ HIDE_SETTLE_MS), or at once
 * when the screen is covered.
 */
export function useKeyboardCoverLatch(
  isCovering: boolean,
  isFocused: boolean,
): boolean {
  const {duration} = useKeyboardFrame();
  const [isLatched, setLatched] = React.useState(isCovering);
  React.useEffect(() => {
    if (isCovering) {
      setLatched(true);
      return undefined;
    }
    if (!isFocused || duration <= 0) {
      setLatched(false);
      return undefined;
    }
    const timer = setTimeout(
      () => setLatched(false),
      duration + HIDE_SETTLE_MS,
    );
    return () => clearTimeout(timer);
  }, [isCovering, isFocused, duration]);
  return isCovering || (isLatched && isFocused);
}

const HIDDEN = {
  'aria-hidden': true,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function DockChrome({
  chrome,
  isOverKeyboard = false,
  clearBottom = 0,
  testID,
}: {
  chrome: DockChromeKind;
  isOverKeyboard?: boolean;
  clearBottom?: number;
  testID?: string | undefined;
}): React.JSX.Element | null {
  const a = useAstryx();
  const isOverMaterial = React.useContext(OverMaterialContext);
  const paintState = useGlassPaint({
    material:
      chrome === 'solid' || isOverMaterial || isOverKeyboard
        ? 'opaque'
        : 'material',
  });
  if (chrome === 'none') {
    return null;
  }
  const drawsEdge =
    paintState.paint === 'opaque' || paintState.paint === 'translucent';
  const c = a.tokens.color;
  // The bar's top edge: the reference edge under the system settings, else GlassSurface's own hairline edge colour.
  const edgeColor =
    paintState.opaqueReason === 'increaseContrast'
      ? c.textSecondary
      : paintState.opaqueReason === 'reduceTransparency'
        ? c.borderEmphasized
        : a.border();
  const edgeWidth =
    paintState.opaqueReason === 'increaseContrast' ||
    paintState.opaqueReason === 'reduceTransparency'
      ? a.tokens.size.borderWidth
      : StyleSheet.hairlineWidth;
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        clearBottom > 0 && {bottom: clearBottom},
      ]}
      {...HIDDEN}
      {...(testID !== undefined ? {testID} : null)}>
      <GlassSurface
        paintState={paintState}
        cornerRadius={0}
        // A bar, not a floating shape: no edge all round (opaque and translucent paints draw one); the top edge
        // is drawn below.
        opaqueStyle={styles.noFrame}
        style={[StyleSheet.absoluteFill, styles.noFrame]}
        {...HIDDEN}
        {...(testID !== undefined ? {testID: `${testID}-surface`} : null)}
      />
      {drawsEdge ? (
        <View
          style={[styles.edge, {height: edgeWidth, backgroundColor: edgeColor}]}
          {...(testID !== undefined ? {testID: `${testID}-edge`} : null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  noFrame: {borderWidth: 0},
  edge: {position: 'absolute', top: 0, start: 0, end: 0},
});
