// Copyright (c) Meta Platforms, Inc. and affiliates.

// DockedBar's props, which the library's own components draw with.
import type * as React from 'react';
import type {AstryxSharedBaseProps} from '../../contract/base';

/** DockedBar core contract: shared by iOS and Android. */
export interface DockedBarCoreProps extends AstryxSharedBaseProps {
  /** The bar's content (a mini player's artwork, title and transport buttons). */
  children: React.ReactNode;
  /** The region's name for screen readers (core Toolbar `label`). */
  label: string;
  /** `floating`: drawn by the library (iOS: an inset bar on the surface material with the medium shadow; Android: Material 3's full-width band on the surface fill). `regular` / `inline`: inside the system tab accessory (iOS 26), which draws the glass, so the bar draws only its content; `inline` is the compact row beside a minimized tab bar. */
  placement?: 'floating' | 'regular' | 'inline';
  /** Called with the bar's height whenever it changes (the navigation tier turns it into scroll and toast clearance). */
  onHeightChange?: (height: number) => void;
}
