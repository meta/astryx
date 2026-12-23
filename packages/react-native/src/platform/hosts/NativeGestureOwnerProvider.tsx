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
import type {GestureOwnerStrategy} from '../../../platform/src/host';
import {GestureOwnerViewProvider} from '../gestureOwnerView';
import {reportUnknownProps} from '../../../platform/src/warnings';

export interface NativeGestureOwnerProviderProps {
  children?: React.ReactNode;
}

export function NativeGestureOwnerProvider(
  props: NativeGestureOwnerProviderProps,
): React.JSX.Element {
  if (__DEV__) {
    reportUnknownProps('NativeGestureOwnerProvider', props);
  }
  const {children} = props;
  let owner = (
    <GestureOwnerViewProvider component={GestureOwnerView}>
      <GestureRootView>{children}</GestureRootView>
    </GestureOwnerViewProvider>
  );
  return owner;
}
