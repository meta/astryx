// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {HeaderScreenContext} from '../AppHeader/internal/screenBar';

/**
 * A frame that draws its Headers in place: an AppHeader inside never becomes the bar of the stack screen showing the frame
 * (an example stage on a docs page, a preview of a screen). Adds no view.
 */
export function HeaderFrame({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <HeaderScreenContext.Provider value={null}>
      {children}
    </HeaderScreenContext.Provider>
  );
}
