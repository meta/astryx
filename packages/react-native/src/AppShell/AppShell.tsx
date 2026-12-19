// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppShell — the application frame: banner, top nav, side nav and main content (core AppShell).
 * @input children, contentPadding, topNav, sideNav, mobileNav, banner, height, variant; id/isHidden
 * @output a View: the header (banner, top nav), then a row of the side nav and the main content (a ScrollView for
 *   `height="fill"`; for `"auto"` the whole shell scrolls with the header sticky); below the mobile breakpoint the
 *   side nav moves into a modal drawer
 * @position the outermost frame of every screen; Layout for regions inside it
 * RN/system control: React Native `View`/`ScrollView`, and RN `Modal` for the mobile drawer (it takes focus and the
 * Android back button). A system tab or split view belongs to the app's navigator and cannot take these slots.
 * Insets come only from the app-fed `useInsets()` (DECISIONS B3); keyboard space only from React Native Keyboard
 * events. Composition: slots render as given; AppShellContext tells MobileNavToggle/MobileNav (B18) the drawer state.
 */
import React from 'react';
import {Modal, ScrollView, useWindowDimensions, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance, ViewStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {textContent} from '../Layout/internal/content';
import {
  SafeAreaOwnerContext,
  useIsSafeAreaOwned,
  useKeyboardHeight,
} from '../Layout/internal/safeArea';
import {useInsets} from '../platform/insets';
import {useMotion} from '../platform/useMotion';
import {spaceValue} from '../Stack/Stack.styles';
import {useAstryx} from '../theme/useAstryx';
import {
  APP_SHELL_MOBILE_BREAKPOINT,
  useAppShellStyles,
} from './AppShell.styles';
import type {AppShellCoreProps} from './AppShell.contract';
import {AppShellContext, type AppShellContextValue} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {useBackHandler} from '../platform/backRegistry';
import {
  NavRenderModeContext,
  type NavRenderMode,
} from '../TopNav/internal/context';
import {OverMaterialContext} from '../internal/overMaterial';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';
import {isIOS} from '../platform/constants';
import {ModalWindow} from '../internal/modalWindow';
import {AnnounceWindow} from '../Layer/internal/announceRegion';

/**
 * `mobileNav`'s config object (web Astryx's MobileNavConfig): `isOpen` controls the drawer (the shell keeps no state of
 * its own then) and `onOpenChange` hears every change (a toggle, the scrim, Android back, a destination chosen). While
 * `isOpen` is true, Android back reports `onOpenChange(false)` and is consumed: update `isOpen`, or the drawer stays.
 * When the window widens past the mobile breakpoint with a controlled drawer open, `onOpenChange(false)` is reported.
 * `content` replaces the generated drawer; it owns its own closing (SideNavItems in it do not close it). `hasToggle`,
 * `breakpoint` and `defaultIsMobile` are accepted for parity and have no effect on React Native (no toggle is placed
 * automatically; the shell's mobile width is fixed).
 */
export interface AppShellMobileNavConfig {
  readonly hasToggle?: boolean;
  readonly isOpen?: boolean;
  readonly onOpenChange?: (isOpen: boolean) => void;
  readonly content?: React.ReactNode;
  readonly breakpoint?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'none';
  readonly defaultIsMobile?: boolean;
}

export type AppShellProps = Omit<AppShellCoreProps, 'mobileNav'> &
  RNBaseProps & {mobileNav?: false | AppShellMobileNavConfig | React.ReactNode};

function isPresent(node: React.ReactNode): boolean {
  return node !== undefined && node !== null && node !== false && node !== true;
}

/** Whether `mobileNav` is the config object (a plain object, not an element). */
function isMobileNavConfig(value: unknown): value is AppShellMobileNavConfig {
  return (
    typeof value === 'object' &&
    value !== null &&
    !React.isValidElement(value) &&
    !Array.isArray(value)
  );
}

function DrawerScrim({onClose}: {onClose: () => void}): React.JSX.Element {
  const s = useAppShellStyles();
  const strings = useStrings();
  const ref = React.useRef<HostInstance>(null);
  useTargetAudit(ref, {component: 'AppShell', part: 'drawer-scrim'});
  return (
    <Pressable
      ref={ref}
      style={s.drawer.scrim}
      accessibilityRole="button"
      accessibilityLabel={strings.close}
      onPress={onClose}
    />
  );
}

export function AppShell({
  children,
  contentPadding = 0,
  topNav,
  sideNav,
  mobileNav,
  banner,
  height = 'fill',
  variant = 'elevated',
  ...base
}: AppShellProps): React.JSX.Element {
  useInspectable('AppShell', base, variant);
  const s = useAppShellStyles();
  const a = useAstryx();
  const motion = useMotion();
  const {width} = useWindowDimensions();
  const owned = useIsSafeAreaOwned();
  const appInsets = useInsets();
  const insets = owned ? {top: 0, right: 0, bottom: 0, left: 0} : appInsets;
  const keyboard = useKeyboardHeight(!owned && height === 'fill');
  const isMobile = width < APP_SHELL_MOBILE_BREAKPOINT;
  const isDisabled = mobileNav === false;
  const config = isMobileNavConfig(mobileNav) ? mobileNav : null;
  const drawerNode: React.ReactNode = config
    ? config.content
    : (mobileNav as React.ReactNode);
  const customDrawer = isPresent(drawerNode);
  const hasMobileNav =
    isMobile && !isDisabled && (customDrawer || isPresent(sideNav));
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const isControlled = config?.isOpen !== undefined;
  const isOpen = isControlled ? config!.isOpen === true : uncontrolledOpen;
  const reportChange = React.useRef(config?.onOpenChange);
  reportChange.current = config?.onOpenChange;
  const controlled = React.useRef(isControlled);
  controlled.current = isControlled;
  const setOpen = React.useCallback((next: boolean) => {
    if (!controlled.current) {
      setUncontrolledOpen(next);
    }
    reportChange.current?.(next);
  }, []);
  React.useEffect(
    () => {
      if (hasMobileNav) {
        return;
      }
      setUncontrolledOpen(false);
      // A controlled drawer left open as the mobile nav goes away (a wider window) is reported closed, so it does not
      // reappear open when the window narrows again.
      if (controlled.current && config?.isOpen === true) {
        reportChange.current?.(false);
      }
      // Only the mobile nav's presence decides this.
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [hasMobileNav],
  );
  const context = React.useMemo<AppShellContextValue>(
    () => ({
      isMobile,
      hasMobileNav,
      isMobileNavOpen: hasMobileNav && isOpen,
      setMobileNavOpen: setOpen,
    }),
    [isMobile, hasMobileNav, isOpen, setOpen],
  );
  const start = a.isRTL ? insets.right : insets.left;
  const end = a.isRTL ? insets.left : insets.right;
  const hasHeader = isPresent(banner) || isPresent(topNav);
  const sideInline = isPresent(sideNav) && (!isMobile || isDisabled);
  // Core rounds the elevated content's corner only where both navs frame it on a wide window.
  const elevatedCorner =
    variant === 'elevated' &&
    isPresent(topNav) &&
    sideInline &&
    !isMobile &&
    s.elevatedCorner;
  // Core: only the header is inset at the top and sides; a shell with no header keeps no top inset. The end of the
  // content stays above the bottom inset, or above the keyboard while it is shown.
  const header = hasHeader ? (
    <View
      style={[
        s.nav[variant],
        variant === 'section' && s.headerDivider,
        {paddingTop: insets.top, paddingStart: start, paddingEnd: end},
      ]}>
      {banner}
      {topNav}
    </View>
  ) : null;
  const pad = spaceValue(a, contentPadding);
  const contentBox: ViewStyle = {
    padding: pad,
    paddingBottom: pad + Math.max(insets.bottom, keyboard),
  };
  const main =
    height === 'fill' ? (
      <ScrollView
        {...KEYBOARD_PERSIST_TAPS}
        style={[s.main, s.content[variant], elevatedCorner]}
        contentContainerStyle={[s.mainContent, contentBox]}>
        {textContent(children)}
      </ScrollView>
    ) : (
      <View style={[s.main, s.content[variant], elevatedCorner, contentBox]}>
        {textContent(children)}
      </View>
    );
  const body = (
    <View style={s.body[height]}>
      {sideInline && (
        <View
          style={[
            s.side,
            s.nav[variant],
            variant === 'section' && s.sideDivider,
          ]}>
          {sideNav}
        </View>
      )}
      {main}
    </View>
  );
  const close = React.useCallback(() => setOpen(false), [setOpen]);
  // Android back closes the open drawer first (the Modal hears it too; the registry covers a custom drawer as well).
  useBackHandler(() => {
    close();
    return true;
  }, hasMobileNav && isOpen);
  // A destination chosen in the generated drawer closes it (SideNavItem reads this).
  const drawerMode = React.useMemo<NavRenderMode>(
    () => ({mode: 'drawer', closeNav: close}),
    [close],
  );
  // A full-screen surface of its own: what it holds is not over a sheet's material (the context crosses portals).
  const drawerContent = (
    <OverMaterialContext.Provider value={false}>
      <View style={s.drawer.root}>
        <View
          style={[
            s.drawer.panel,
            s.nav[variant],
            {
              paddingTop: insets.top,
              paddingBottom: insets.bottom,
              paddingStart: start,
            },
          ]}
          accessibilityViewIsModal>
          <NavRenderModeContext.Provider value={drawerMode}>
            {sideNav}
          </NavRenderModeContext.Provider>
        </View>
        <DrawerScrim onClose={close} />
      </View>
    </OverMaterialContext.Provider>
  );
  // iOS: the library's window (the presentation host's over-full-screen presentation, internal/modalWindow), never React
  // Native's Modal, whose window can outlive its owner. Android: React Native's Modal, with the window's own assertive
  // announcement region.
  const drawerAnimation = motion.reduced ? 'none' : 'fade';
  const drawer =
    hasMobileNav && !customDrawer ? (
      isIOS() ? (
        <ModalWindow
          isPresented={isOpen}
          animation={drawerAnimation}
          onRequestClose={close}>
          {drawerContent}
        </ModalWindow>
      ) : (
        <Modal
          visible={isOpen}
          transparent
          animationType={drawerAnimation}
          onRequestClose={close}>
          <AnnounceWindow>{drawerContent}</AnnounceWindow>
        </Modal>
      )
    ) : null;
  const baseProps = baseTargetProps(base);
  const rootStyle = [s.root[height], s.nav[variant], baseProps.style];
  return (
    <AppShellContext.Provider value={context}>
      <SafeAreaOwnerContext.Provider value>
        {height === 'fill' ? (
          <View {...baseProps} style={rootStyle}>
            {header}
            {body}
          </View>
        ) : (
          <ScrollView
            {...KEYBOARD_PERSIST_TAPS}
            {...baseProps}
            style={rootStyle}
            stickyHeaderIndices={hasHeader ? [0] : undefined}>
            {header}
            {body}
          </ScrollView>
        )}
        {drawer}
        {hasMobileNav && customDrawer ? drawerNode : null}
      </SafeAreaOwnerContext.Provider>
    </AppShellContext.Provider>
  );
}
