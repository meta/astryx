// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The platform's native swipe row in this subtree, or null (platform off, no controls package, or its view is not registered here). */
import React from 'react';
import type {NativeSwipeRowProps} from '../../../platform/src/index';
import {usePlatformEnabled} from '../capabilities/context';
import {nativeSwipeRowView} from './native';

export function useNativeSwipeRow(): React.ComponentType<NativeSwipeRowProps> | null {
  const isPlatformEnabled = usePlatformEnabled();
  return React.useMemo(
    () => (isPlatformEnabled ? nativeSwipeRowView() : null),
    [isPlatformEnabled],
  );
}
