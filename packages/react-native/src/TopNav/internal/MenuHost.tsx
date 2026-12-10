// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TopNav/internal/MenuHost.tsx
 * @input A trigger renderer, the menu's name, its rows, the open pair (uncontrolled when `isOpen` is undefined) and
 *   optional hover delays
 * @output The trigger and, while open, B12's menu surface (anchored in the nearest LayerProvider, a BottomSheet on a
 *   compact window), with light dismiss, Android back / escape, first-row focus on a later open and focus return to
 *   the trigger on close
 * @position The menu body of TopNavMenu and TopNavHeading. It is B12's MenuButtonRoot with a caller-drawn trigger: the
 *   same DropdownMenu internals (state, MenuSurface, MenuViews, MenuContext) so the rows are B12 menu rows. Not exported.
 */
import React from 'react';
import {View} from 'react-native';
import type {HostInstance} from 'react-native';
import {useBackDismiss} from '../../Dialog/internal/backDismiss';
import {MenuSurface} from '../../DropdownMenu/internal/MenuSurface';
import {
  useMenuOpenState,
  useOpenedAfterMount,
  useSurfaceKind,
  type MenuOpenState,
} from '../../DropdownMenu/internal/state';
import {useAccessibilityFocusReturn} from '../../internal/a11y';
import {useLayerContext} from '../../Layer/internal/context';
import {useAnchor, useOutsideDismiss} from '../../Popover/internal/anchored';
import {useTopNavMenuStyles} from '../TopNavMenu.styles';
import {useHoverIntent} from './hover';

export interface MenuTriggerRender {
  isExpanded: boolean;
  /** Toggles the menu (a press of the trigger). */
  toggle: () => void;
  /** The trigger's press view: refocused when the menu closes. */
  triggerRef: React.RefObject<HostInstance | null>;
}

export interface MenuHostProps {
  title: string;
  isHidden: boolean;
  /** Undefined: the menu keeps its own open state (core TopNavMenu/TopNavHeading take no open prop). */
  isOpen?: boolean | undefined;
  onOpenChange?: ((isOpen: boolean) => void) | undefined;
  hover?: {delay: number; hideDelay: number} | undefined;
  /** testID root for `<id>-menu`, `<id>-anchor`. */
  testID?: string | undefined;
  /** Layout of the wrapper around the trigger. */
  wrapperStyle?: 'inline' | 'fill';
  renderTrigger: (render: MenuTriggerRender) => React.ReactNode;
  /** Rows, given the open state (so rows can close the menu). */
  children: (state: MenuOpenState) => React.ReactNode;
}

export function MenuHost({
  title,
  isHidden,
  isOpen,
  onOpenChange,
  hover,
  testID,
  wrapperStyle = 'inline',
  renderTrigger,
  children,
}: MenuHostProps): React.JSX.Element {
  const s = useTopNavMenuStyles();
  const layer = useLayerContext();
  const key = `astryx-top-nav-menu-${React.useId()}`;
  const state = useMenuOpenState(isOpen, onOpenChange);
  const open = state.wanted && !isHidden;
  const kind = useSurfaceKind(open, 'adaptive');
  const anchor = useAnchor(open && kind === 'popover', layer);
  const {markInside} = useOutsideDismiss(
    open && kind === 'popover',
    state.close,
  );
  const escapeRef = React.useRef<() => void>(state.close);
  useBackDismiss(open && kind === 'popover', () => escapeRef.current());
  const focusOnOpen = useOpenedAfterMount(open);
  const triggerRef = React.useRef<HostInstance>(null);
  useAccessibilityFocusReturn(triggerRef, open);
  const intent = useHoverIntent(
    hover?.delay ?? 0,
    hover?.hideDelay ?? 0,
    state.setOpen,
  );
  const pointer = hover
    ? {onPointerEnter: intent.enter, onPointerLeave: intent.leave}
    : null;

  return (
    <View
      ref={anchor.ref}
      style={s.host[wrapperStyle]}
      onLayout={anchor.onLayout}
      onTouchStart={markInside}
      {...pointer}
      {...(testID !== undefined ? {testID: `${testID}-anchor`} : null)}>
      {renderTrigger({
        isExpanded: open,
        toggle: () => {
          intent.cancel();
          state.toggle();
        },
        triggerRef,
      })}
      <MenuSurface
        open={open}
        kind={kind}
        layer={layer}
        layerKey={key}
        windowAnchor={anchor.windowAnchor}
        localAnchor={anchor.localAnchor}
        placement="below"
        alignment="start"
        minWidth={anchor.localAnchor.width}
        title={title}
        density="md"
        close={state.close}
        markInside={markInside}
        escapeRef={escapeRef}
        focusOnOpen={focusOnOpen}
        testID={testID !== undefined ? `${testID}-menu` : undefined}>
        <View {...pointer} style={s.host.rows}>
          {children(state)}
        </View>
      </MenuSurface>
    </View>
  );
}
