// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The platform's presentation host (UIKit sheets and popovers) under the library's `PresentationHostProvider`. */
import React from 'react';
import {nativePresentationHost} from '../../../platform/src/presentation/NativePresentationHost';
import {PresentationHostProvider} from '../presentationHost';

export function NativePresentationProvider({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <PresentationHostProvider host={nativePresentationHost}>
      {children}
    </PresentationHostProvider>
  );
}
