// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/largeContent.tsx
 * @input A fixed-size control's words, and its glyph
 * @output `largeContentProps(title)`: the iOS Large Content Viewer props (or nothing on Android); `LargeContentGlyph`:
 *   marks the library Icon it wraps as the viewer's image; `LargeContentIcon`: an undrawn glyph that is the viewer's
 *   image of a press laid over a glyph drawn elsewhere
 * @position Shared runtime for the drawn nav chrome. As UIKit's bar items do, the control does not
 *   grow with the text size; at an accessibility text size a long press shows the viewer (the system shows it only at
 *   those sizes) in the middle of the screen: the control's title, and its glyph enlarged when the control gives one.
 *   A control whose words grow with the text size does not need it.
 *
 * The image (iOS): React Native core has no image prop (only accessibilityShowsLargeContentViewer and
 * accessibilityLargeContentTitle), so the glyph's own native view supplies it. A library Icon under `LargeContentGlyph`
 * sends its vector view `isLargeContentImage` (AstryxVectorView revision 2): the view draws its scene again as a template
 * image (the system HUD tints it) at a size larger than any bar glyph, and sets it as `largeContentImage` with
 * `scalesLargeContentImage` on the nearest React Native ancestor showing the viewer — the press that carries
 * `largeContentProps`. The glyph is already a native drawing of the shared path table, so no second host, no image data
 * through JavaScript, and a state change that swaps the glyph (play to pause) swaps the image with it.
 *
 * Why not `largeContentProps(title, {icon, image})`: props spread on a press reach only React Native core's view, which
 * has no image; carrying an icon name there would need a second native host drawing the same glyph the Icon already
 * draws, and could disagree with it. An artwork image (an arbitrary image source) is not offered: a fixed-size bar
 * control shows a glyph, and a source prop would bring fetching and file reads (and the project boundary) into a
 * view that today only draws path data.
 *
 * Cost: one more vector view per press that uses `LargeContentIcon` (iOS only; drawn once, no per-frame work).
 *
 * Not covered: an icon drawn as a platform symbol (the opt-in `iconSource: 'platform'`) or an app-registered image
 * icon (no vector view); the viewer then shows the title alone. Android has no Large Content Viewer: nothing is set.
 * A binary before vector view revision 2 ignores the prop (title only).
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Icon} from '../Icon/Icon';
import type {IconName} from '../icons/registry';
import {isIOS} from '../platform/constants';
import {InspectSuppress} from '../platform/inspect/InspectProvider';
import {LargeContentImageContext} from './largeContentImage';

export interface LargeContentProps {
  readonly accessibilityShowsLargeContentViewer?: boolean;
  readonly accessibilityLargeContentTitle?: string;
}

/** The Large Content Viewer props for a fixed-size control named `title` (iOS), else none. */
export function largeContentProps(title: string): LargeContentProps {
  return isIOS()
    ? {
        accessibilityShowsLargeContentViewer: true,
        accessibilityLargeContentTitle: title,
      }
    : {};
}

/**
 * Marks the library Icon inside (a control's drawn glyph) as the Large Content Viewer image of the nearest ancestor
 * carrying `largeContentProps` (iOS). Wrap exactly one library Icon (the control's glyph), not a chevron or other
 * glyphs beside it: every Icon under it is marked, and with two the last to mount wins (one image per control).
 */
export function LargeContentGlyph({
  children,
}: {
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  // Android has no Large Content Viewer: nothing is marked there.
  return (
    <LargeContentImageContext.Provider value={isIOS()}>
      {children}
    </LargeContentImageContext.Provider>
  );
}

const s = StyleSheet.create({
  // Takes no space, draws nothing visible, never hit: only its native view's image is used.
  undrawn: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    overflow: 'hidden',
    opacity: 0,
  },
});

/**
 * The Large Content Viewer image of the press it is placed in (iOS), for a press laid over a glyph that is drawn
 * outside it (a glass circle's press beside its glyph): an undrawn library Icon of `icon` inside the press. Nothing on
 * Android.
 */
export function LargeContentIcon({
  icon,
}: {
  readonly icon: IconName;
}): React.JSX.Element | null {
  if (!isIOS()) {
    return null;
  }
  return (
    <View
      pointerEvents="none"
      style={s.undrawn}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {/* Not a drawn Icon: the inspector does not list it. */}
      <InspectSuppress>
        <LargeContentImageContext.Provider value={true}>
          <Icon icon={icon} scalesWithText={false} />
        </LargeContentImageContext.Provider>
      </InspectSuppress>
    </View>
  );
}
