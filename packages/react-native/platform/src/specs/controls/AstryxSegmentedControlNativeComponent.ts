// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the native segmented control (ios/controls/AstryxSegmentedControl.mm: a UISegmentedControl). The
 * library's SegmentedControl renders it when its presentation resolves to native (src/controls/NativeSegmentedControl.tsx
 * maps the props); Android has no host (the library draws its own segments there).
 *
 * - `segments`, in order: `title` (drawn unless `titleHidden`), `systemImage` (an SF Symbol name the library resolved
 *   from the Astryx icon, '' none), drawn only with `titleHidden` (UIKit draws a title or an image in a segment, not
 *   both), `enabled` (UIKit's per-segment setEnabled:forSegmentAtIndex:), `axLabel` (an image segment's accessibility
 *   label — the item's label; a title segment is read by its title, and `axLabel` is not used there).
 * - `selectedIndex`: the selected segment, -1 none (UISegmentedControlNoSegment). Controlled: a tap reports
 *   `onNativeChange` and UIKit shows the new segment at once; when the JavaScript value does not follow (an onChange that
 *   keeps the old value) the props do not change, so the wrapper sends the `restoreSelectedIndex` command to put the control
 *   back on the index it holds.
 * - `layout`: `hug` sizes each segment to its content (apportionsSegmentWidthsByContent), `fill` gives every segment the
 *   same width.
 * - `size`: the control's height at the default text size — `sm` 28, `md` UIKit's own (32), `lg` 40 pt — scaled with
 *   the title font. Titles are the system font at 13 / 13 / 15 pt scaled with Dynamic Type (UIFontMetrics footnote /
 *   subheadline). UISegmentedControl's own titles stay 13 pt at every text size and it serves large text through its
 *   long-press Large Content Viewer; a scaled title in a control that does not grow is truncated ("Auto…") and clipped
 *   (iOS 26.2, SegProbe). So this view grows with its font, and the library draws its own segments at large text (AX1 and
 *   up) and whenever the fitting width exceeds the room: a title is never cut.
 * - `enabled`: the whole control (UIKit's disabled look; no selection).
 * - `appearance`: the Astryx mode (`light`, `dark`; '' = not given: the system's), as overrideUserInterfaceStyle. The
 *   selected segment keeps UIKit's own fill and title colours (the system control's look); `selectedTint` /
 *   `selectedForeground`, when set, paint the selected segment and its title instead (a theme that tints its controls).
 * - Commands: `restoreSelectedIndex(index)` (see `selectedIndex`).
 * - `axGroupLabel`: the control's name, read before the segments (the library's `label`); each segment is a button with
 *   the Selected trait (UIKit's own segment elements), named by `axLabel`.
 * - `onIntrinsicSize`: the control's fitting size, reported whenever its content changes (the wrapper sizes the view
 *   with it and compares the width with the room it has).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-12.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import type React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export type SegmentChangeEvent = Readonly<{index: CodegenTypes.Int32}>;
export type IntrinsicSizeEvent = Readonly<{
  width: CodegenTypes.Float;
  height: CodegenTypes.Float;
}>;

export type Segment = Readonly<{
  title: string;
  titleHidden: boolean;
  systemImage: string;
  enabled: boolean;
  axLabel: string;
}>;

export interface NativeProps extends ViewProps {
  segments?: ReadonlyArray<Segment>;
  selectedIndex?: CodegenTypes.WithDefault<CodegenTypes.Int32, -1>;
  layout?: CodegenTypes.WithDefault<'hug' | 'fill', 'hug'>;
  size?: CodegenTypes.WithDefault<'sm' | 'md' | 'lg', 'md'>;
  enabled?: CodegenTypes.WithDefault<boolean, true>;
  appearance?: Readonly<{
    colorScheme?: string;
  }>;
  selectedTint?: ColorValue;
  selectedForeground?: ColorValue;
  axGroupLabel?: string;
  onNativeChange?: CodegenTypes.DirectEventHandler<SegmentChangeEvent>;
  onIntrinsicSize?: CodegenTypes.DirectEventHandler<IntrinsicSizeEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

type NativeSegmentedControlType = HostComponent<NativeProps>;

interface NativeCommands {
  restoreSelectedIndex: (
    viewRef: React.ElementRef<NativeSegmentedControlType>,
    index: CodegenTypes.Int32,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['restoreSelectedIndex'],
});

export default codegenNativeComponent<NativeProps>(
  'AstryxSegmentedControl',
) as NativeSegmentedControlType;
