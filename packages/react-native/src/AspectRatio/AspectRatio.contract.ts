// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/AspectRatio/AspectRatio.doc.mjs) with this library's additions (./AspectRatio.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** AspectRatio core contract: shared by iOS and Android. */
export interface AspectRatioCoreProps extends AstryxSharedBaseProps {
  /** Aspect ratio as width/height (e.g. 16/9, 1). Emitted as a class-level declaration (never inline), so `xstyle` rules or unlayered consumer CSS can override it responsively. */
  ratio: number;
  /** Container shape. Both respect the `ratio`. `ellipse` clips to an oval (a circle when `ratio={1}`). */
  shape?: 'rectangle' | 'ellipse';
  /** How the child is sized inside the ratio box. `cover` fills and crops media, `contain` fills and letterboxes, `center` keeps the natural size centered. When omitted, the child styles itself. */
  fit?: 'cover' | 'contain' | 'center';
  /** Content positioned absolutely to fill the container. */
  children: React.ReactNode;
}

export const ASPECT_RATIO_CONTRACT: ContractData = {
  name: 'AspectRatio',
  baseTarget: 'container',
  core: {
    ratio: {kind: 'number', required: true},
    shape: {
      kind: 'enum',
      required: false,
      values: ['rectangle', 'ellipse'],
      default: 'rectangle',
    },
    fit: {
      kind: 'enum',
      required: false,
      values: ['cover', 'contain', 'center'],
    },
    children: {kind: 'content', required: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
