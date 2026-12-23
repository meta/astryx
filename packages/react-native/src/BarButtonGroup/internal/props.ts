// Copyright (c) Meta Platforms, Inc. and affiliates.

// BarButtonGroup's props, which the library's own components draw with.
import type {AstryxSharedBaseProps} from '../../contract/base';
import type {
  BarButtonDrawnSize,
  BarButtonItem,
} from '../../BarButton/internal/props';

/** BarButtonGroup core contract: shared by iOS and Android. */
export interface BarButtonGroupCoreProps extends AstryxSharedBaseProps {
  /** The items, in order on screen (the same data a system bar's `headerLeftItems` / `headerRightItems` take). */
  items: BarButtonItem[];
  /** Every button's drawing inside its 44 pt target (BarButton `drawnSize`). Default `regular`. */
  drawnSize?: BarButtonDrawnSize;
}
