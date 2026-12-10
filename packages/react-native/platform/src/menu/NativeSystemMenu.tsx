// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform package's system menu host for the library's `SystemMenuProvider` seam. On iOS, where the native
 * component is linked, `NativeSystemMenu` renders `AstryxSystemMenu` (ios/menu/AstryxSystemMenu.mm), which attaches a
 * UIKit UIMenu to the wrapped trigger: as its primary action (`trigger: 'tap'`, a pull-down button) or on a long press
 * (`'longPress'`, a context menu with the system preview). Everywhere else — Android (no native code: the library's
 * drawn Material-style menu is used), web, Jest, an app that did not link the pod — `isAvailable()` is false, so the
 * library keeps its drawn menus; rendered anyway, the component is a plain View that answers `present()` with
 * `onUnavailable({reason: 'no-native-view'})`.
 *
 * Usage: `<SystemMenuProvider host={nativeSystemMenu}>` (the library's provider). `createNativeSystemMenu({symbols})`
 * adds SF Symbol names for app icons (namespaced names such as `app:trash`); the 29 built-in names already have symbols.
 * Simulator evidence only (see the README); not a device or support claim.
 */
import React from 'react';
import {Platform, View, useWindowDimensions} from 'react-native';
import type {
  SystemMenuHandle,
  SystemMenuHost,
  SystemMenuProps,
  SystemMenuUnavailableReason,
} from './types';
import {AstryxPlatform} from '../platform';
import {AstryxPlatformInfo} from '../platformInfo/platformInfo';
import {isProjectRuntime} from '../updates/runtime';
import NativeAstryxSystemMenu, {
  Commands,
} from '../specs/AstryxSystemMenuNativeComponent';
import {toNativeMenu} from './toNative';

export const SYSTEM_MENU_COMPONENT_NAME = 'AstryxSystemMenu';

/** Whether the native system menu is registered (iOS with the pod linked). Read once. @platform ios */
export function isSystemMenuAvailable(): boolean {
  return (
    Platform.OS === 'ios' &&
    AstryxPlatform.isRegistered(SYSTEM_MENU_COMPONENT_NAME)
  );
}

/** The native view's revision that shows a custom preview card (`systemMenu.preview`). */
export const SYSTEM_MENU_PREVIEW_REVISION = 2;
/** The nativeID the native view finds the preview root by (ios/menu/AstryxSystemMenu.mm). */
export const SYSTEM_MENU_PREVIEW_NATIVE_ID = 'astryxSystemMenuPreview';
/** The preview card's clamp, as the native view applies it: width at most the window's less 32, height at most 0.6 of it. */
const PREVIEW_HORIZONTAL_INSET = 32;
const PREVIEW_MAX_HEIGHT_FRACTION = 0.6;
/** Off screen: laid out at the card's width, never drawn in place. */
const PREVIEW_OFFSET = -10000;

/**
 * Whether this binary's system menu shows a custom preview card here (iOS, revision 2, the app's own runtime). A
 * Preview project's runtime never gets one: its card would be presented above the host's chrome (native ignores it
 * there too). @platform ios
 */
export function isSystemMenuPreviewAvailable(): boolean {
  return (
    !isProjectRuntime() &&
    isSystemMenuAvailable() &&
    AstryxPlatformInfo.hasComponentRevision(
      SYSTEM_MENU_COMPONENT_NAME,
      SYSTEM_MENU_PREVIEW_REVISION,
    )
  );
}

/**
 * The off-screen root the native view moves into its preview controller while the menu is open. It must stay a direct
 * child of the native view (rendered last, after the trigger): the native view finds only its own children.
 */
function PreviewRoot({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const window = useWindowDimensions();
  return (
    <View
      nativeID={SYSTEM_MENU_PREVIEW_NATIVE_ID}
      collapsable={false}
      // The card takes the tap (it dismisses the menu); the native view keeps this root out of the area's elements.
      // As wide as the card can be (an absolute child without a width took the area's width: a 120 pt card on device),
      // as tall as its content up to the clamp.
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: PREVIEW_OFFSET,
        top: 0,
        width: Math.max(0, window.width - PREVIEW_HORIZONTAL_INSET),
        maxHeight: window.height * PREVIEW_MAX_HEIGHT_FRACTION,
      }}>
      {children}
    </View>
  );
}

/** @deprecated Use `isSystemMenuAvailable()`. Removed in 0.2.0. */
export const isNativeSystemMenuAvailable = isSystemMenuAvailable;

type Symbols = Readonly<Record<string, string>> | undefined;

/**
 * Which native system menus are open right now, across every host this package makes (`nativeSystemMenu` and each
 * `createNativeSystemMenu`): a host-level signal. UIKit draws a context menu's dimmed backdrop under a full-screen
 * route's own views, so a host control floating above the app (the doc site's Showcase toolbar button) reads this to
 * step aside while a menu is up, whichever menu host the app installed; the app does nothing. One JS runtime only.
 */
const openMenus = new Set<object>();
const menuListeners = new Set<() => void>();
let anyMenuOpen = false;

function setMenuOpen(token: object, isOpen: boolean): void {
  if (isOpen) openMenus.add(token);
  else openMenus.delete(token);
  const next = openMenus.size > 0;
  if (next === anyMenuOpen) return;
  anyMenuOpen = next;
  for (const listener of menuListeners) listener();
}

function subscribeMenus(listener: () => void): () => void {
  menuListeners.add(listener);
  return () => menuListeners.delete(listener);
}

/** Whether any native system menu from this package is open (false where the native menu is unavailable). */
export function isAnySystemMenuOpen(): boolean {
  return anyMenuOpen;
}

/** Re-renders when a native system menu opens or the last one closes. */
export function useAnySystemMenuOpen(): boolean {
  return React.useSyncExternalStore(
    subscribeMenus,
    isAnySystemMenuOpen,
    isAnySystemMenuOpen,
  );
}

/** Test seam: report a menu open or closed as the native view's event would. */
export function setSystemMenuOpenForTesting(
  token: object,
  isOpen: boolean,
): void {
  setMenuOpen(token, isOpen);
}

const UNAVAILABLE_REASONS: ReadonlySet<string> =
  new Set<SystemMenuUnavailableReason>([
    'os',
    'disabled',
    'not-shown',
    'no-native-view',
  ]);
/** The native view's `reason` token as the public reason; an unknown token is `error`. */
const unavailableReasonOf = (reason: string): SystemMenuUnavailableReason =>
  UNAVAILABLE_REASONS.has(reason)
    ? (reason as SystemMenuUnavailableReason)
    : 'error';

function SystemMenuView({
  menu,
  trigger,
  isDisabled = false,
  onSelect,
  onOpenChange,
  onUnavailable,
  style,
  testID,
  ref,
  children,
  preview,
  previewColorScheme,
  symbols,
}: SystemMenuProps & {symbols: Symbols}): React.JSX.Element {
  const json = React.useMemo(
    () => JSON.stringify(toNativeMenu(menu, symbols)),
    [menu, symbols],
  );
  const nativeRef = React.useRef<React.ComponentRef<
    typeof NativeAstryxSystemMenu
  > | null>(null);
  const isNative = isSystemMenuAvailable();
  // Revision 2: a long-press menu's own preview card (an older binary would lay the off-screen root out for nothing).
  const hasPreview =
    isNative &&
    trigger === 'longPress' &&
    preview !== undefined &&
    preview !== null &&
    preview !== false &&
    isSystemMenuPreviewAvailable();
  const unavailable = React.useRef(onUnavailable);
  unavailable.current = onUnavailable;
  // This menu's entry in the open set (withdrawn if it unmounts while open).
  const [token] = React.useState(() => ({}));
  React.useEffect(() => () => setMenuOpen(token, false), [token]);
  React.useImperativeHandle(
    ref,
    (): SystemMenuHandle => ({
      present: () => {
        if (isNative && nativeRef.current)
          Commands.presentMenu(nativeRef.current);
        else unavailable.current?.({reason: 'no-native-view'});
      },
      dismiss: () => {
        if (isNative && nativeRef.current)
          Commands.dismissMenu(nativeRef.current);
      },
    }),
    [isNative],
  );
  if (!isNative) {
    return (
      <View style={style} {...(testID !== undefined ? {testID} : null)}>
        {children}
      </View>
    );
  }
  return (
    <NativeAstryxSystemMenu
      ref={nativeRef}
      style={style}
      {...(testID !== undefined ? {testID} : null)}
      menu={json}
      trigger={trigger}
      menuDisabled={isDisabled}
      {...(hasPreview
        ? {hasPreview: true, colorScheme: previewColorScheme ?? 'system'}
        : null)}
      // One object per event (principle 9); `onUnavailable` carries the spec's reason.
      onMenuSelect={event => onSelect({id: event.nativeEvent.id})}
      onMenuOpenChange={event => {
        setMenuOpen(token, event.nativeEvent.isOpen);
        onOpenChange?.({isOpen: event.nativeEvent.isOpen});
      }}
      onMenuUnavailable={event =>
        onUnavailable?.({reason: unavailableReasonOf(event.nativeEvent.reason)})
      }>
      {children}
      {hasPreview ? <PreviewRoot>{preview}</PreviewRoot> : null}
    </NativeAstryxSystemMenu>
  );
}

/** The system menu component with the built-in symbol table only. */
export function NativeSystemMenu(props: SystemMenuProps): React.JSX.Element {
  return <SystemMenuView {...props} symbols={undefined} />;
}

/** A host whose component also maps app icon names to SF Symbols. */
export function createNativeSystemMenu({
  symbols,
}: {symbols?: Readonly<Record<string, string>>} = {}): SystemMenuHost {
  if (symbols === undefined) return nativeSystemMenu;
  const component = (props: SystemMenuProps) => (
    <SystemMenuView {...props} symbols={symbols} />
  );
  return {isAvailable: isSystemMenuAvailable, version: () => null, component};
}

/** The platform package's system menu host: `<SystemMenuProvider host={nativeSystemMenu}>` (a Fabric view: `version()` is null). */
export const nativeSystemMenu: SystemMenuHost = {
  isAvailable: isSystemMenuAvailable,
  version: () => null,
  component: NativeSystemMenu,
};
