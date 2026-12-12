// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Layout/LayoutPanel.doc.mjs) with this library's additions (./LayoutPanel.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   role (web accessibility attribute)
//   ref (web element reference)
// diverges from upstream:
//   resizable (offered here (for a resizable sidebar): the panel's width follows useResizable's size (0 when collapsed); the adjacent ResizeHandle is the one adjustable element whose increment/decrement actions step it, so the panel adds no second resize control)
// type overrides:
//   width (doc type replaced by `number`, DECISIONS A5)
//   resizable (doc type replaced by `ResizableProps`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   ResizableProps (src/Resizable/ResizeHandle.contract)
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {ResizableProps} from '../Resizable/ResizeHandle.contract';

/** LayoutPanel core contract: shared by iOS and Android. */
export interface LayoutPanelCoreProps extends AstryxSharedBaseProps {
  /** Panel content. */
  children?: React.ReactNode;
  /** Line on the edge that faces the content: the inline end in the start slot, the inline start in the end slot. Without it and without padding, the panel and the content share one gap. The Layout's defaultHasDividers does not apply. Beside a ResizeHandle that draws its own line, leave it false. */
  hasDivider?: boolean;
  /** Internal padding on every edge, using the spacing scale. Replaces the automatic inset and the gap shared with the content. 0 is full bleed. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Enable scrollable overflow. */
  isScrollable?: boolean;
  /** Accessible label for the landmark element. While the region scrolls, it also names the scrolling region, which otherwise takes a translated "Content". */
  label?: string;
  /** Width of the panel. Numbers are treated as pixels, strings are used as-is. Ignored when resizable is provided; the hook controls width. Beside a ResizeHandle given a useResizable region's props, a panel at width={region.size} is inert while the region is collapsed, and focus inside it moves to the handle as it collapses. */
  width?: number;
  /** The output of useResizable(), or its props. When provided, the hook drives the panel width and a ResizeHandle should be placed adjacent to the panel. Carries the region's axis ('horizontal' | 'vertical'), which must match the adjacent ResizeHandle's direction. With the hook's own value, the panel slides closed and open from the edge facing its ResizeHandle; a hand-built object does not slide. Either way, focus inside the panel moves to its ResizeHandle as it collapses, and the panel is inert while collapsed. */
  resizable?: ResizableProps;
}

export const LAYOUT_PANEL_CONTRACT: ContractData = {
  name: 'LayoutPanel',
  baseTarget: 'container',
  core: {
    children: {kind: 'content', required: false},
    hasDivider: {kind: 'boolean', required: false, default: false},
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    isScrollable: {kind: 'boolean', required: false, default: true},
    label: {kind: 'string', required: false},
    width: {kind: 'number', required: false},
    resizable: {kind: 'named', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['role', 'ref'],
  divergesFromUpstream: ['resizable'],
  typeOverrides: ['width', 'resizable'],
};
