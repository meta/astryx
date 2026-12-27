// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TopNav/internal/hover.ts
 * @input A show delay and a hide delay (ms, core `delay`/`hideDelay`) and the open setter
 * @output `useHoverIntent`: `enter()` opens after the show delay, `leave()` closes after the hide delay; entering again
 *   (the trigger or the surface) cancels a pending close. Timers are cleared on unmount.
 * @position TopNavMenu and TopNavMegaMenu call it from React Native pointer events (`onPointerEnter`/`onPointerLeave`
 *   on the trigger wrapper and on the open surface's content). Touch screens send no hover, so a press toggles there.
 *   On a compact window (where the menu would open as a bottom sheet) hover does nothing: a sheet is never opened by a
 *   passing pointer. Not exported.
 */
import React from 'react';
import {useWindowDimensions} from 'react-native';
import {POPOVER_COMPACT} from '../../Popover/Popover.styles';

export interface HoverIntent {
  enter(): void;
  leave(): void;
  /** Drops a pending open or close (a press decides instead). */
  cancel(): void;
}

export function useHoverIntent(
  delay: number,
  hideDelay: number,
  setOpen: (next: boolean) => void,
): HoverIntent {
  const window = useWindowDimensions();
  const compact =
    window.width < POPOVER_COMPACT.width ||
    window.height < POPOVER_COMPACT.height;
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = React.useRef({delay, hideDelay, setOpen, compact});
  latest.current = {delay, hideDelay, setOpen, compact};
  const cancel = React.useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }
    timer.current = null;
  }, []);
  React.useEffect(() => cancel, [cancel]);
  return React.useMemo(
    () => ({
      enter: () => {
        if (latest.current.compact) {
          return;
        }
        cancel();
        timer.current = setTimeout(
          () => {
            timer.current = null;
            latest.current.setOpen(true);
          },
          Math.max(0, latest.current.delay),
        );
      },
      leave: () => {
        if (latest.current.compact) {
          return;
        }
        cancel();
        timer.current = setTimeout(
          () => {
            timer.current = null;
            latest.current.setOpen(false);
          },
          Math.max(0, latest.current.hideDelay),
        );
      },
      cancel,
    }),
    [cancel],
  );
}
