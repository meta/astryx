// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Thumbnail/Thumbnail.doc.mjs by A §1.2
// Added here: core and lab have no general image component. Names follow core where it has
// one: Thumbnail's `src` and `alt` (an empty alt is decorative, as core's alt="" + aria-hidden), AspectRatio's `ratio`.
// `fit` takes the CSS object-fit words `cover | contain | fill | none | scale-down` (AspectRatio's `fit` is
// `cover | contain | center`; `fill` stretches, `center` is not offered) and `position` CSS object-position's keywords.
// `radius` names the theme's radius tokens. `placeholder`, `fallback`, `transition`, `priority`, `cachePolicy`,
// `autoplay`, `onLoad` and `onError` are this library's own.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Where the picture sits when it does not fill the frame (CSS object-position): a keyword, or fractions 0–1 per axis. */
export type ImagePosition =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top left'
  | 'top right'
  | 'bottom left'
  | 'bottom right'
  | {readonly x: number; readonly y: number};

/** A placeholder decoded from a hash of the picture: a blurhash string, or a thumbhash's bytes in base64. */
export type ImageHashPlaceholder =
  | {readonly blurhash: string; readonly thumbhash?: never}
  | {readonly thumbhash: string; readonly blurhash?: never};

/** What `onLoad` receives: the picture's own pixels, whether it is animated, and which cache answered. */
export interface ImageLoadInfo {
  readonly width: number;
  readonly height: number;
  readonly isAnimated: boolean;
  /** `unknown` where the platform's image view is not in use (React Native's Image does not say). */
  readonly cacheType: 'memory' | 'disk' | 'network' | 'unknown';
}

/** What `onError` receives. */
export interface ImageErrorInfo {
  /** `network` (the request failed or answered an HTTP error), `unreadable` (not a picture this device decodes), `unsupported-source`. */
  readonly reason: 'network' | 'unreadable' | 'unsupported-source';
  readonly message: string;
}

/** Image core contract: shared by iOS and Android. */
export interface ImageCoreProps extends AstryxSharedBaseProps {
  /** Image URL (a remote `https:` address, a `file:` or `data:` URL, or a bundled-asset URI). An empty string draws the fallback at once. */
  src: string;
  /** What the image shows, for screen readers. Pass an empty string for a decorative image: it is hidden from them. */
  alt: string;
  /**
   * How the picture fills the frame (CSS object-fit): crop to cover it, fit inside it (letterboxed), stretch to it, keep
   * its own size (`none`), or fit inside only when larger (`scale-down`).
   */
  fit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  /** Where the picture sits when it does not fill the frame on an axis (CSS object-position). Left and right follow the layout direction. */
  position?: ImagePosition;
  /** Width divided by height of the frame (4 / 5, 16 / 9). Unset: the frame fills its parent, which must size it. */
  ratio?: number;
  /** Corner radius from the theme's radius tokens. */
  radius?: 'none' | 'inner' | 'element' | 'container' | 'full';
  /**
   * Drawn under the frame while the source loads; the picture fades in over it: content, or a blurhash / thumbhash of
   * the picture (decoded by the platform's image view; elsewhere the skeleton). Default (also for null): the theme’s
   * skeleton fill.
   */
  placeholder?: React.ReactNode | ImageHashPlaceholder;
  /** Drawn in the frame when the source fails to load or is empty. Default (also for null): a muted frame with a picture glyph. */
  fallback?: React.ReactNode;
  /** Cross-fade in milliseconds when the picture arrives; 0 turns it off. A picture already in memory shows at once. */
  transition?: number;
  /** Load order among pictures in flight. */
  priority?: 'low' | 'normal' | 'high';
  /** Which caches keep the picture: decoded in memory, its bytes on disk, both, or neither. */
  cachePolicy?: 'memory-disk' | 'memory' | 'disk' | 'none';
  /** An animated picture (GIF, APNG, animated WebP) plays; false shows its first frame. Android plays from Android 9. */
  autoplay?: boolean;
  /** Called once the picture has loaded. */
  onLoad?: (info: ImageLoadInfo) => void;
  /** Called when the source fails to load. */
  onError?: (info: ImageErrorInfo) => void;
}

export const IMAGE_CONTRACT: ContractData = {
  name: 'Image',
  baseTarget: 'root',
  core: {
    src: {kind: 'string', required: true},
    alt: {kind: 'string', required: true},
    fit: {
      kind: 'enum',
      required: false,
      values: ['cover', 'contain', 'fill', 'none', 'scale-down'],
      default: 'cover',
    },
    position: {kind: 'named', required: false, default: 'center'},
    ratio: {kind: 'number', required: false},
    radius: {
      kind: 'enum',
      required: false,
      values: ['none', 'inner', 'element', 'container', 'full'],
      default: 'none',
    },
    placeholder: {kind: 'content', required: false},
    fallback: {kind: 'content', required: false},
    transition: {kind: 'number', required: false, default: 200},
    priority: {
      kind: 'enum',
      required: false,
      values: ['low', 'normal', 'high'],
      default: 'normal',
    },
    cachePolicy: {
      kind: 'enum',
      required: false,
      values: ['memory-disk', 'memory', 'disk', 'none'],
      default: 'memory-disk',
    },
    autoplay: {kind: 'boolean', required: false, default: true},
    onLoad: {kind: 'fn', required: false},
    onError: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
