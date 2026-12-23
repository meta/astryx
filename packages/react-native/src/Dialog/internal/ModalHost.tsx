// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The modal host shared by Dialog, AlertDialog and CommandPalette. Not exported from the package.
 * - The window is internal/modalWindow: on iOS the platform presentation host's over-full-screen presentation where a
 *   host builds it (stacked with native sheets through its one queue; it carries its own layer host), else an RN
 *   `Modal`, `transparent`, drawn under the status and navigation bars so the scrim covers the screen; the content keeps
 *   clear of them with the app-fed insets (DECISIONS B3).
 * - Dismissal paths, each `undefined` when the caller's purpose blocks it:
 *   `onEscape` — Android back (Modal `onRequestClose`) and the VoiceOver escape gesture (`onAccessibilityEscape`
 *   on the root, an ancestor of everything in the Modal); `onBackdrop` — a tap on the scrim.
 * - The scrim is a touch responder, not a Pressable: it is not an accessibility element (core's backdrop is not a
 *   button either); screen-reader users dismiss through the escape paths or the content's own controls.
 * - Insets and the caller's gutter add up (visual audit G2): a layout's own inline padding (Dialog's and AlertDialog's
 *   `space.s4`) is a gutter inside the safe area, so the left and right padding is `inset + gutter`. A specific
 *   `paddingLeft`/`paddingRight` beside the layout's `paddingHorizontal` wins in Yoga and would drop the gutter,
 *   running every modal surface edge to edge on a phone.
 * - `isHidden`: the caller's surface carries display: none; it is rendered in place with no window, because a
 *   visible but empty window would still take every touch from the app.
 * - Focus: the window (the host's container or the system Modal) moves screen-reader focus into it and back when it
 *   closes (not measured here); the library has no API to move accessibility focus itself (src/internal has none,
 *   AccessibilityInfo is barred from component files).
 */
import React from 'react';
import {Animated, StyleSheet, View} from 'react-native';
import type {ViewStyle} from 'react-native';
import type {MotionBoundStyle} from '../../internal/motion/motion';
import {
  useWindowInsetsSnapshot,
  WindowInsetsRestore,
} from '../../platform/insets';
import {useDialogStyles} from '../Dialog.styles';
import {OverMaterialContext} from '../../internal/overMaterial';
import {ModalWindow} from '../../internal/modalWindow';

export interface ModalHostProps {
  isOpen: boolean;
  animation: 'fade' | 'slide' | 'none';
  onEscape: (() => void) | undefined;
  onBackdrop: (() => void) | undefined;
  /** Paint the scrim (false: the scrim area is transparent but still takes the backdrop tap). */
  hasScrim?: boolean;
  /** A natively animated style for the scrim (one stable object, e.g. an exit's fade): the scrim is then an Animated.View. */
  scrimStyle?: MotionBoundStyle;
  /** Layout of the area above the scrim: centred (Dialog) or caller-defined. */
  contentStyle: ViewStyle | readonly ViewStyle[];
  /** Apply the insets as padding to the content area. */
  padInsets?: boolean;
  testID?: string;
  /** `isHidden` on the surface: no window (an invisible Modal would still block the app); the surface stays mounted, hidden, in place. */
  isHidden?: boolean;
  /** The surface's window is gone after it closed (internal/modalWindow). */
  onDismissed?: () => void;
  children: React.ReactNode;
}

const NOTHING = () => undefined;

export function ModalHost({
  isOpen,
  animation,
  onEscape,
  onBackdrop,
  hasScrim = true,
  scrimStyle,
  contentStyle,
  padInsets = true,
  testID,
  isHidden = false,
  onDismissed,
  children,
}: ModalHostProps): React.JSX.Element | null {
  const styles = useDialogStyles();
  // The window's insets: the Modal spans the window even inside a screen that pads its sides natively (restored below).
  const windowInsets = useWindowInsetsSnapshot();
  const insets = windowInsets.insets;
  if (isHidden) {
    return isOpen ? <>{children}</> : null;
  }
  // Physical on purpose: the insets are the screen's physical edges (the app's adapter), not text direction. Top and
  // bottom: the inset, which a caller's own vertical padding replaces (CommandPalette adds the keyboard to it). Left and
  // right: the inset plus the caller's inline gutter, laid after the caller's style so neither one drops the other.
  const inset = padInsets
    ? {paddingTop: insets.top, paddingBottom: insets.bottom}
    : null;
  const inline = padInsets
    ? inlinePadding(contentStyle, insets.left, insets.right)
    : null;
  return (
    <ModalWindow
      isPresented={isOpen}
      animation={animation}
      onRequestClose={onEscape}
      {...(testID !== undefined ? {testID} : null)}
      {...(onDismissed ? {onDismissed} : null)}>
      {/* A full-screen surface of its own: what it holds is not over a sheet's material (the context crosses portals). */}
      <OverMaterialContext.Provider value={false}>
        <View
          style={styles.modal.root}
          {...(onEscape ? {onAccessibilityEscape: onEscape} : null)}
          {...(testID !== undefined ? {testID} : null)}>
          {scrimStyle !== undefined ? (
            <Animated.View
              testID={testID !== undefined ? `${testID}-scrim` : undefined}
              style={[
                styles.modal.scrim,
                hasScrim ? styles.modal.scrimPaint : null,
                scrimStyle,
              ]}
              accessible={false}
              importantForAccessibility="no"
              onStartShouldSetResponder={() => true}
              onResponderRelease={onBackdrop ?? NOTHING}
            />
          ) : (
            <View
              testID={testID !== undefined ? `${testID}-scrim` : undefined}
              style={[
                styles.modal.scrim,
                hasScrim ? styles.modal.scrimPaint : null,
              ]}
              accessible={false}
              importantForAccessibility="no"
              onStartShouldSetResponder={() => true}
              onResponderRelease={onBackdrop ?? NOTHING}
            />
          )}
          <View
            style={[styles.modal.content, inset, contentStyle, inline]}
            pointerEvents="box-none">
            <WindowInsetsRestore value={windowInsets}>
              {children}
            </WindowInsetsRestore>
          </View>
        </View>
      </OverMaterialContext.Provider>
    </ModalWindow>
  );
}

/** The left and right padding of the content area: each screen inset plus the caller's own inline padding on that side. */
export function inlinePadding(
  contentStyle: ViewStyle | readonly ViewStyle[],
  left: number,
  right: number,
): {paddingLeft: number; paddingRight: number} {
  const flat: ViewStyle = StyleSheet.flatten(contentStyle as ViewStyle) ?? {};
  const side = (specific: ViewStyle['paddingLeft']) => {
    const value = specific ?? flat.paddingHorizontal ?? flat.padding ?? 0;
    return typeof value === 'number' ? value : 0;
  };
  return {
    paddingLeft: left + side(flat.paddingLeft),
    paddingRight: right + side(flat.paddingRight),
  };
}
