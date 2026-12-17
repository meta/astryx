// Copyright (c) Meta Platforms, Inc. and affiliates.

// Added here: a nonmodal detent sheet that lives inside
// a screen, below the header and over the content, at peek / half / full. Core BottomSheet is a presented surface (open
// state, purpose-controlled dismissal, a dialog role, a scrim or a layer above the route); this one is never presented,
// never dismissed and is not a dialog, so it is its own component rather than a BottomSheet mode. It keeps
// BottomSheet's names where they mean the same: `label`, `children`, `header`, `height`, `snapPoints`, `detentIndex`,
// `onDetentChange` (stops counted tallest first, as BottomSheet's). `onRestingHeightChange` is this addition's own.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: InlineSheetHandle (`scrollTo` on the body, which is the sheet's own scroll view: an app scrolls a row
// it highlighted into view)
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** InlineSheet core contract: shared by iOS and Android. */
export interface InlineSheetCoreProps extends AstryxSharedBaseProps {
  /** The sheet's name: screen readers hear it with the height control ("Places, Sheet height"). */
  label: string;
  /** The scrolling body. It scrolls only at the full stop; below it a vertical drag moves the sheet. */
  children?: React.ReactNode;
  /** Pinned above the body, under the grabber (a search field, a title row): it never scrolls, a vertical drag on it moves the sheet, and the lowest stop grows to show all of it. */
  header?: React.ReactNode;
  /** The full stop as a share of the sheet's container (BottomSheet's named budgets): `capped` 62 %, `tall` 92 %. */
  height?: 'capped' | 'tall';
  /** The lower stops as fractions of the container's height in (0, 1] (BottomSheet `snapPoints`), e.g. [0.14, 0.5]. */
  snapPoints?: ReadonlyArray<number>;
  /** The resting stop as an index into the stops tallest first (BottomSheet `detentIndex`): 0 the full height. Unset: uncontrolled, resting first at the stop nearest the first snap point. */
  detentIndex?: number;
  /** Called with the stop the person chose (a drag, a grabber tap or a screen reader's adjust), tallest first. Not called for a change made through `detentIndex`. A controlling app takes (or refuses) the stop synchronously here: a `detentIndex` still unchanged after this call sends the sheet back to it. */
  onDetentChange?: (detentIndex: number) => void;
  /** Called with the sheet's resting visible height (its float inset included) whenever it changes: an app keeps a floating control (a locate button) above it. */
  onRestingHeightChange?: (height: number) => void;
}

export const INLINE_SHEET_CONTRACT: ContractData = {
  name: 'InlineSheet',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    children: {kind: 'content', required: false},
    header: {kind: 'content', required: false},
    height: {
      kind: 'enum',
      required: false,
      values: ['capped', 'tall'],
      default: 'tall',
    },
    snapPoints: {kind: 'array', required: false},
    detentIndex: {kind: 'number', required: false},
    onDetentChange: {kind: 'fn', required: false},
    onRestingHeightChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
