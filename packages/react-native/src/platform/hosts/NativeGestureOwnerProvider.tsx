// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform's gesture owner under the library's seam: `GestureOwnerView` becomes the owner frame every library
 * drag draws itself in (`useOwnerViewComponent`), inside the platform's `GestureRootView` (iOS: the root that lets a
 * library drag win over the content pop). Where the native views are absent they are plain Views, so this provider
 * is safe everywhere (Jest, web, an app without the pod).
 */
import React from 'react';
import {GestureOwnerView} from '../../../platform/src/GestureOwnerView';
import {GestureRootView} from '../../../platform/src/GestureRootView';
import {GestureOwnerStrategyContext} from '../../../platform/src/GestureOwnerView';
import type {GestureOwnerStrategy} from '../../../platform/src/host';
import {GestureOwnerViewProvider} from '../gestureOwnerView';

export interface NativeGestureOwnerProviderProps {
  /**
   * @deprecated Ignored: native code always makes the pop recognizers wait through the delegate (a fixed failure
   * requirement on a pop recognizer cannot be undone). Removed in 0.2.0.
   */
  strategy?: GestureOwnerStrategy;
  children?: React.ReactNode;
}

export function NativeGestureOwnerProvider({
  strategy,
  children,
}: NativeGestureOwnerProviderProps): React.JSX.Element {
  const owner = (
    <GestureOwnerViewProvider component={GestureOwnerView}>
      <GestureRootView>{children}</GestureRootView>
    </GestureOwnerViewProvider>
  );
  return strategy === undefined ? (
    owner
  ) : (
    <GestureOwnerStrategyContext.Provider value={strategy}>
      {owner}
    </GestureOwnerStrategyContext.Provider>
  );
}
