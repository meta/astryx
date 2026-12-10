// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/ToggleButton/ToggleButtonGroup.doc.mjs by A §1.2
// PORTED from core ToggleButtonGroup (a group of members with values, single or multiple selection): `children`,
// `label`, `type`, `value`, `onChange`, `size` and `isDisabled` keep its names and defaults; `value`/`onChange` use the
// selected values as a list in both modes, as this library's ToggleButtonGroup does (single holds zero or one).
// Core's `orientation` is not offered (chips flow in reading order). Added here: `value` and
// `onChange` are optional (without them the members are plain assist or suggestion chips), and `layout` adds a
// horizontally scrolling row.
// web-only, not offered here: xstyle (web styling input), data-testid (web test selector; native platforms use the base id)
// diverges from upstream: none (no upstream contract)
// type overrides: value (`string | null | string[]` → `string[]`), onChange (`(value: string[]) => void`)
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/**
 * ChipGroup core contract: shared by iOS and Android.
 * @deprecated Use TokenGroupCoreProps. Removed in 0.2.0.
 */
export interface ChipGroupCoreProps extends AstryxSharedBaseProps {
  /** Chip children; give each a `value` when the group selects (core ToggleButtonGroup). */
  children: React.ReactNode;
  /** Accessible label for the group (core ToggleButtonGroup). */
  label: string;
  /** When the back gesture may begin on a drag that starts on a scrolling row (`layout="scroll"`). 'atLeadingEdge' (the default): only once it shows its first chip; until then the drag scrolls. 'always': a drag toward the back direction goes back from any position; the other way still scrolls. 'never': the row keeps every horizontal drag. Under every value the leading screen-edge strip still goes back on iOS. */
  backGesture?: 'always' | 'atLeadingEdge' | 'never';
  /** Deprecated: use backGesture (true = 'always'; removed in 0.2.0). A scrolling row owns a horizontal drag it can still scroll; at its leading edge the drag already goes back. True gave every horizontal drag on it to the back gestures. Default false. */
  isBackSwipeAllowed?: boolean;
  /** Selection mode: one chip at a time, or many (core ToggleButtonGroup). */
  type?: 'single' | 'multiple';
  /** The selected chips' values (single: zero or one). With onChange, members are filter chips. */
  value?: ReadonlyArray<string>;
  /** Called with the new selected values. */
  onChange?: (value: ReadonlyArray<string>) => void;
  /** Default size for chips in the group; a chip's own size wins (core ToggleButtonGroup). */
  size?: 'sm' | 'md' | 'lg';
  /** Whether every chip in the group is disabled (core ToggleButtonGroup). */
  isDisabled?: boolean;
  /** Wrap onto more lines, or one horizontally scrolling row. */
  layout?: 'wrap' | 'scroll';
}

/** @deprecated Replaced by TokenGroup. Removed in 0.2.0. */
export const CHIP_GROUP_CONTRACT: ContractData = {
  name: 'ChipGroup',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    label: {kind: 'string', required: true},
    type: {
      kind: 'enum',
      required: false,
      values: ['single', 'multiple'],
      default: 'single',
    },
    value: {kind: 'array', required: false},
    onChange: {kind: 'fn', required: false},
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    layout: {
      kind: 'enum',
      required: false,
      values: ['wrap', 'scroll'],
      default: 'wrap',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'data-testid'],
  divergesFromUpstream: [],
  typeOverrides: ['value', 'onChange'],
};
