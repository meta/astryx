// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SelectableTextView — one native text view over styled blocks, so a selection crosses paragraphs, headings and list
 * items and copies as one piece of text (AstryxSelectableText; ios/selectableText, android/…/selectableText). Self-contained: nothing here imports the library, which composes its prose
 * into this view (Markdown `isSelectable`).
 *
 * Hello world:
 *   <SelectableTextView blocks={[{runs: [{text: 'Hello'}]}, {runs: [{text: 'world'}]}]} onSelectionChange={s => log(s.text)} />
 *
 * - The text is the blocks' texts joined by "\n"; `onSelectionChange` reports offsets into it, the blocks it touches
 *   (block-relative ranges) and the text a copy gives (content.ts).
 * - The system edit menu (Copy, Look Up, Translate, Share on iOS; Copy, Share, Select all on Android) is the platform's.
 * - Links are runs with `href`; a tap (no selection) or the screen reader's action calls `onLinkPress`, the platform
 *   opens nothing.
 * - Height: the native view reports the height its text needs at the given width and the wrapper applies it (one
 *   layout pass after the text changes). A `height` in `style` wins.
 * - Without the native view (web, Jest, an older binary) each block is a React Native Text, `selectable` one block at a
 *   time; `isNativeSelectableTextViewAvailable()` is false and `onSelectionChange` never fires.
 */
import React from 'react';
import {
  Platform,
  processColor,
  StyleSheet,
  Text,
  UIManager,
  View,
} from 'react-native';
import type {
  ColorValue,
  LayoutChangeEvent,
  StyleProp,
  TextStyle,
  ViewStyle,
} from 'react-native';
import type {
  NativeProps as SelectableTextHostProps,
  SelectableTextContentSizeEvent,
  SelectableTextLinkEvent,
  SelectableTextSelectionEvent,
} from '../specs/AstryxSelectableTextNativeComponent';
import {
  describeSelection,
  rangeOfBlocks,
  serializeContent,
  type SelectableTextBlock,
  type SelectableTextRun,
  type SelectableTextSelection,
} from './content';
import {hosts as platformHosts, type SelectableTextHosts} from './hosts';

export const SELECTABLE_TEXT_COMPONENT_NAME = 'AstryxSelectableText';
/** The revision this JavaScript speaks (the spec's version history); `version()` reports the binary's. */
export const SELECTABLE_TEXT_VERSION = 1;

/** Why the view drew its fallback. */
export type SelectableTextErrorReason = 'no-native-view';

export interface SelectableTextLinkInfo {
  readonly href: string;
  readonly blockIndex: number;
}

export interface NativeSelectableTextViewProps {
  readonly blocks: readonly SelectableTextBlock[];
  /** False: drawn and read, not selectable (links still report). */
  readonly isSelectable?: boolean;
  /** The selection highlight and handles; default the platform's tint. */
  readonly selectionColor?: ColorValue;
  /** iOS-only: the edit menu's and handles' appearance; default `system` (Android follows the activity's theme). @platform ios */
  readonly colorScheme?: 'light' | 'dark' | 'system';
  readonly allowFontScaling?: boolean;
  /** The largest text growth factor; default none. */
  readonly maxFontSizeMultiplier?: number;
  readonly onSelectionChange?: (selection: SelectableTextSelection) => void;
  readonly onLinkPress?: (link: SelectableTextLinkInfo) => void;
  /** Once per mount when this build has no native view (web, Jest, an older binary): the fallback is drawn instead. */
  readonly onError?: (error: {
    readonly reason: SelectableTextErrorReason;
    readonly message: string;
  }) => void;
  /** Drawn when there is no native view; default a selectable React Native Text per block. */
  readonly fallback?: React.ReactNode;
  /**
   * The height (dp) to hold until the native view reports the height its text needs (one layout pass after it mounts),
   * e.g. what the same blocks measured as Text before: the view then does not collapse for a frame.
   */
  readonly estimatedHeight?: number;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
}

export interface NativeSelectableTextViewHandle {
  /** Selects [start, end) of the view's text (`start === end` clears). */
  setSelection(range: {start: number; end: number}): void;
  /** Selects whole blocks `first`…`last` (default `first`). */
  selectBlocks(range: {first: number; last?: number}): void;
  clearSelection(): void;
}

let hosts: SelectableTextHosts = platformHosts;
let registered: boolean | undefined;

/** Whether this binary registers the native view (one cached probe; the host must be linked on this platform). */
export function isNativeSelectableTextViewAvailable(): boolean {
  if (hosts.SelectableText === null || hosts.Commands === null) {
    return false;
  }
  if (registered === undefined) {
    registered =
      (Platform.OS === 'ios' || Platform.OS === 'android') &&
      typeof UIManager.hasViewManagerConfig === 'function' &&
      UIManager.hasViewManagerConfig(SELECTABLE_TEXT_COMPONENT_NAME);
  }
  return registered;
}

/**
 * The view revision the binary reports (Android's view manager constants), else this JavaScript's revision when the
 * view is registered (iOS Fabric components carry no constants), else null.
 */
export function selectableTextVersion(): number | null {
  if (!isNativeSelectableTextViewAvailable()) {
    return null;
  }
  const config =
    typeof UIManager.getViewManagerConfig === 'function'
      ? (UIManager.getViewManagerConfig(SELECTABLE_TEXT_COMPONENT_NAME) as
          {Constants?: {version?: unknown}} | null | undefined)
      : undefined;
  const native = config?.Constants?.version;
  return typeof native === 'number' && Number.isFinite(native)
    ? native
    : SELECTABLE_TEXT_VERSION;
}

/** @internal Test seam: replace the host component and commands (null: the platform's) and forget the probe. */
export function setSelectableTextHostsForTesting(
  next: Partial<SelectableTextHosts> | null,
  isRegistered?: boolean,
): void {
  hosts = next === null ? platformHosts : {...platformHosts, ...next};
  registered = isRegistered;
}

const toColorNumber = (value: string | number): number | null => {
  const out = processColor(value as ColorValue);
  return typeof out === 'number' ? out : null;
};

/** The JSON `content` for blocks (exported for the library's tests and the engine's fixtures). */
export function selectableTextContent(
  blocks: readonly SelectableTextBlock[],
): string {
  return serializeContent(blocks, toColorNumber);
}

function runStyle(run: SelectableTextRun): TextStyle {
  const style: {-readonly [K in keyof TextStyle]: TextStyle[K]} = {};
  if (run.fontFamily !== undefined) {
    style.fontFamily = run.fontFamily;
  }
  if (run.fontSize !== undefined) {
    style.fontSize = run.fontSize;
  }
  if (run.fontWeight !== undefined) {
    style.fontWeight = run.fontWeight as TextStyle['fontWeight'];
  }
  if (run.fontStyle !== undefined) {
    style.fontStyle = run.fontStyle;
  }
  if (run.color !== undefined) {
    style.color = run.color as ColorValue;
  }
  if (run.backgroundColor !== undefined) {
    style.backgroundColor = run.backgroundColor as ColorValue;
  }
  if (run.textDecorationLine !== undefined) {
    style.textDecorationLine = run.textDecorationLine;
  }
  if (run.letterSpacing !== undefined) {
    style.letterSpacing = run.letterSpacing;
  }
  return style;
}

/** The fallback: a React Native Text per block (selection one block at a time). */
function FallbackBlocks({
  blocks,
  isSelectable,
  selectionColor,
  allowFontScaling,
  maxFontSizeMultiplier,
  onLinkPress,
  style,
  testID,
  onLayout,
}: NativeSelectableTextViewProps): React.JSX.Element {
  return (
    <View style={style} testID={testID} onLayout={onLayout}>
      {blocks.map((block, index) => {
        const isLast = index === blocks.length - 1;
        return (
          <Text
            key={index}
            selectable={isSelectable !== false}
            {...(selectionColor !== undefined ? {selectionColor} : null)}
            allowFontScaling={allowFontScaling !== false}
            {...(maxFontSizeMultiplier !== undefined &&
            maxFontSizeMultiplier > 0
              ? {maxFontSizeMultiplier}
              : null)}
            {...(block.role === 'heading'
              ? {accessibilityRole: 'header' as const}
              : null)}
            {...(block.accessibilityLabel !== undefined
              ? {accessibilityLabel: block.accessibilityLabel}
              : null)}
            style={[
              block.lineHeight !== undefined
                ? {lineHeight: block.lineHeight}
                : null,
              block.indent !== undefined ? {marginStart: block.indent} : null,
              !isLast && block.spacingAfter !== undefined
                ? {marginBottom: block.spacingAfter}
                : null,
              block.textAlign !== undefined
                ? {textAlign: block.textAlign}
                : null,
            ]}>
            {block.runs.map((run, runIndex) => {
              const href = run.href;
              return (
                <Text
                  key={runIndex}
                  style={runStyle(run)}
                  {...(href !== undefined && onLinkPress !== undefined
                    ? {
                        accessibilityRole: 'link' as const,
                        onPress: () => onLinkPress({href, blockIndex: index}),
                      }
                    : null)}>
                  {run.text}
                </Text>
              );
            })}
          </Text>
        );
      })}
    </View>
  );
}

export const NativeSelectableTextView = React.forwardRef<
  NativeSelectableTextViewHandle,
  NativeSelectableTextViewProps
>(function SelectableTextViewImpl(props, ref) {
  const {
    blocks,
    isSelectable = true,
    selectionColor,
    colorScheme = 'system',
    allowFontScaling = true,
    maxFontSizeMultiplier = 0,
    onSelectionChange,
    onLinkPress,
    onError,
    fallback,
    estimatedHeight,
    style,
    testID,
    onLayout,
  } = props;
  const available = isNativeSelectableTextViewAvailable();
  const Host = available ? hosts.SelectableText : null;
  const commands = available ? hosts.Commands : null;
  const hostRef =
    React.useRef<
      React.ComponentRef<NonNullable<SelectableTextHosts['SelectableText']>>
    >(null);
  const [height, setHeight] = React.useState<number | null>(null);
  const content = React.useMemo(() => selectableTextContent(blocks), [blocks]);
  // Read in the native callbacks: the newest blocks and handlers without re-creating the host props.
  const latest = React.useRef({blocks, onSelectionChange, onLinkPress});
  latest.current = {blocks, onSelectionChange, onLinkPress};

  React.useImperativeHandle(ref, () => {
    const select = (start: number, end: number) => {
      if (hostRef.current !== null && commands !== null) {
        commands.setSelection(
          hostRef.current,
          Math.trunc(start),
          Math.trunc(end),
        );
      }
    };
    return {
      setSelection: ({start, end}) => select(start, end),
      selectBlocks: ({first, last}) => {
        const range = rangeOfBlocks(
          latest.current.blocks,
          first,
          last ?? first,
        );
        if (range !== null) {
          select(range.start, range.end);
        }
      },
      clearSelection: () => select(0, 0),
    };
  }, [commands]);

  const hasView = Host !== null;
  const reported = React.useRef(false);
  React.useEffect(() => {
    if (hasView || reported.current) {
      return;
    }
    reported.current = true;
    onError?.({
      reason: 'no-native-view',
      message: 'This build has no native selectable text view',
    });
  }, [hasView, onError]);

  if (Host === null) {
    if (fallback !== undefined) {
      return (
        <View style={style} testID={testID} onLayout={onLayout}>
          {fallback}
        </View>
      );
    }
    return <FallbackBlocks {...props} />;
  }

  const hostProps: SelectableTextHostProps = {
    content,
    isSelectable,
    ...(selectionColor !== undefined ? {selectionColor} : null),
    colorScheme,
    allowFontScaling,
    maxFontSizeMultiplier: Math.max(0, maxFontSizeMultiplier),
    onSelectableTextSelectionChange: (event: {
      nativeEvent: SelectableTextSelectionEvent;
    }) => {
      const handler = latest.current.onSelectionChange;
      if (handler !== undefined) {
        handler(
          describeSelection(
            latest.current.blocks,
            event.nativeEvent.start,
            event.nativeEvent.end,
          ),
        );
      }
    },
    onSelectableTextLinkPress: (event: {
      nativeEvent: SelectableTextLinkEvent;
    }) =>
      latest.current.onLinkPress?.({
        href: event.nativeEvent.href,
        blockIndex: event.nativeEvent.blockIndex,
      }),
    onSelectableTextContentSizeChange: (event: {
      nativeEvent: SelectableTextContentSizeEvent;
    }) => {
      const next = Math.ceil(event.nativeEvent.height);
      setHeight(previous => (previous === next ? previous : next));
    },
  };
  const explicit = StyleSheet.flatten(style)?.height;
  const held =
    height ??
    (estimatedHeight !== undefined && estimatedHeight > 0
      ? Math.ceil(estimatedHeight)
      : null);
  return (
    <Host
      ref={hostRef}
      style={[
        style,
        explicit === undefined && held !== null ? {height: held} : null,
      ]}
      testID={testID}
      onLayout={onLayout}
      {...hostProps}
    />
  );
});
NativeSelectableTextView.displayName = 'AstryxSelectableTextView';
