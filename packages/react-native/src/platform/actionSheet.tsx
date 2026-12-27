// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Action sheet seam (LIBRARY ADDITION, gap wave 4): the hook point by which a native host shows ActionSheet's choices
 * as the platform's own action sheet — UIKit's `UIAlertController` in the `.actionSheet` style (iOS, the platform
 * package) — instead of the sheet this library draws. Items are words only, which is exactly what the system sheet
 * takes (docs/research/native-overlays-2026-11-05.md §4: "Action sheet → system").
 *
 * As with the system menu seam, the library stays dependency-free: ActionSheet asks `useActionSheetHost()` for a host
 * and, when one is provided and available here, calls `show()`; otherwise it draws its own surface. Hosts report the
 * chosen action's index, or `null` when the sheet was cancelled (the Cancel button, a tap outside on iPad).
 * Render-model facts only; what the native host shows is the host's evidence.
 */
import React from 'react';
import type {ActionSheetHost} from '../../platform/src/index';

export const ActionSheetHostContext =
  React.createContext<ActionSheetHost | null>(null);
ActionSheetHostContext.displayName = 'AstryxActionSheetHostContext';

/** The action sheet host for this subtree when it can run here, else `null` (ActionSheet draws). */
export function useActionSheetHost(): ActionSheetHost | null {
  const host = React.useContext(ActionSheetHostContext);
  return host && host.isAvailable() ? host : null;
}

/** Provides an action sheet host (the platform package's `nativeActionSheet`, or another) to its subtree; `null` turns it off. */
export function ActionSheetProvider({
  host,
  children,
}: {
  host: ActionSheetHost | null;
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <ActionSheetHostContext.Provider value={host}>
      {children}
    </ActionSheetHostContext.Provider>
  );
}

// The platform layer's declarations: the names stay exported here for one build.
export type {
  ActionSheetDescription,
  ActionSheetHost,
} from '../../platform/src/index';
