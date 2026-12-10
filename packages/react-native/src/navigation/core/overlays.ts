// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Pageless overlays. Routes are pages: in the tree, linkable, restorable. Sheets, dialogs, menus and
 * popovers opened imperatively are overlays owned by the page that opened them: `useOverlayOwner().attach(dismiss)`
 * registers one, and the router calls `dismiss` when that page is popped, replaced or reset away. Overlays are never
 * in the state tree, persisted or linked.
 */
import {useContext, useMemo} from 'react';
import {RootContext, RouteContext} from './contexts';

export type OverlayOwner = {
  /** The owning page's route key (undefined outside a screen: nothing auto-dismisses). */
  pageKey: string | undefined;
  /** Registers an open overlay; returns the detach function to call when it closes on its own. */
  attach(dismiss: () => void): () => void;
};

export function useOverlayOwner(): OverlayOwner {
  const root = useContext(RootContext);
  const route = useContext(RouteContext);
  const pageKey = route?.key;
  return useMemo(
    () => ({
      pageKey,
      attach: (dismiss: () => void) =>
        root && pageKey !== undefined
          ? root.store.attachOverlay(pageKey, dismiss)
          : () => {},
    }),
    [root, pageKey],
  );
}
