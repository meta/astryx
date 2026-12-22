// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback, useMemo, useSyncExternalStore} from 'react';
import {Platform, StyleSheet, useWindowDimensions} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';
import {useAstryx, useBottomAccessoryTop} from '@astryxdesign/react-native';
import {useScreenInsets} from '@astryxdesign/react-native/navigation';

export interface HostControlFrame {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface HostControl {
  /** The control's resting frame (window coordinates) with a bottom accessory resting at `accessoryTop` (null: none). */
  frameAbove(accessoryTop: number | null): HostControlFrame | null;
  /** Calls `listener` when the control comes to rest somewhere new (the person dragged it); returns the unsubscribe. */
  subscribe?(listener: () => void): () => void;
}

export const HostControlContext = React.createContext<HostControl | null>(null);

/** The host's floating control, or null when the app runs without one. */
export function useHostControl(): HostControl | null {
  return React.useContext(HostControlContext);
}

/**
 * How far a screen scroll view's content must reach past its last control so that control can scroll clear of the
 * host's floating control: the bottom padding of the content (from the scroll view's bottom edge), in points.
 *
 * - `frame`: the control's resting frame (`HostControl.frameAbove`), window coordinates.
 * - `edge`: the window y where the scroll view's visible content ends: the window's bottom, or the top of a docked
 *   bottom accessory (a composer, an InlineSheet) the scroll view sits above.
 * - `platformInset`: what the platform already adds below the content beside its padding (iOS: UIKit's automatic
 *   adjustment, the screen's bottom inset; Android: none, the library pads drawn bars as padding).
 * - `margin`: the gap kept between the last control and the control's top.
 * - `windowHeight`: a control resting in the window's upper half gets none: bottom room cannot move content out from
 *   under it (content scrolls under it either way), it would only add a near-empty screen at the end.
 * - `endBand`: a control resting at least this far (plus the margin) above the visible end gets none either: the
 *   content's end, scrolled all the way, lands in the band below it, clear of it. The nub's default spot (one third up
 *   the screen) is there, so the room appears only where the nub rests low (dragged there, or stepped down on a screen).
 *
 * Over-reaching is harmless (a little more room at the end); falling short is the bug (Delete Event under the nub).
 */
export function hostControlBottomClearance(input: {
  frame: HostControlFrame | null;
  edge: number;
  platformInset: number;
  margin: number;
  windowHeight: number;
  endBand?: number;
}): number {
  const {
    frame,
    edge,
    platformInset,
    margin,
    windowHeight,
    endBand = HOST_CONTROL_END_BAND,
  } = input;
  if (frame === null) {
    return 0;
  }
  if (frame.y + frame.height / 2 < windowHeight / 2) {
    return 0;
  }
  if (frame.y + frame.height + margin <= edge - platformInset - endBand) {
    return 0;
  }
  return Math.max(0, Math.ceil(edge - frame.y + margin - platformInset));
}

/**
 * The band above a scroll view's visible end that its content's end lands in when scrolled all the way: a bottom bar
 * (a drawn tab bar or toolbar the content ends above: up to ~96 pt with its strip) and a large last row (64 pt). A
 * floating control resting above it needs no room at the content's end.
 */
export const HOST_CONTROL_END_BAND = 160;

const NO_SUBSCRIPTION = () => () => undefined;

/**
 * The room a screen scroll view keeps at its content's end for the host's floating control (`padding`, points). With a
 * docked bottom accessory (a composer, a tab bar's mini player, an InlineSheet) the nub rests a gap above it and the room
 * is measured from the accessory's top: it is `additive`, on top of whatever padding already clears the accessory (the
 * library's padding for a bar the content runs under, or nothing for a scroll view that ends at a composer). Without one it
 * is the whole room from the scroll view's bottom edge, and a padding already that deep stands.
 */
export interface HostClearance {
  readonly padding: number;
  readonly additive: boolean;
}

/**
 * The room a screen scroll view's content needs at its end so its last control can scroll clear of the host's floating
 * control (`{padding: 0}` outside a host). Without a docked accessory it is measured from the window's bottom (the scroll
 * view's bottom edge); on iOS UIKit's automatic adjustment already insets the content by the screen's bottom inset (the
 * home indicator, a native tab bar, a drawn band's content inset), so that part is not padded again; a plain scroll view
 * of a showcase app that sets no automatic adjustment (React Native's iOS default, `never`) passes
 * `{insetAdjusted: false}` and gets the whole distance. With a docked accessory it is the room above the accessory's top,
 * `additive` (`HostClearance`). Follows the nub when the person drags it.
 */
export function useHostControlBottomClearance(options?: {
  insetAdjusted?: boolean;
}): HostClearance {
  const control = useHostControl();
  const accessoryTop = useBottomAccessoryTop();
  const {height} = useWindowDimensions();
  const screenBottom = useScreenInsets().bottom;
  const margin = useAstryx().tokens.space.s2;
  const adjusted = Platform.OS === 'ios' && options?.insetAdjusted !== false;
  const read = useCallback(
    () =>
      control === null
        ? 0
        : hostControlBottomClearance({
            frame: control.frameAbove(accessoryTop),
            edge: accessoryTop ?? height,
            platformInset: adjusted && accessoryTop === null ? screenBottom : 0,
            margin,
            windowHeight: height,
          }),
    [control, accessoryTop, height, adjusted, screenBottom, margin],
  );
  const padding = useSyncExternalStore(
    control?.subscribe ?? NO_SUBSCRIPTION,
    read,
    read,
  );
  const additive = accessoryTop !== null;
  return useMemo(() => ({padding, additive}), [padding, additive]);
}

/**
 * The content style of a showcase app's own plain scroll view: a SectionList, FlatList or ScrollView that runs to the
 * window's bottom under the app's own content above it (the Calendar's search field and view switch), so it takes none
 * of the screen scroll helpers in `src/nav`, whose top padding would land under that content. Yours, with its end clear
 * of the system navigation area and of the host's floating control:
 *
 * - Android draws edge to edge and adjusts no scroll view, so the content's end pads the screen's bottom inset (the
 *   navigation bar) on top of yours, as the library's screen scroll helpers do for theirs; iOS keeps React Native's
 *   layout (`contentInsetAdjustmentBehavior` `never`), and yours comes back as is.
 * - The host control's room (`useHostControlBottomClearance` with `{insetAdjusted: false}`: measured from the window's
 *   bottom, the navigation bar included) then stands only where it reaches further than that padding, so the two never
 *   add up.
 */
export function usePlainScrollContentStyle<S extends StyleProp<ViewStyle>>(
  yours?: S,
): S | ViewStyle | undefined {
  const clearance = useHostControlBottomClearance({insetAdjusted: false});
  const screenBottom = useScreenInsets().bottom;
  const inset = Platform.OS === 'android' ? Math.max(0, screenBottom) : 0;
  return useMemo(
    () => withHostClearance(withBottomInset(yours, inset), clearance),
    [yours, inset, clearance],
  );
}

/** A content style with `inset` added to its bottom padding (numbers only); no inset returns the style as is. */
export function withBottomInset<S extends StyleProp<ViewStyle>>(
  style: S,
  inset: number,
): S | ViewStyle {
  if (inset <= 0) {
    return style;
  }
  const flat = (StyleSheet.flatten(style) ?? {}) as ViewStyle;
  return {...flat, paddingBottom: bottomPadding(flat) + inset};
}

/**
 * A content style with the host control's room at its end: its bottom padding plus the room when `additive`, else at
 * least the room (numbers only). A style already reaching that far, or no room, returns the style as is.
 */
export function withHostClearance<S extends StyleProp<ViewStyle>>(
  style: S,
  clearance: HostClearance,
): S | ViewStyle {
  if (clearance.padding <= 0) {
    return style;
  }
  const flat = (StyleSheet.flatten(style) ?? {}) as ViewStyle;
  const bottom = bottomPadding(flat);
  const target = clearance.additive
    ? bottom + clearance.padding
    : clearance.padding;
  return bottom >= target ? style : {...flat, paddingBottom: target};
}

/** The bottom padding a flattened style resolves to (paddingBottom, else paddingVertical, else padding; numbers only). */
export function bottomPadding(flat: ViewStyle): number {
  const value = flat.paddingBottom ?? flat.paddingVertical ?? flat.padding;
  return typeof value === 'number' ? value : 0;
}
