// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Presentation host: the hook point by which a native host presents an Astryx surface's content in a platform
 * container — UIKit's own sheet today (iOS, the platform package); popovers, dialogs, alerts and an overlay window are
 * reserved kinds — instead of the surface this library draws.
 *
 * The library stays dependency-free: a presented component (BottomSheet today) asks `usePresentationHost()` for a
 * host and, when one is provided and `host.supports(kind)` (the native component is linked on this platform and builds
 * that kind), renders its content through `host.component`; otherwise it draws its own surface. A native package
 * (outside this library) provides one through `PresentationHostProvider`. `presentation` on the component chooses:
 * `auto` (default) native when supported, `native` the same (a development warning when not), `drawn` always drawn.
 *
 * The host owns the container — presentation, motion, grabber, corner radius, material, dimming, the system dismissal
 * gesture, keyboard avoidance — in the platform's own appearance (no theme panel colour is
 * painted on the container; Astryx themes the content). The component owns the content: its theme, name, Close and
 * escape. Sheet heights are visible heights in dp from the screen's bottom edge, tallest first.
 * Render-model facts only; what a native host does on a device is the host's evidence.
 */
import React from 'react';
import type {
  PresentationKind,
  PresentationChoice,
  PresentationHost,
} from '../../platform/src/index';

export const PresentationHostContext =
  React.createContext<PresentationHost | null>(null);
PresentationHostContext.displayName = 'AstryxPresentationHostContext';

/** Provides a native presentation host to its subtree (presented components use it where it supports their kind). */
export function PresentationHostProvider({
  host,
  children,
}: {
  host: PresentationHost | null;
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <PresentationHostContext.Provider value={host}>
      {children}
    </PresentationHostContext.Provider>
  );
}

/** The provided presentation host, or null outside every provider. */
export function usePresentationHost(): PresentationHost | null {
  return React.useContext(PresentationHostContext);
}

/** `auto` and `native` → native when the host supports the kind, else drawn; `drawn` → drawn. */
export function selectPresentation(
  choice: PresentationChoice,
  kind: PresentationKind,
  host: PresentationHost | null,
): 'native' | 'drawn' {
  if (choice === 'drawn' || host === null) {
    return 'drawn';
  }
  return host.supports(kind) ? 'native' : 'drawn';
}

// The platform layer's declarations: the names stay exported here for one build.
export type {
  PresentationKind,
  PresentationChoice,
  DismissReason,
  SheetOptions,
  PresentationHostProps,
  PresentationHost,
} from '../../platform/src/index';
