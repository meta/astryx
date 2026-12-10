// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Selectable text: one native text view over styled blocks, so a selection crosses paragraphs, headings and list items
 * (the platform's NativeSelectableTextView over AstryxSelectableText;
 * docs/architecture/selectable-text.md). The shapes mirror the platform's src/selectableText/content.ts.
 *
 *   const native = useNativeSelectableText();   // null: draw a Text per block (platform off, Jest, a binary without the view)
 *
 * Markdown `isSelectable` composes its prose blocks into the view (internal/selectable.tsx).
 */
import type * as React from 'react';
import type {
  ColorValue,
  LayoutChangeEvent,
  StyleProp,
  ViewStyle,
} from 'react-native';
import {
  isNativeSelectableTextViewAvailable,
  NativeSelectableTextView,
} from '../../../platform/src/selectableText/SelectableTextView';
import {probe, usePlatformEnabled} from '../capabilities/context';

export type SelectableTextBlockRole =
  'paragraph' | 'heading' | 'listItem' | 'quote' | 'code';

export interface SelectableTextRun {
  readonly text: string;
  readonly fontFamily?: string;
  readonly fontSize?: number;
  readonly fontWeight?: string;
  readonly fontStyle?: 'normal' | 'italic';
  readonly color?: string | number;
  readonly backgroundColor?: string | number;
  readonly textDecorationLine?:
    'none' | 'underline' | 'line-through' | 'underline line-through';
  readonly letterSpacing?: number;
  readonly href?: string;
  readonly isMarker?: boolean;
}

export interface SelectableTextBlock {
  readonly role?: SelectableTextBlockRole;
  readonly level?: number;
  readonly runs: readonly SelectableTextRun[];
  readonly lineHeight?: number;
  readonly spacingAfter?: number;
  readonly indent?: number;
  readonly textAlign?: 'auto' | 'left' | 'center' | 'right';
  readonly dynamicTypeRamp?: string;
  readonly accessibilityLabel?: string;
}

export interface SelectableTextSelection {
  readonly start: number;
  readonly end: number;
  readonly blocks: ReadonlyArray<{
    readonly index: number;
    readonly start: number;
    readonly end: number;
  }>;
  readonly text: string;
}

export interface SelectableTextViewProps {
  readonly blocks: readonly SelectableTextBlock[];
  readonly isSelectable?: boolean;
  readonly selectionColor?: ColorValue;
  readonly colorScheme?: 'light' | 'dark' | 'system';
  readonly allowFontScaling?: boolean;
  readonly maxFontSizeMultiplier?: number;
  readonly onSelectionChange?: (selection: SelectableTextSelection) => void;
  readonly onLinkPress?: (link: {
    readonly href: string;
    readonly blockIndex: number;
  }) => void;
  /** The height (dp) to hold until the native view reports its own. */
  readonly estimatedHeight?: number;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
}

export interface SelectableTextViewHandle {
  setSelection(range: {start: number; end: number}): void;
  selectBlocks(range: {first: number; last?: number}): void;
  clearSelection(): void;
}

/** The platform's selectable text view, as Markdown composes it. */
export interface NativeSelectableText {
  readonly View: React.ComponentType<
    SelectableTextViewProps & React.RefAttributes<SelectableTextViewHandle>
  >;
}

const NATIVE: NativeSelectableText = {
  View: NativeSelectableTextView as unknown as NativeSelectableText['View'],
};

/** The platform's selectable text view when the platform is on and this binary registers it; null otherwise. */
export function useNativeSelectableText(): NativeSelectableText | null {
  const isPlatformEnabled = usePlatformEnabled();
  return isPlatformEnabled && probe(isNativeSelectableTextViewAvailable)
    ? NATIVE
    : null;
}
