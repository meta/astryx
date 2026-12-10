// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/ButtonGroup/ButtonGroup.doc.mjs by A §1.2
// Core has no bar button group. A run of bar buttons (the bar item
// data: buttons, menus, spacers) drawn as iOS 26 groups them: neighbours share one glass capsule, a prominent or
// unshared item keeps its own glass, a spacer splits the run. Android draws Material 3's top app bar actions. Core
// ButtonGroup's vocabulary names the parts (a group of buttons).
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {
  BarButtonDrawnSize,
  BarButtonItem,
} from '../BarButton/BarButton.contract';

/** BarButtonGroup core contract: shared by iOS and Android. */
export interface BarButtonGroupCoreProps extends AstryxSharedBaseProps {
  /** The items, in order on screen (the same data a system bar's `headerLeftItems` / `headerRightItems` take). */
  items: BarButtonItem[];
  /** Every button's drawing inside its 44 pt target (BarButton `drawnSize`). Default `regular`. */
  drawnSize?: BarButtonDrawnSize;
}

export const BAR_BUTTON_GROUP_CONTRACT: ContractData = {
  name: 'BarButtonGroup',
  baseTarget: 'root',
  core: {
    items: {kind: 'array', required: true},
    drawnSize: {
      kind: 'enum',
      required: false,
      values: ['regular', 'compact'],
      default: 'regular',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
