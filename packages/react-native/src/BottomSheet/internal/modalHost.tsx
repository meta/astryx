// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/BottomSheet/internal/modalHost.tsx
 * @input Each drawn modal sheet's window content (scrim and panel), whether it is presented, and its close request
 * @output One React Native `Modal` on iOS that draws every presented drawn sheet of a tree, in presentation order
 * @position iOS only; used by the drawn sheet (BottomSheet.shared.tsx) when no native sheet host presents it. Android
 *   keeps one Modal per sheet (a Dialog each, which stack). The scope is the outermost AstryxProvider's (one per React
 *   root; nested providers share it), or a module-wide one with no provider.
 *
 * Why: React Native's iOS Modal presents from the view controller that holds it in the page, which is already
 * presenting the first sheet's Modal, so UIKit refuses a second sibling Modal: a sheet stacked over another, or a
 * replace handoff, left the scrim with no sheet (`drawn-replace-ios-nohost`). Here the first sheet to present hosts the
 * window: the others publish their content to it and it draws them all in one Modal, so React Native never presents
 * two. The host keeps the window while any sheet is presented (it stays the host after it closes, while it is
 * mounted); if it unmounts first, the next presented sheet takes over (a new window).
 * Each sheet's content renders at the host's place in the tree. The drawn sheet carries its own theme context with it
 * (AstryxContext: a nested AstryxProvider, Theme or MediaTheme); other contexts (navigation, an app's own providers) are
 * the host's, so a sheet stacked from under a different screen or app provider reads the host's; sheets of one flow
 * share theirs.
 * Window scopes (`SheetModalWindowScope`): content that itself renders in a shared window — a navigator's drawn modal
 * route — opens a scope of its own, so the sheets opened inside it draw their window at that place (inside the
 * providers there), nested in the outer window rather than published to it. Z-order on this path: a sheet of the outer
 * scope opened while a nested window is up (a root-level sheet over a modal route's sheet) draws in the outer window, so
 * which of the two shows on top is the platform's order of the two windows, not the order the sheets opened in (the
 * preview engine's simulation draws the outer one above; no device evidence yet). Sibling windows have no such case.
 *
 * Sibling windows: where the platform provides them (`modalWindowView()`: iOS with the native modal host, which presents
 * from the top of the presentation stack), none of the above applies — each sheet draws its own window at its own place
 * in the tree, so it keeps its own providers wherever it was opened (another tab's branch, a modal route), and windows
 * stack in presentation order. The shared window remains the path on Android, web and older binaries (an older iOS binary
 * says so once in development when a second sheet joins a window).
 */
import React from 'react';
import {Modal, StyleSheet, View} from 'react-native';
import {lacksModalHost, modalWindowView} from '../../../platform/src/host';
import {
  HeaderPlacementContext,
  HeaderScreenContext,
} from '../../AppHeader/internal/screenBar';

interface Entry {
  readonly key: string;
  readonly element: React.ReactNode;
  readonly onRequestClose: () => void;
  readonly update: () => void;
}

interface Scope {
  host: string | null;
  /** Re-renders the host (its own publications never call it). */
  hostRender: (() => void) | null;
  entries: readonly Entry[];
}

const newScope = (): Scope => ({host: null, hostRender: null, entries: []});
const moduleScope = newScope();
const SheetModalScopeContext = React.createContext<Scope | null>(null);

/** One scope per React root: the outermost provider makes it, nested ones pass it on. */
export function SheetModalScope({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const parent = React.useContext(SheetModalScopeContext);
  const [own] = React.useState(newScope);
  return (
    <SheetModalScopeContext.Provider value={parent ?? own}>
      {children}
    </SheetModalScopeContext.Provider>
  );
}

/**
 * A scope of its own, whatever is above it: sheets opened inside it share a window drawn at their own place in the
 * tree (so they keep the providers there) instead of publishing to an outer host. For content that itself renders in
 * a shared window — a navigator's drawn modal route — whose own sheets must keep the providers inside that content.
 * The inner window is nested in the outer one (a Modal inside a Modal's content), never its sibling.
 */
export function SheetModalWindowScope({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [own] = React.useState(newScope);
  return (
    <SheetModalScopeContext.Provider value={own}>
      {children}
    </SheetModalScopeContext.Provider>
  );
}

/** For tests: forget the module-wide scope's host and entries. */
export function resetSheetModalForTesting(): void {
  Object.assign(moduleScope, newScope());
}

let warnedShared = false;

type SheetModalProps = {
  sheetKey: string;
  isPresented: boolean;
  onRequestClose: () => void;
  /** Close regardless of purpose (the owner's onOpenChange(false)): the system took the sibling window away. */
  onForcedClose?: () => void;
  /** The sibling window is gone (its native dismissal finished); the shared window does not report one per sheet. */
  onWindowGone?: () => void;
  children: React.ReactNode;
};

export function SharedSheetModal(
  props: SheetModalProps,
): React.JSX.Element | null {
  // Read once per mount: the binary does not change while the app runs (tests swap it between mounts).
  const [Window] = React.useState(modalWindowView);
  // An AppHeader in the sheet is the sheet's own (it draws in place), never the presenting screen's bar.
  const children = (
    <HeaderScreenContext.Provider value={null}>
      <HeaderPlacementContext.Provider value="inline">
        {props.children}
      </HeaderPlacementContext.Provider>
    </HeaderScreenContext.Provider>
  );
  if (Window !== null) {
    return (
      <Window
        visible={props.isPresented}
        onRequestClose={props.onRequestClose}
        {...(props.onForcedClose
          ? {onSystemDismiss: props.onForcedClose}
          : null)}
        {...(props.onWindowGone ? {onDismiss: props.onWindowGone} : null)}>
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {children}
        </View>
      </Window>
    );
  }
  return (
    <OneWindowSheetModal
      sheetKey={props.sheetKey}
      isPresented={props.isPresented}
      onRequestClose={props.onRequestClose}>
      {children}
    </OneWindowSheetModal>
  );
}

function OneWindowSheetModal({
  sheetKey,
  isPresented,
  onRequestClose,
  children,
}: Omit<
  SheetModalProps,
  'onForcedClose' | 'onWindowGone'
>): React.JSX.Element | null {
  const scope = React.useContext(SheetModalScopeContext) ?? moduleScope;
  const [, force] = React.useReducer((count: number) => count + 1, 0);
  // Publish this render's content while presented; a sheet that becomes the host re-renders to draw the window.
  React.useLayoutEffect(() => {
    const index = scope.entries.findIndex(entry => entry.key === sheetKey);
    if (isPresented) {
      const entry: Entry = {
        key: sheetKey,
        element: children,
        onRequestClose,
        update: force,
      };
      scope.entries =
        index < 0
          ? [...scope.entries, entry]
          : scope.entries.map(current =>
              current.key === sheetKey ? entry : current,
            );
      if (scope.host === null) {
        scope.host = sheetKey;
        scope.hostRender = force;
        force();
        return;
      }
      if (index < 0 && __DEV__ && !warnedShared && lacksModalHost()) {
        warnedShared = true;
        console.warn(
          "BottomSheet: this app binary has no sibling sheet windows (the platform's modal host), so drawn sheets share one window and a sheet opened while another is up renders at the first sheet's place in the tree (its providers). Rebuild the app with the current platform to give each sheet its own window.",
        );
      }
    } else if (index >= 0) {
      scope.entries = scope.entries.filter(entry => entry.key !== sheetKey);
    } else {
      return;
    }
    if (scope.host !== sheetKey) {
      scope.hostRender?.();
    }
  });
  // The host lets go once nothing is presented (its window has closed).
  React.useLayoutEffect(() => {
    if (scope.host === sheetKey && scope.entries.length === 0 && !isPresented) {
      scope.host = null;
      scope.hostRender = null;
    }
  });
  // On unmount: leave; a host hands the window to the next presented sheet.
  React.useLayoutEffect(
    () => () => {
      scope.entries = scope.entries.filter(entry => entry.key !== sheetKey);
      if (scope.host !== sheetKey) {
        scope.hostRender?.();
        return;
      }
      const next = scope.entries[0];
      scope.host = next?.key ?? null;
      scope.hostRender = next?.update ?? null;
      next?.update();
    },
    [scope, sheetKey],
  );
  if (scope.host !== sheetKey) {
    return null;
  }
  // The host draws its own content from this render (its published copy is one render old), the others' as published.
  const others = scope.entries.filter(entry => entry.key !== sheetKey);
  const ownIndex = scope.entries.findIndex(entry => entry.key === sheetKey);
  const own = {key: sheetKey, element: children, onRequestClose};
  const list = isPresented
    ? ownIndex < 0
      ? [...others, own]
      : scope.entries.map(entry => (entry.key === sheetKey ? own : entry))
    : others;
  const top = list[list.length - 1];
  return (
    <Modal
      visible={list.length > 0}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => top?.onRequestClose()}>
      {list.map(entry => (
        <View
          key={entry.key}
          style={StyleSheet.absoluteFill}
          pointerEvents="box-none">
          {entry.element}
        </View>
      ))}
    </Modal>
  );
}
