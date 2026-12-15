// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Lightbox/Lightbox.doc.mjs) with this library's additions (./Lightbox.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides:
//   media (doc type replaced by `LightboxMedia[]`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface LightboxMedia {
  src: string;
  alt: string;
  caption?: React.ReactNode;
  type?: 'image' | 'video';
}

/** Lightbox core contract: shared by iOS and Android. */
export interface LightboxCoreProps extends AstryxSharedBaseProps {
  /** Whether the lightbox is open. */
  isOpen: boolean;
  /** Callback when the lightbox open state changes: the Close button, Escape, a tap beside the media, or, on a phone or tablet, dragging a photo down from its fitted size. */
  onOpenChange: (isOpen: boolean) => void;
  /** Media to display. Pass a single object for one item, or an array for gallery mode with prev/next navigation (on a phone or tablet, a swipe moves between items too). Each item is {src: string, alt: string, caption?: ReactNode, type?: 'image' | 'video'}; type defaults to 'image', and zoom/pan is disabled for 'video'. */
  media: ReadonlyArray<LightboxMedia>;
  /** Current index in gallery mode (when media is an array). */
  index?: number;
  /** Callback when the gallery index changes: prev/next, the arrow keys, or a swipe. */
  onIndexChange?: (index: number) => void;
  /** Enable zoom (images only): pinch (or ctrl-wheel), or double-tap or double-click to zoom in at that point and back; Enter/Space/+/- zoom 2× about the centre and back, and 0 returns to the fitted size. When zoomed, drag or scroll a trackpad to pan, or use arrow keys; on a phone or a tablet, the pan has momentum. */
  hasZoom?: boolean;
  /** Initial image index in gallery mode for uncontrolled usage. */
  defaultIndex?: number;
  /** Automatically start video playback when a video media item is shown. */
  hasAutoPlay?: boolean;
}

export const LIGHTBOX_CONTRACT: ContractData = {
  name: 'Lightbox',
  baseTarget: 'container',
  core: {
    isOpen: {kind: 'boolean', required: true},
    onOpenChange: {kind: 'fn', required: true},
    media: {kind: 'array', required: true},
    index: {kind: 'number', required: false},
    onIndexChange: {kind: 'fn', required: false},
    hasZoom: {kind: 'boolean', required: false, default: false},
    defaultIndex: {kind: 'number', required: false, default: 0},
    hasAutoPlay: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: [],
  typeOverrides: ['media'],
};
