// Copyright (c) Meta Platforms, Inc. and affiliates.

// Added here: core and lab have no procedural artwork. It takes
// AspectRatio's `ratio` and the Image addition's `radius` and `alt` (empty = decorative, the default here); `seed`,
// `recipe`, `tone` and `label` are this library's own. It is a stand-in for photos in offline demos, not media.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** PlaceholderArt core contract: shared by iOS and Android. */
export interface PlaceholderArtCoreProps extends AstryxSharedBaseProps {
  /** Any string (a post or album id). The same seed always draws the same art. */
  seed: string;
  /** Width divided by height of the frame. Unset: the frame fills its parent, which must size it. */
  ratio?: number;
  /** The composition. Unset: picked from the seed. */
  recipe?: 'split' | 'stripes' | 'orbs' | 'grid' | 'horizon';
  /** The main colour family, read from the theme's tokens. Unset: picked from the seed. */
  tone?:
    | 'blue'
    | 'cyan'
    | 'green'
    | 'orange'
    | 'pink'
    | 'purple'
    | 'red'
    | 'teal'
    | 'yellow';
  /** Corner radius from the theme's radius tokens. */
  radius?: 'none' | 'inner' | 'element' | 'container' | 'full';
  /** A short caption drawn on a scrim at the bottom edge (an album name). */
  label?: string;
  /** What the art stands for, for screen readers. Empty (the default): decorative and hidden from them. */
  alt?: string;
}

export const PLACEHOLDER_ART_CONTRACT: ContractData = {
  name: 'PlaceholderArt',
  baseTarget: 'root',
  core: {
    seed: {kind: 'string', required: true},
    ratio: {kind: 'number', required: false},
    recipe: {
      kind: 'enum',
      required: false,
      values: ['split', 'stripes', 'orbs', 'grid', 'horizon'],
    },
    tone: {
      kind: 'enum',
      required: false,
      values: [
        'blue',
        'cyan',
        'green',
        'orange',
        'pink',
        'purple',
        'red',
        'teal',
        'yellow',
      ],
    },
    radius: {
      kind: 'enum',
      required: false,
      values: ['none', 'inner', 'element', 'container', 'full'],
      default: 'none',
    },
    label: {kind: 'string', required: false},
    alt: {kind: 'string', required: false, default: ''},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
