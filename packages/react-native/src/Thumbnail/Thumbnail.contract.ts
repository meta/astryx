// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Thumbnail/Thumbnail.doc.mjs) with this library's additions (./Thumbnail.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   fileName (With no image, a file tile for this name (the file glyph over its extension) in place of the picture placeholder)
// library additions (core does not document them; offered on iOS and Android): onPress, fileName
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Thumbnail core contract: shared by iOS and Android. */
export interface ThumbnailCoreProps extends AstryxSharedBaseProps {
  /** Image source URL. */
  src?: string;
  /** Alt text for the image. When omitted, the image is explicitly decorative (alt="", role="presentation", aria-hidden) and hidden from screen readers; a dev warning fires if neither alt nor label is set. */
  alt?: string;
  /** Accessible label (e.g. file name). Shown as tooltip on hover. */
  label?: string;
  /** Callback for the overlaid remove button. */
  onRemove?: () => void;
  /** Click handler. Adds button semantics and a hover overlay. */
  onClick?: () => void;
  /** Shows skeleton (no src) or upload overlay (with src). */
  isLoading?: boolean;
  /** Whether the thumbnail is disabled. */
  isDisabled?: boolean;
  /** When the remove button is visible. `hover` (the default) reveals it on hover and on keyboard focus, and keeps it visible under a coarse primary pointer (a phone or tablet); `always` shows it at rest. Only applies when `onRemove` is set. */
  showRemoveOn?: 'always' | 'hover';
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** The attachment’s file name ("brief.pdf"). With no `src`, the thumbnail draws a file tile for it (the file glyph over its extension) instead of the picture placeholder. */
  fileName?: string;
}

export const THUMBNAIL_CONTRACT: ContractData = {
  name: 'Thumbnail',
  baseTarget: 'root',
  core: {
    src: {kind: 'string', required: false},
    alt: {kind: 'string', required: false},
    label: {kind: 'string', required: false},
    onRemove: {kind: 'fn', required: false},
    onClick: {kind: 'fn', required: false},
    isLoading: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    showRemoveOn: {
      kind: 'enum',
      required: false,
      values: ['always', 'hover'],
      default: 'hover',
    },
    onPress: {kind: 'fn', required: false},
    fileName: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'className', 'style', 'data-testid'],
  divergesFromUpstream: ['onPress', 'fileName'],
  typeOverrides: [],
};
