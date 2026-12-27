// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Icon/Icon.doc.mjs by A §1.2
// Added here: paths and shapes drawn natively by the `vector`
// capability's view (the platform package: iOS CoreGraphics, Android Canvas). Shapes are SVG
// path data (or the VectorPath builders) with fills, strokes, dashes and linear/radial gradients, and groups that clip,
// mask, fade or move them, in a user coordinate box (`viewBox`) placed in the view like SVG's preserveAspectRatio.
// Charts are built on it.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: shapes (VectorNode[])
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {VectorAlign, VectorFit, VectorNode} from './scene';

/** Vector core contract: shared by iOS and Android. */
export interface VectorCoreProps extends AstryxSharedBaseProps {
  /** What to draw, back to front: shapes, and groups that clip, mask, fade or move them together. */
  shapes: readonly VectorNode[];
  /** The user coordinate space `[x, y, width, height]` the shapes are in; absent: the view's own points. */
  viewBox?: readonly [number, number, number, number];
  /** How the box fits the view: `meet` (default: all of it, centred), `slice` (fills, cropped), `none` (stretched). */
  fit?: VectorFit;
  /** Where the box sits horizontally when `meet` or `slice` leave room. */
  alignX?: VectorAlign;
  /** Where the box sits vertically when `meet` or `slice` leave room. */
  alignY?: VectorAlign;
  /** Width in points; absent: the parent's width. */
  width?: number;
  /** Height in points; absent: the parent's height. */
  height?: number;
  /** The drawing's name for screen readers (an image); absent: decorative, hidden from them. */
  label?: string;
}

export const VECTOR_CONTRACT: ContractData = {
  name: 'Vector',
  baseTarget: 'root',
  core: {
    shapes: {kind: 'array', required: true},
    viewBox: {kind: 'array', required: false},
    fit: {
      kind: 'enum',
      required: false,
      values: ['meet', 'slice', 'none'],
      default: 'meet',
    },
    alignX: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'center',
    },
    alignY: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'center',
    },
    width: {kind: 'number', required: false},
    height: {kind: 'number', required: false},
    label: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: ['shapes'],
};
