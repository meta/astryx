// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/systemMenuBinding.tsx
 * @input A described menu (or null), how it opens (press or long press), whether it is disabled, the owner's open
 *   state (wanted + setOpen) and what an opening the system menu started reports (DropdownMenu's onClick)
 * @output `useSystemMenuBinding`: whether the system menu host draws this menu (`isSystem`; the drawn surface stays closed
 *   then) and `wrap(trigger)`, which renders the trigger inside the host
 * @position Shared by MenuButtonRoot (DropdownMenu, MoreMenu), ContextMenu and Selector. Not exported.
 * Open state: the owner's state stays the truth. A touch that opens the system menu reports through `setOpen(true)`
 *   (and `onSystemOpen`); a JS request (a screen-reader activation of the trigger, a controlled `isMenuOpen`) asks the
 *   host to `present()`; the system menu going away reports `setOpen(false)`; a controlled owner that keeps the menu
 *   closed gets the system menu dismissed. When the host cannot present (an OS without the API), this opening falls
 *   back to the drawn surface (`isSystem` false until the menu closes).
 */
import React from 'react';
import {useAstryx} from '../../theme/useAstryx';
import type {StyleProp, ViewStyle} from 'react-native';
import {isProjectRuntime} from '../../../platform/src/updates/runtime';
import {
  useSystemMenuHost,
  type SystemMenuHandle,
} from '../../platform/systemMenu';
import type {DescribedMenu} from './describeMenu';
import {
  ASTRYX_PERFORMANCE_METRICS,
  beginMeasure,
  endMeasure,
} from '../../platform/performance/marks';
import type {PendingMeasure} from '../../platform/performance/marks';

export interface SystemMenuBindingOptions {
  readonly described: DescribedMenu | null;
  readonly trigger: 'tap' | 'longPress';
  readonly isDisabled: boolean;
  readonly wanted: boolean;
  readonly setOpen: (next: boolean) => void;
  /** Called when a touch opened the system menu (not a JS request): DropdownMenu's accepted trigger activation. */
  readonly onSystemOpen?: (() => void) | undefined;
  /** The component the menu belongs to (its performance marks' `detail.component`; default DropdownMenu). */
  readonly component?: string | undefined;
  /**
   * A long-press menu's own preview card (ContextMenu `preview`): handed to the host with the theme's mode, which renders
   * it off screen for UIKit's preview controller when the binary can (platform `systemMenu.preview`), else ignores it.
   */
  readonly preview?: React.ReactNode;
}

export interface SystemMenuBinding {
  readonly isSystem: boolean;
  wrap(
    trigger: React.ReactNode,
    frame?: {style?: StyleProp<ViewStyle>; testID?: string | undefined},
  ): React.ReactNode;
}

export function useSystemMenuBinding({
  described,
  trigger,
  isDisabled,
  wanted,
  setOpen,
  onSystemOpen,
  component = 'DropdownMenu',
  preview,
}: SystemMenuBindingOptions): SystemMenuBinding {
  const Host = useSystemMenuHost();
  const mode = useAstryx().mode;
  // Spread, not typed props: a platform package older than revision 2 has no `preview` on its host and ignores it. The
  // preview card is the app's only: a Preview project's runtime hands neither key (a project must not draw host-level UI
  // above the chrome; the native view ignores `hasPreview` there too).
  const previewProps =
    preview !== undefined &&
    preview !== null &&
    preview !== false &&
    !isProjectRuntime()
      ? ({preview, previewColorScheme: mode} as Record<string, unknown>)
      : null;
  const [forcedJs, setForcedJs] = React.useState(false);
  const isSystem = Host !== null && described !== null && !forcedJs;
  const handle = React.useRef<SystemMenuHandle | null>(null);
  const shown = React.useRef(false);
  // Mirrors `shown` so a host event re-runs the request effect (a controlled owner that kept the menu closed).
  const [isShown, setShown] = React.useState(false);
  const presenting = React.useRef(false);
  const latest = React.useRef({
    described,
    wanted,
    setOpen,
    onSystemOpen,
    component,
  });
  latest.current = {described, wanted, setOpen, onSystemOpen, component};
  // Performance marks (platform/performance): a JS request, measured to the host's open report. A touch the host
  // opened from has no JS request and is not measured.
  const opening = React.useRef<PendingMeasure | null>(null);

  // A JS-side request opens or closes the system menu.
  React.useEffect(() => {
    if (!isSystem) {
      return;
    }
    if (wanted && !shown.current && !presenting.current && !isDisabled) {
      presenting.current = true;
      opening.current = beginMeasure(ASTRYX_PERFORMANCE_METRICS.menuOpen, {
        component: latest.current.component,
        presentation: 'system',
      });
      handle.current?.present();
    } else if (!wanted && shown.current) {
      handle.current?.dismiss();
    }
  }, [isSystem, wanted, isDisabled, isShown]);

  // The JS fallback for one opening ends when the menu closes.
  React.useEffect(() => {
    if (!wanted && forcedJs) {
      setForcedJs(false);
    }
  }, [wanted, forcedJs]);

  // The host's events come as one object each (principle 9).
  const onOpenChange = React.useCallback(({isOpen}: {isOpen: boolean}) => {
    shown.current = isOpen;
    presenting.current = false;
    if (isOpen) {
      endMeasure(opening.current);
    }
    opening.current = null;
    setShown(isOpen);
    const now = latest.current;
    if (isOpen && !now.wanted) {
      now.onSystemOpen?.();
      now.setOpen(true);
    } else if (!isOpen && now.wanted) {
      now.setOpen(false);
    }
  }, []);
  const onSelect = React.useCallback(
    ({id}: {id: string}) => latest.current.described?.handlers.get(id)?.(),
    [],
  );
  const onUnavailable = React.useCallback(() => {
    presenting.current = false;
    setForcedJs(true);
  }, []);

  return {
    isSystem,
    wrap: (node, frame) =>
      isSystem && Host && described ? (
        <Host
          ref={handle}
          menu={described.description}
          trigger={trigger}
          isDisabled={isDisabled}
          onSelect={onSelect}
          onOpenChange={onOpenChange}
          onUnavailable={onUnavailable}
          {...previewProps}
          {...(frame?.style !== undefined ? {style: frame.style} : null)}
          {...(frame?.testID !== undefined ? {testID: frame.testID} : null)}>
          {node}
        </Host>
      ) : (
        node
      ),
  };
}
