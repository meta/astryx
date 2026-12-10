// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `pickFiles()` and the library's `filePicker` capability engine over the AstryxFilePicker TurboModule.
 * Exploration-only.
 *
 * - iOS: `photos` is `PHPickerViewController` (no photo library permission: the picker runs out of process and hands
 *   back only what the person chose), `camera` is `UIImagePickerController` (iOS asks the first time; offered only where
 *   a camera exists — never on the simulator — and where the app declares `NSCameraUsageDescription`: without the key
 *   `sources()` leaves it out and `pick({source: 'camera'})` answers `unsupported-source` with a message naming the
 *   key, instead of iOS killing the app when the camera opens), `files` is
 *   `UIDocumentPickerViewController` (copies, filtered by UTTypes made from the request's media types and extensions).
 *   Every picked file is copied into the app's temporary directory (`tmp/AstryxFilePicker/<uuid>/<name>`) and returned
 *   as a `file://` URL; the system may clear that folder when the app is not running.
 * - Android: `photos` is the Photo Picker (`ActivityResultContracts.PickVisualMedia` / `PickMultipleVisualMedia`; the
 *   AndroidX back-port opens the document picker on devices without it), `files` is the Storage Access Framework
 *   (`OpenDocument` / `OpenMultipleDocuments` with the request's MIME types). The `content://` URIs the pickers grant
 *   are returned as they are (read access lasts while the activity lives; `files` also takes a persistable grant when
 *   the provider offers one). No camera source: Android has no system camera result without a FileProvider.
 * - Elsewhere (web, Jest, an app without the native module): no sources; `pick` resolves `no-module`.
 *
 * `pick({source, isMultiple?, limit?, media?, accept?})` resolves an `AstryxResult` (src/result.ts), never rejects:
 * `{ok: true, files}` (never an empty list), `{ok: false, reason: 'cancelled'}` (the person backed out: not an error),
 * or the reason nothing could be picked — `unsupported-source` (the platform says why in `message`: no camera, no
 * `NSCameraUsageDescription`, Android), `no-window`, `busy` (one picker at a time), `permission-denied`, `restricted`,
 * or a common reason (`no-module`, `error`). A source the device does not offer is still asked of the platform (it
 * answers at once, without UI), so the message is the platform's. The options default to one file, the platform's
 * limit, the media `accept` allows (else all) and any file; `accept` is parsed once (src/filePicker/accept.ts). iOS
 * closes the photo picker before it loads and copies the chosen items (Apple's pattern; a long video takes a while) and
 * reports that phase through `events.onLoading`.
 */
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {fail} from '../result';
import {parseAccept} from './accept';
import type {
  FilePickerEvents,
  FilePickerReason,
  FilePickerRequest,
  FilePickerSource,
  PickedFile,
  PickFilesResult,
} from './types';
import {native} from '../native';
import type {NativePickedFile, Spec} from '../specs/NativeAstryxFilePicker';

export const FILE_PICKER_ENGINE_NAME = 'Astryx platform';

const SOURCES: ReadonlySet<string> = new Set<FilePickerSource>([
  'photos',
  'camera',
  'files',
]);
const REASONS: ReadonlySet<string> = new Set<FilePickerReason | 'error'>([
  'unsupported-source',
  'no-window',
  'busy',
  'permission-denied',
  'restricted',
  'error',
]);

let override: Spec | null | undefined;

function module(): Spec | null {
  return override !== undefined ? override : native.filePicker;
}

/** @internal Test seam (`/testing`): replace the native module (`undefined` restores it, `null` simulates its absence). */
export function setFilePickerModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
}

function sourcesOf(picker: Spec | null): FilePickerSource[] {
  if (!picker) return [];
  try {
    return picker
      .getSources()
      .filter((source): source is FilePickerSource => SOURCES.has(source));
  } catch {
    return [];
  }
}

/**
 * The spec's options for a request: the defaults filled, `accept` parsed once. The deprecated `mimeTypes`/`extensions`
 * (until 0.2.0) are read only when `accept` is absent: as with every renamed pair on this package, the new name wins.
 */
export function toPickOptions(
  request: FilePickerRequest,
): Parameters<Spec['pick']>[0] {
  const plan = parseAccept(request.accept);
  const useDeprecatedLists = request.accept === undefined;
  return {
    source: request.source,
    multiple: request.isMultiple ?? false,
    limit: Math.max(0, Math.floor(request.limit ?? 0)),
    media: request.media ?? plan.media ?? 'all',
    mimeTypes:
      useDeprecatedLists && request.mimeTypes !== undefined
        ? [...request.mimeTypes]
        : [...plan.mimeTypes],
    extensions:
      useDeprecatedLists && request.extensions !== undefined
        ? [...request.extensions]
        : [...plan.extensions],
    // Version 2: present over the calling surface (an older binary ignores the key).
    ...(request.rootTag !== undefined ? {rootTag: request.rootTag} : null),
  };
}

/** The `media-details` fields a binary sent (finite, not negative); none from an older binary. */
function mediaDetails(
  file: NativePickedFile,
): Pick<PickedFile, 'width' | 'height' | 'duration' | 'creationDate'> {
  const out: {
    width?: number;
    height?: number;
    duration?: number;
    creationDate?: number;
  } = {};
  for (const key of ['width', 'height', 'duration', 'creationDate'] as const) {
    const value = file[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0)
      out[key] = value;
  }
  return out;
}

async function pickWith(
  picker: Spec | null,
  request: FilePickerRequest,
  events: FilePickerEvents = {},
): Promise<PickFilesResult> {
  if (!picker) return fail<FilePickerReason>('no-module');
  // A source `sources()` leaves out goes to the platform all the same: it answers `unsupported-source` at once, with
  // the message that says what is missing (no camera, no NSCameraUsageDescription, Android), and shows no UI.
  try {
    let loading = false;
    const result = await picker.pick(toPickOptions(request), () => {
      if (loading) return;
      loading = true;
      events.onLoading?.();
    });
    if (result.status === 'picked') {
      const files = result.files.map((file): PickedFile => ({
        uri: file.uri,
        name: file.name,
        size: Math.max(0, file.size),
        ...(file.type !== '' ? {type: file.type} : null),
        ...mediaDetails(file),
      }));
      return files.length > 0
        ? {ok: true, files}
        : fail<FilePickerReason>('cancelled');
    }
    if (result.status === 'cancelled')
      return fail<FilePickerReason>('cancelled');
    return fail<FilePickerReason>(
      REASONS.has(result.reason)
        ? (result.reason as FilePickerReason)
        : 'error',
      result.message,
    );
  } catch (error) {
    return fail<FilePickerReason>(
      'error',
      error instanceof Error ? error.message : String(error),
    );
  }
}

/** The sources this device offers now, in menu order (empty without the native module). */
export function filePickerSources(): FilePickerSource[] {
  return sourcesOf(module());
}

/** Presents one system picker and resolves once (see the file comment); `events.onLoading` as the spec says. */
export function pickFiles(
  request: FilePickerRequest,
  events: FilePickerEvents = {},
): Promise<PickFilesResult> {
  return pickWith(module(), request, events);
}

/**
 * The file picker for direct use (the library's FileInput and `useFilePicker()` go through the same module):
 * `sources()` lists what this device offers, `pick({source, …}, events?)` presents one system picker and resolves once
 * (`PickFilesResult`).
 */
export interface AstryxFilePickerApi extends AstryxCapability {
  /** The sources this device offers now, in menu order (empty without the native module). */
  sources(): FilePickerSource[];
  /** Presents one system picker and resolves once; `events.onLoading` reports a download in progress. */
  pick(
    request: FilePickerRequest,
    events?: FilePickerEvents,
  ): Promise<PickFilesResult>;
}

/** The last `isAvailable` answer, per module instance (a test swapping the module gets a fresh probe). */
let available: {module: Spec; value: boolean} | undefined;

export const AstryxFilePicker: AstryxFilePickerApi = {
  /** Linked and offering at least one source. Read once per module instance, as the action sheet's probe is ("synchronous, cheap, cached", src/capability.ts). */
  isAvailable(): boolean {
    const current = module();
    if (current === null) return false;
    if (available === undefined || available.module !== current)
      available = {module: current, value: sourcesOf(current).length > 0};
    return available.value;
  },
  version(): number | null {
    return moduleVersion(module());
  },
  sources: filePickerSources,
  pick: pickFiles,
};
