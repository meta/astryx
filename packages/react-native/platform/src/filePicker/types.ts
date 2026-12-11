// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The file picker's contracts: the sources a device offers, the request (one source, media, multiplicity, type filters),
 * the picked files and the picker's events. `AstryxFilePicker` implements them (iOS PHPicker, the camera, the document
 * picker; Android Photo Picker, OpenDocument); the library's FileInput composes them.
 */
import type {AstryxResult} from '../result';

// ---------------------------------------------------------------------------------------------------------------
// File picker
// ---------------------------------------------------------------------------------------------------------------

/**
 * Where a picked file comes from. `photos`: the system photo picker (iOS `PHPickerViewController`, Android's Photo
 * Picker); `camera`: a new photo from the camera (iOS `UIImagePickerController`); `files`: the system document
 * picker (iOS `UIDocumentPickerViewController`, Android's `ACTION_OPEN_DOCUMENT`).
 */
export type FilePickerSource = 'photos' | 'camera' | 'files';

export const FILE_PICKER_SOURCES: readonly FilePickerSource[] = [
  'photos',
  'camera',
  'files',
];

/** Which media the photo picker and the camera offer. */
export type FilePickerMedia = 'images' | 'videos' | 'all';

/**
 * One picked file as an engine returns it: a local `uri` the app can read (iOS `file://` in the app's temporary
 * directory; Android a `content://` grant), the display name, the size in bytes and the media type when known.
 */
export interface PickedFile {
  readonly uri: string;
  readonly name: string;
  readonly size: number;
  readonly type?: string;
  /** A photo or video: its pixel size as written, when the platform reports it (contract feature `media-details`). */
  readonly width?: number;
  readonly height?: number;
  /** A photo or video: seconds (0 for a photo). */
  readonly duration?: number;
  /** A photo or video: when it was taken, milliseconds since 1970. */
  readonly creationDate?: number;
}

/**
 * One request to a picker: the source, and options with defaults (principle 8 — `pick({source: 'photos'})` is the hello
 * world). `accept` is parsed once (src/filePicker/accept.ts) into the document picker's media types and extensions and,
 * when `media` is omitted, into which media the photo picker offers. FileInput builds it from its `accept`,
 * `isMultiple` and `maxFiles`.
 */
export interface FilePickerRequest {
  readonly source: FilePickerSource;
  /** Several files at once. Default false. */
  readonly isMultiple?: boolean;
  /** Most files the photo picker may return; 0 (the default) is the platform's own limit. */
  readonly limit?: number;
  /** `photos`: which media to offer (the camera takes photos). Default: what `accept` allows, else `all`. */
  readonly media?: FilePickerMedia;
  /**
   * The HTML `accept` attribute's rules — `.pdf`, `image/*`, `application/pdf` — as a comma-separated string or a list:
   * `files` filters by them; `photos` offers the media they allow. Default: any file. When given, it wins over the
   * deprecated `mimeTypes`/`extensions` (the new name wins, as for every renamed pair on this package).
   */
  readonly accept?: string | readonly string[];
  /** @deprecated Use `accept` (`['image/*']`). Removed in 0.8.0. */
  readonly mimeTypes?: readonly string[];
  /** @deprecated Use `accept` (`['.heic']`). Removed in 0.8.0. */
  readonly extensions?: readonly string[];
  /** The calling surface's root tag (useSurfaceRootTag): the picker presents over that surface. */
  readonly rootTag?: number;
}

/**
 * The reasons `AstryxFilePicker.pick` answers besides the common ones (src/result.ts): `unsupported-source` (the source
 * is not offered here — the camera on a simulator, without `NSCameraUsageDescription`, or on Android; `message` says
 * which), `no-window` (no window or activity to present from), `busy` (a picker is already open), `permission-denied`
 * (the person declined camera access), `restricted` (camera access is restricted: Screen Time, a profile).
 */
export type FilePickerReason =
  | 'unsupported-source'
  | 'no-window'
  | 'busy'
  | 'permission-denied'
  | 'restricted';

/**
 * A pick settles once (never rejects): `{ok: true, files}` (never empty), `{ok: false, reason: 'cancelled'}` when the
 * person backed out (not an error), or the reason nothing could be picked (`FilePickerReason` or a common reason:
 * `no-module` without the native module, `error` when the platform picker or a file copy failed).
 */
export type PickFilesResult = AstryxResult<
  {files: readonly PickedFile[]},
  FilePickerReason
>;

/** What a pick reports before it settles. */
export interface FilePickerEvents {
  /**
   * The picker has closed and the chosen items are being loaded and copied (the iOS photo library: a long video
   * takes a while). Called at most once; the field shows itself busy until the pick settles.
   */
  readonly onLoading?: () => void;
}
