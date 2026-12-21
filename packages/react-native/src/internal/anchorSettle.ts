// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Settle notices from a moving container (internal). A surface that moves its content with a transform (a BottomSheet
 * sliding in, springing to a stop, lifting over the keyboard; the platform sheet finishing its presentation or a detent
 * change) gives its content no layout event, so a trigger measured in the window while it moved keeps a stale place:
 * a Typeahead focused on open placed its results where the field was mid-slide (Android, typeahead-in-bottom-sheet).
 * The container provides a source and notifies once each movement has settled; anchored surfaces (Popover/internal/
 * anchored useAnchor) measure their trigger again on each notice. Event-driven only: no per-frame measuring (motion rule).
 *
 * The source also says whether the container's entrance has finished (`isEntered`). Android: a field focused on mount
 * inside a modal sheet (React Native's Modal is a dialog window) never got its keyboard (emulator, API 36:
 * mInputShown=false); `useSettledAutoFocus` asks for it again once the entrance has finished.
 */
import React from 'react';
import {
  codegenNativeCommands,
  type HostComponent,
  type TextInputInstance,
} from 'react-native';
import {isAndroid} from '../platform/constants';

export interface AnchorSettleSource {
  /** Calls `listener` after each movement of the container has settled; returns the unsubscribe. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Whether the container's entrance has finished (it is in place and its window has focus). */
  readonly isEntered: () => boolean;
}

/** The nearest moving container's settle notices (null: none, the trigger only moves with its own layout). */
export const AnchorSettleContext =
  React.createContext<AnchorSettleSource | null>(null);

/**
 * A stable source, its `notify` (call it when the container's movement has settled) and `setEntered` (true once the
 * entrance finished, which also notifies; false when the container leaves).
 */
export function useAnchorSettleSource(): {
  source: AnchorSettleSource;
  notify: () => void;
  setEntered: (entered: boolean) => void;
} {
  return React.useMemo(() => {
    const listeners = new Set<() => void>();
    let entered = false;
    const notify = () => {
      for (const listener of [...listeners]) {
        listener();
      }
    };
    return {
      source: {
        subscribe: (listener: () => void) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        isEntered: () => entered,
      },
      notify,
      setEntered: (next: boolean) => {
        entered = next;
        if (next) {
          notify();
        }
      },
    };
  }, []);
}

/** Runs `onSettle` on each settle notice of the nearest moving container while `active`. */
export function useAnchorSettle(active: boolean, onSettle: () => void): void {
  const source = React.useContext(AnchorSettleContext);
  const latest = React.useRef(onSettle);
  latest.current = onSettle;
  React.useEffect(
    () =>
      active && source ? source.subscribe(() => latest.current()) : undefined,
    [active, source],
  );
}

/**
 * A field's `autoFocus` inside a container still entering (Android): the field keeps its own `autoFocus` (it takes focus
 * as it mounts), and once the entrance has finished and the window has focus `showKeyboard()` asks for the keyboard
 * again. The first request, made as the field attached to the new window, is dropped: the window's first input start
 * comes with that focus and the system's hide for an unspecified window wins the race (ImeTracker: onFailed at
 * PHASE_WM_ABORT_SHOW_IME_POST_LAYOUT / PHASE_SERVER_UPDATE_CLIENT_VISIBILITY); a later request on the same, already
 * served field is honoured. Decided at mount, as `autoFocus` is, and at most once per mount. Returns the field's
 * `autoFocus` value (`hasAutoFocus`, unchanged).
 */
export function useSettledAutoFocus(
  hasAutoFocus: boolean,
  showKeyboard: () => void,
): boolean {
  const source = React.useContext(AnchorSettleContext);
  const deferred = React.useRef<boolean | null>(null);
  if (deferred.current === null) {
    deferred.current =
      hasAutoFocus && isAndroid() && source !== null && !source.isEntered();
  }
  const latest = React.useRef(showKeyboard);
  latest.current = showKeyboard;
  React.useEffect(() => {
    if (!deferred.current || !source) {
      return undefined;
    }
    let done = false;
    const unsubscribe = source.subscribe(() => {
      if (done || !source.isEntered()) {
        return;
      }
      done = true;
      latest.current();
    });
    return unsubscribe;
  }, [source]);
  return hasAutoFocus;
}

/**
 * Asks for the soft keyboard for a React Native TextInput (Android): an unfocused field is focused (which asks for it);
 * a focused one gets React Native's own `focus` view command directly (requestFocus is then a no-op and the keyboard is
 * requested again), since `focus()` skips a field that is already focused.
 */
export function requestSoftKeyboard(field: TextInputInstance | null): void {
  if (!field) {
    return;
  }
  if (!field.isFocused()) {
    field.focus();
    return;
  }
  TEXT_INPUT_COMMANDS.focus(field as never);
}

const TEXT_INPUT_COMMANDS = codegenNativeCommands<{
  focus: (ref: React.ElementRef<HostComponent<object>>) => void;
}>({supportedCommands: ['focus']});
