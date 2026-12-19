// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MobileNav — the slide-out navigation drawer for narrow windows (core MobileNav).
 * @input isOpen, onOpenChange, children (navigation content), header, side; id/isHidden
 * @output B09's Drawer (dialog named by the header words or "Navigation") with B09's DrawerHeader (header + close
 *   button) above the children, which read the drawer render mode (TopNavItem fills the row, TopNavMegaMenu becomes an
 *   inline section, a chosen destination closes the drawer)
 * @position AppShell `mobileNav`, or anywhere with isOpen/onOpenChange
 * RN/system control: B09 Drawer over RN `Modal` (Android back, VoiceOver escape); RN exposes no navigation drawer.
 * Open state: isOpen/onOpenChange when given, else B05's AppShellContext (MobileNavToggle opens it); onOpenChange is
 *   told of every change. side: logical; `auto` = the window half of the last MobileNavToggle press, else `start`.
 *   The width is Drawer's rule (`width` web-only: Drawer takes none).
 */
import React from 'react';
import {View} from 'react-native';
import {useAppShell} from '../AppShell/internal/context';
import type {RNBaseProps} from '../contract/base';
import {Drawer} from '../Drawer/Drawer';
import {DrawerHeader} from '../Drawer/DrawerHeader';
import {useStrings} from '../i18n/strings';
import {useAstryx} from '../theme/useAstryx';
import {
  NavRenderModeContext,
  type NavRenderMode,
} from '../TopNav/internal/context';
import type {MobileNavCoreProps} from './MobileNav.contract';
import {useMobileNavStyles} from './MobileNav.styles';
import {sideFromLastToggle} from './internal/toggleOrigin';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type MobileNavProps = MobileNavCoreProps & RNBaseProps;

export function MobileNav({
  isOpen,
  onOpenChange,
  children,
  header,
  side = 'auto',
  id,
  isHidden,
}: MobileNavProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('MobileNav', inspectBase);
  const s = useMobileNavStyles();
  const a = useAstryx();
  const strings = useStrings();
  const shell = useAppShell();
  const open = isOpen ?? shell?.isMobileNavOpen ?? false;
  const latest = React.useRef({isOpen, onOpenChange, shell});
  latest.current = {isOpen, onOpenChange, shell};
  const setOpen = React.useCallback((next: boolean) => {
    const {
      isOpen: controlled,
      onOpenChange: report,
      shell: context,
    } = latest.current;
    report?.(next);
    if (controlled === undefined) {
      context?.setMobileNavOpen(next);
    }
  }, []);

  // `auto` is resolved as the drawer opens and kept until it closes.
  const resolved = React.useRef<'start' | 'end'>('start');
  const wasOpen = React.useRef(false);
  if (open && !wasOpen.current) {
    resolved.current =
      side === 'auto' ? (sideFromLastToggle(a.isRTL) ?? 'start') : side;
  }
  wasOpen.current = open;
  const drawerSide = side === 'auto' ? resolved.current : side;

  const mode = React.useMemo<NavRenderMode>(
    () => ({mode: 'drawer', closeNav: () => setOpen(false)}),
    [setOpen],
  );
  const label =
    typeof header === 'string' && header !== '' ? header : strings.navigation;
  return (
    <Drawer
      isOpen={open}
      onOpenChange={setOpen}
      label={label}
      side={drawerSide}
      {...inspectBase}>
      <DrawerHeader
        title={header ?? null}
        onOpenChange={setOpen}
        {...(id !== undefined ? {id: `${id}-header`} : null)}
      />
      <NavRenderModeContext.Provider value={mode}>
        <View style={s.content}>{children}</View>
      </NavRenderModeContext.Provider>
    </Drawer>
  );
}
MobileNav.astryxPart = 'MobileNav';
