// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 * Version history: 1 — initial.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

/** The selection: UTF-16 offsets into the view's text, `start === end` when nothing is selected. */
export type SelectableTextSelectionEvent = Readonly<{
  start: CodegenTypes.Int32;
  end: CodegenTypes.Int32;
}>;
/** A link run was activated (a tap with no selection, or the accessibility action); never opened natively. */
export type SelectableTextLinkEvent = Readonly<{
  href: string;
  blockIndex: CodegenTypes.Int32;
}>;
/** The size the laid-out text needs at the view's width (dp). */
export type SelectableTextContentSizeEvent = Readonly<{
  width: CodegenTypes.Double;
  height: CodegenTypes.Double;
}>;

export interface NativeProps extends ViewProps {
  /** The document as JSON (`SelectableTextContent`). Empty: no text. */
  content?: string;
  /** False: the text is drawn and read but cannot be selected (links still report). */
  isSelectable?: CodegenTypes.WithDefault<boolean, true>;
  /** The selection highlight and handles; unset: the platform's tint. */
  selectionColor?: ColorValue;
  /** iOS-only: the appearance of the system edit menu and handles (`system` follows the device); Android's action mode follows the activity's theme. @platform ios */
  colorScheme?: CodegenTypes.WithDefault<'light' | 'dark' | 'system', 'system'>;
  /** Grow the text with the person's text size setting. */
  allowFontScaling?: CodegenTypes.WithDefault<boolean, true>;
  /** The largest growth factor (0: no limit), like React Native's Text. */
  maxFontSizeMultiplier?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  onSelectableTextSelectionChange?: CodegenTypes.DirectEventHandler<SelectableTextSelectionEvent>;
  onSelectableTextLinkPress?: CodegenTypes.DirectEventHandler<SelectableTextLinkEvent>;
  onSelectableTextContentSizeChange?: CodegenTypes.DirectEventHandler<SelectableTextContentSizeEvent>;
}

type NativeSelectableTextType = HostComponent<NativeProps>;

interface NativeCommands {
  /** Selects [start, end) (clamped to the text; `start === end` clears the selection). Shows no menu. */
  setSelection: (
    viewRef: React.ElementRef<NativeSelectableTextType>,
    start: CodegenTypes.Int32,
    end: CodegenTypes.Int32,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['setSelection'],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxSelectableText',
) as HostComponent<NativeProps>;
