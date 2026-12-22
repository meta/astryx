// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/tooltip.tsx
 * @input A component's `tooltip`/`labelTooltip` words and the view the tooltip points at
 * @output Props for the press target: the words as the accessibility hint; long-press to show and release to hide on a
 *   target with no tap action (a hold never competes with a tap)
 * @position Cross-wave tooltip context (rn-library.md D11/D12, A §4.5). LayerProvider (B04) mounts the real
 *   host and Tooltip (B04) draws the surface; without them the host does nothing and the hint still carries
 *   the words to screen readers.
 */
import React from 'react';
import type {HostInstance} from 'react-native';

export interface TooltipAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TooltipHost {
  show(words: string, anchor: TooltipAnchor): void;
  hide(): void;
}

const NO_HOST: TooltipHost = {show() {}, hide() {}};

export const TooltipHostContext = React.createContext<TooltipHost>(NO_HOST);
TooltipHostContext.displayName = 'AstryxTooltipHostContext';

/**
 * A catalog Tooltip's words, offered to the press controls it wraps (Tooltip provides it while enabled and its content
 * is text). A control that reads them (useWrappedTooltipHint) makes them its accessibility hint and claims them, so
 * the Tooltip drops its visually hidden copy and the words are read once, right after the control's name (A2: on iOS
 * the copy was not reachable and the trigger had no hint).
 */
export interface WrappedTooltipWords {
  readonly words: string;
  readonly claim: () => () => void;
}

export const WrappedTooltipContext =
  React.createContext<WrappedTooltipWords | null>(null);
WrappedTooltipContext.displayName = 'AstryxWrappedTooltipContext';

/** The words of the catalog Tooltip around this press control (claimed while mounted), or undefined. */
export function useWrappedTooltipHint(): string | undefined {
  const wrapped = React.useContext(WrappedTooltipContext);
  React.useEffect(() => (wrapped ? wrapped.claim() : undefined), [wrapped]);
  return wrapped?.words;
}

/** The hint a press control exposes: its own tooltip words, else a wrapping Tooltip's; none when it repeats the name. */
export function pressHint(
  ownWords: string | undefined,
  wrappedWords: string | undefined,
  name: string,
): string | undefined {
  const words =
    ownWords !== undefined && ownWords !== '' ? ownWords : wrappedWords;
  return words !== undefined && words !== '' && words !== name
    ? words
    : undefined;
}

export interface TooltipTriggerProps {
  accessibilityHint?: string;
  onLongPress?: () => void;
  onPressOut?: () => void;
}

export interface TooltipTriggerOptions {
  /**
   * The control acts on a tap now (enabled, not busy, has an action). Its words are then only the accessibility hint:
   * a hold on it does what a hold on the same control without a tooltip does — it fires on release (rules.md R3) —
   * instead of showing the words and swallowing the tap (a phone has no long-press tooltip).
   * A control with no tap action (disabled with a reason, a status mark, a non-interactive avatar) keeps the hold that
   * shows its words: nothing competes with it.
   */
  readonly hasAction?: boolean;
}

/**
 * For any component with `tooltip`/`labelTooltip` (touch platforms have no hover): the words become the
 * control's `accessibilityHint`; on a control with no tap action a long press measures the anchor in the window and
 * shows the surface, and releasing hides it (see `hasAction`). Empty or missing words return no props.
 */
export function useTooltipTrigger(
  words: string | undefined,
  anchorRef: React.RefObject<HostInstance | null>,
  {hasAction = false}: TooltipTriggerOptions = {},
): TooltipTriggerProps {
  const host = React.useContext(TooltipHostContext);
  const showing = React.useRef(false);
  const onLongPress = React.useCallback(() => {
    const anchor = anchorRef.current;
    if (!words || !anchor) {
      return;
    }
    anchor.measureInWindow((x, y, width, height) => {
      showing.current = true;
      host.show(words, {x, y, width, height});
    });
  }, [anchorRef, host, words]);
  const onPressOut = React.useCallback(() => {
    if (!showing.current) {
      return;
    }
    showing.current = false;
    host.hide();
  }, [host]);
  React.useEffect(
    () => () => {
      if (showing.current) {
        host.hide();
      }
    },
    [host],
  );
  return React.useMemo(
    () =>
      !words
        ? {}
        : hasAction
          ? {accessibilityHint: words}
          : {accessibilityHint: words, onLongPress, onPressOut},
    [words, hasAction, onLongPress, onPressOut],
  );
}
