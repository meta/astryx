// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the image markup flow (ios/imageMarkup/AstryxImageMarkup.mm with the Swift presenter
 * AstryxImageMarkupPresenter.swift): a PNG or JPEG full screen with a PencilKit canvas over exactly its frame and the
 * system's tool picker (pen, marker, eraser, undo and redo); Save flattens the strokes onto the image at its own pixel
 * size and writes a new file in the source's own format into the calling runtime's AstryxFiles cache. The JavaScript API
 * is `AstryxImageMarkup` / `markupImage()` in src/imageMarkup/imageMarkup.ts.
 *
 * One flow at a time (`busy`), presented full screen from the calling surface (`rootTag`), as the file picker presents
 * its system pickers. × with strokes on the canvas asks first (the system's confirmation); × with none closes at once.
 * A Preview project's runtime marks up only files it may read, and writes into its own cache.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-13. Stability: exploration.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type ImageMarkupRequest = {
  /** The image to mark up: a `file://` URL of a PNG or JPEG. */
  uri: string;
  /** The calling surface's root tag (React Native's RootTagContext): the flow presents over that surface. Absent or unknown: the top-most controller (the app runtime only). */
  rootTag?: number;
};

export type ImageMarkupNativeResult = {
  /** `ok` (saved), `cancelled` (closed without saving) or `error`. */
  status: string;
  /**
   * For `error`: `invalid-option` (not a `file://` URL), `unreadable` (no image there), `unsupported-format` (not a PNG
   * or JPEG), `no-window`, `busy`, `not-allowed` (a Preview project and a file it may not read), `error`.
   */
  reason: string;
  message: string;
  /** For `ok`: the new file's `file://` URL (the runtime's AstryxFiles cache). */
  uri: string;
  /** For `ok`: the new file's size in pixels (the source image's own, orientation applied). */
  width: number;
  height: number;
  /** For `ok`: `image/png` or `image/jpeg`, the source's own format. */
  contentType: string;
};

export interface Spec extends TurboModule {
  getConstants(): {
    version: number;
    /** Whether this binary can present the flow (iOS: always; the engine says what it simulates). */
    isSupported?: boolean;
  };
  /** Presents the markup flow on the image and settles once: saved, cancelled, or why not. Optional (R3). */
  markup?(request: ImageMarkupRequest): Promise<ImageMarkupNativeResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxImageMarkup');
