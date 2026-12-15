// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxImageMarkup` / `markupImage()`: draw on a PNG or JPEG and get the marked-up picture back as a new file.
 *
 *   if (AstryxImageMarkup.supports('markup')) {
 *     const result = await markupImage({uri: 'file:///…/photo.jpg', rootTag});
 *     if (result.ok) save(result.uri, result.contentType);   // a new file; the source is never changed
 *     // `cancelled`: the person closed it without saving — not an error
 *   }
 *
 * A presented flow, like the file picker: one call presents it full screen over the calling surface and settles once.
 * iOS: the image fitted to the screen (aspect kept, centred) with a PencilKit canvas over exactly its frame and the
 * system's tool picker (pen, marker, eraser, ruler, colours, undo and redo); the default tool is a red pen, 6 points
 * wide; finger and Apple Pencil both draw. A navigation bar titled "Mark up" carries × and Save (Save is off until
 * something is drawn). Save flattens the strokes onto the image at the image's own pixel size (orientation applied) and
 * writes a new file in the source's own format — a PNG stays a PNG (alpha kept), a JPEG stays a JPEG (quality 0.9) —
 * into the calling runtime's AstryxFiles cache (`markup-<id>.png|jpg`), and resolves `{uri, width, height,
 * contentType}`. The new file carries no metadata (no EXIF, GPS or orientation tag: orientation is drawn into the
 * pixels); a JPEG is re-encoded, so repeated markups of one JPEG lose a little each time. × with strokes on the canvas asks first with the system's confirmation ("Discard your markup?":
 * Discard / Keep marking up); × with none closes at once and resolves `cancelled`. No size limits of ours: the image is
 * drawn at whatever pixel size it has.
 *
 * Android, web, Jest and a binary built before the module: `supports('markup')` is false and `markupImage` resolves
 * `no-module` at once (no canvas fallback). A module present without `markup` (never shipped) would answer
 * `unsupported`.
 *
 * Reasons besides the common ones: `invalid-option` (not a `file://` URL), `unreadable` (no image could be read
 * there), `unsupported-format` (the file is not a PNG or JPEG), `no-window` (no surface to present over), `busy` (a
 * markup flow is already up: a second call answers at once, it never queues). A Save whose file cannot be written keeps the flow open with a one-line notice (the
 * person may try again or close it). A namespaced runtime marks up
 * only files it may read (its own cache, temporary files and picker results) and gets `not-allowed` otherwise.
 */
import {Platform} from 'react-native';
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {fail} from '../result';
import type {AstryxResult} from '../result';
import type {Spec} from '../specs/NativeAstryxImageMarkup';
import {imageMarkupModule} from './module';

/** The one optional feature: `markup` (iOS with the module). */
export type ImageMarkupFeature = 'markup';

/** One markup flow: the image and, optionally, the calling surface. */
export interface ImageMarkupRequest {
  /** The image: a `file://` URL of a PNG or JPEG (a picked file, a download in the cache). */
  readonly uri: string;
  /** The calling surface's root tag (useSurfaceRootTag): the flow presents over that surface. */
  readonly rootTag?: number;
}

/** The marked-up picture: a new file in the source's own format, at the source's own pixel size. */
export interface MarkedUpImage {
  /**
   * The new file's `file://` URL, in the runtime's AstryxFiles cache: the caller's to keep (copy or move it where it
   * belongs) or to delete; it goes with the cache (`AstryxFiles.clearCache`, a namespaced runtime's data clear).
   */
  readonly uri: string;
  /** Pixels (the source image's own, orientation applied). */
  readonly width: number;
  readonly height: number;
  /** `image/png` or `image/jpeg`: the source's format. */
  readonly contentType: 'image/png' | 'image/jpeg';
}

/** The reasons `markupImage` answers besides the common ones (see the file comment). */
export type ImageMarkupReason =
  'invalid-option' | 'unreadable' | 'unsupported-format' | 'no-window' | 'busy';

/** A markup flow settles once (never rejects): the new picture, `cancelled`, or why not. */
export type ImageMarkupResult = AstryxResult<MarkedUpImage, ImageMarkupReason>;

const REASONS: ReadonlySet<string> = new Set<string>([
  'invalid-option',
  'unreadable',
  'unsupported-format',
  'no-window',
  'busy',
  'not-allowed',
  'unsupported',
  'error',
]);
const CONTENT_TYPES: ReadonlySet<string> = new Set(['image/png', 'image/jpeg']);

let override: Spec | null | undefined;
const module = (): Spec | null =>
  override !== undefined ? override : imageMarkupModule;

/** @internal Test seam (`/testing`): replace the native module (`undefined` restores it, `null` simulates its absence). */
export function setImageMarkupModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
}

/** A pixel count as the platform answered it: a finite whole number from 0 (anything else reads 0). */
function pixels(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

function supported(spec: Spec | null): boolean {
  if (spec === null || Platform.OS !== 'ios') {
    return false;
  }
  if (typeof spec.markup !== 'function') {
    return false;
  }
  try {
    const constants = spec.getConstants() as
      {isSupported?: unknown} | null | undefined;
    return constants?.isSupported !== false;
  } catch {
    return false;
  }
}

/** Presents the markup flow on `request.uri` and settles once (see the file comment). */
export async function markupImage(
  request: ImageMarkupRequest,
): Promise<ImageMarkupResult> {
  const spec = module();
  if (spec === null || Platform.OS !== 'ios') {
    return fail<ImageMarkupReason>('no-module');
  }
  if (typeof spec.markup !== 'function') {
    return fail<ImageMarkupReason>(
      'unsupported',
      'This binary has no image markup',
    );
  }
  if (!supported(spec)) {
    return fail<ImageMarkupReason>(
      'unsupported',
      'Image markup is not supported here',
    );
  }
  if (typeof request.uri !== 'string' || !request.uri.startsWith('file://')) {
    return fail<ImageMarkupReason>('invalid-option', 'A file:// URL');
  }
  if (
    request.rootTag !== undefined &&
    !(Number.isInteger(request.rootTag) && request.rootTag >= 0)
  ) {
    return fail<ImageMarkupReason>('invalid-option', 'rootTag: a root tag');
  }
  try {
    const result = await spec.markup({
      uri: request.uri,
      ...(request.rootTag !== undefined ? {rootTag: request.rootTag} : null),
    });
    if (result.status === 'ok') {
      if (!CONTENT_TYPES.has(result.contentType) || result.uri === '') {
        return fail<ImageMarkupReason>(
          'error',
          'The platform answered no picture',
        );
      }
      return {
        ok: true,
        uri: result.uri,
        width: pixels(result.width),
        height: pixels(result.height),
        contentType: result.contentType as MarkedUpImage['contentType'],
      };
    }
    if (result.status === 'cancelled') {
      return fail<ImageMarkupReason>('cancelled');
    }
    return fail<ImageMarkupReason>(
      REASONS.has(result.reason)
        ? (result.reason as ImageMarkupReason)
        : 'error',
      result.message,
    );
  } catch (error) {
    return fail<ImageMarkupReason>(
      'error',
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** The image markup flow for direct use: `supports('markup')` first, then `markupImage({uri})`. */
export interface AstryxImageMarkupApi extends AstryxCapability<ImageMarkupFeature> {
  /** Whether this binary presents the markup flow: iOS with the module; false on Android, web, Jest and older binaries. Synchronous. @platform ios */
  supports(feature: ImageMarkupFeature): boolean;
  /** Presents the markup flow and settles once: the new picture, `cancelled`, or why not. @platform ios */
  markupImage(request: ImageMarkupRequest): Promise<ImageMarkupResult>;
}

export const AstryxImageMarkup: AstryxImageMarkupApi = {
  isAvailable: () => module() !== null && Platform.OS === 'ios',
  supports: feature => feature === 'markup' && supported(module()),
  markupImage,
};
