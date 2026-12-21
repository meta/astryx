// Copyright (c) Meta Platforms, Inc. and affiliates.

// The props of the stand-in art the library's examples draw (internal, not public API): procedural, token-coloured
// artwork seeded by a string, so the examples need no image assets.
import type {AstryxSharedBaseProps} from '../../contract/base';

/** PlaceholderArt props: shared by iOS and Android. */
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
