// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';

export interface HostControlFrame {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface HostControl {
  /** The control's resting frame (window coordinates) with a bottom accessory resting at `accessoryTop` (null: none). */
  frameAbove(accessoryTop: number | null): HostControlFrame | null;
  /** Calls `listener` when the control comes to rest somewhere new (the person dragged it); returns the unsubscribe. */
  subscribe?(listener: () => void): () => void;
}

export const HostControlContext = React.createContext<HostControl | null>(null);

/** The host's floating control, or null when the app runs without one. */
export function useHostControl(): HostControl | null {
  return React.useContext(HostControlContext);
}
