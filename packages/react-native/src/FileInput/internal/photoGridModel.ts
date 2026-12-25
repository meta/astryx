// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/FileInput/internal/photoGridModel.ts
 * @input The photos capability (its photo library and thumbnail view, or null), the field's files and rules, the
 *   assets a page of the photo library answered, the files an export wrote, the strings catalog
 * @output Which form the photo source takes (the Astryx grid or the system picker), the access step to take before the
 *   grid opens, selection order and preselection, the grid's columns, a cell's words, the export's format, and the
 *   `FileInputFile` records an export becomes
 * @position Pure: FileInput's photo source and its grid sheet (./PhotoGrid.tsx) read it. The grid needs the app's
 *   photos capability (its native code adds the photo-library permission); without it the photo source is the system
 *   photo picker, which needs no permission. Only confirmed items become records: the grid gives the caller no id,
 *   thumbnail or file of an item the person did not pick.
 */
import type {
  ExportedPhoto,
  PhotoAccess,
  PhotoAsset,
  PhotosCapabilityModule,
} from '../../../platform/src/index';
import {formatMessage, type Strings} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import type {FileInputFile} from '../FileInput.contract';
import {acceptsFile} from './validate';

/** The photo source's form: the Astryx grid (the app links the photos capability) or the system photo picker. */
export type PhotoSourceForm = 'grid' | 'system';

/** The grid needs both photo pieces: the library (access, pages, export) and the native thumbnail view. */
export function photoSourceForm(
  photos: PhotosCapabilityModule | null,
): PhotoSourceForm {
  if (photos === null) {
    return 'system';
  }
  try {
    return photos.AstryxPhotoLibrary.isAvailable() &&
      photos.isPhotoThumbnailAvailable()
      ? 'grid'
      : 'system';
  } catch {
    return 'system';
  }
}

/**
 * What opening the photo source does for an access: `ask` (undetermined: the system prompt, then decide again),
 * `grid` (full or limited), `off` (denied: the notice with Open Settings and Choose Photos), `restricted` (a device
 * policy: the notice and Choose Photos only).
 */
export type PhotoAccessStep = 'ask' | 'grid' | 'off' | 'restricted';

export function accessStep(access: PhotoAccess): PhotoAccessStep {
  if (access === 'full' || access === 'limited') {
    return 'grid';
  }
  if (access === 'undetermined') {
    return 'ask';
  }
  return access === 'restricted' ? 'restricted' : 'off';
}

/** A `maxDuration` that counts: above 0, else none. */
export function durationBound(
  maxDuration: number | undefined,
): number | undefined {
  return maxDuration !== undefined &&
    Number.isFinite(maxDuration) &&
    maxDuration > 0
    ? maxDuration
    : undefined;
}

/** Whether a video is longer than the bound (an image never is). */
export function isTooLong(
  duration: number | undefined,
  bound: number | undefined,
): boolean {
  return bound !== undefined && duration !== undefined && duration > bound;
}

/** The field's grid items, in the field's order: the grid opens with them selected. */
export function preselection(value: ReadonlyArray<FileInputFile>): string[] {
  const ids: string[] = [];
  for (const file of value) {
    if (
      file.assetId !== undefined &&
      file.assetId !== '' &&
      !ids.includes(file.assetId)
    ) {
      ids.push(file.assetId);
    }
  }
  return ids;
}

/**
 * A tap in a multiple grid: a selected item leaves the selection (the later ones move up one place); an unselected one
 * joins at the end unless the selection is at `limit` (undefined: no limit).
 */
export function toggleSelection(
  selected: readonly string[],
  id: string,
  limit: number | undefined,
): string[] {
  if (selected.includes(id)) {
    return selected.filter(entry => entry !== id);
  }
  if (limit !== undefined && selected.length >= limit) {
    return [...selected];
  }
  return [...selected, id];
}

/** How many items the grid may hold selected: `maxFiles` less the field's files that did not come from the grid. */
export function selectionLimit(
  value: ReadonlyArray<FileInputFile>,
  isMultiple: boolean,
  maxFiles: number | undefined,
): number | undefined {
  if (!isMultiple) {
    return 1;
  }
  if (maxFiles === undefined) {
    return undefined;
  }
  const kept = value.filter(file => file.assetId === undefined).length;
  return Math.max(0, maxFiles - kept);
}

/** Square cells: three across on a phone, more as the sheet widens (about 120 points a cell). Larger text keeps three. */
export function gridColumns(width: number, fontScale: number): number {
  if (!(width > 0)) {
    return 3;
  }
  const target = 120 * Math.max(1, Math.min(fontScale, 1.5));
  return Math.max(3, Math.floor(width / target));
}

/** A length in seconds as a clock reading: `0:07`, `12:30`, `1:02:03`. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = s < 10 ? `0${s}` : String(s);
  if (h > 0) {
    return `${h}:${m < 10 ? `0${m}` : m}:${ss}`;
  }
  return `${m}:${ss}`;
}

/** A date in the catalog's locale ("November 3, 2026"); the ISO date where the engine has no Intl date format. */
export function formatPhotoDate(
  strings: Pick<Strings, 'locale'>,
  ms: number,
): string {
  try {
    return new Intl.DateTimeFormat(strings.locale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

/** A cell's name: its kind and date, a video's length ("Video, November 3, 2026, 0:07"). */
export function cellLabel(strings: Strings, asset: PhotoAsset): string {
  const kind =
    asset.mediaType === 'video' ? strings.videoKind : strings.photoKind;
  const date =
    asset.creationDate !== null
      ? formatPhotoDate(strings, asset.creationDate)
      : '';
  if (asset.mediaType === 'video') {
    return formatMessage(strings.videoCell, {
      kind,
      date,
      duration: formatDuration(asset.duration),
    }).replace(', ,', ',');
  }
  return date === '' ? kind : formatMessage(strings.photoCell, {kind, date});
}

/** A selected cell's place in the selection, 1-based, localized. */
export function orderLabel(strings: Strings, place: number): string {
  return formatMessage(strings.photoOrder, {
    count: formatNumber(strings, place),
  });
}

/**
 * The export's format: `jpeg` (an upright JPEG with no camera metadata; a video as an MP4) when `accept` takes a JPEG
 * or an MP4, else the stored bytes (`original`).
 */
export function exportFormat(accept: string | undefined): 'jpeg' | 'original' {
  const jpeg = acceptsFile(accept, {
    name: 'photo.jpg',
    size: 0,
    type: 'image/jpeg',
  });
  const mp4 = acceptsFile(accept, {
    name: 'video.mp4',
    size: 0,
    type: 'video/mp4',
  });
  return jpeg || mp4 ? 'jpeg' : 'original';
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * The name a written item carries: its kind and when it was taken, with the written file's extension ("Photo
 * YYYY-MM-DD at HH.MM.SS.jpg"), so rows read as the person's photos rather than cache names.
 */
export function photoFileName(
  strings: Strings,
  asset: Pick<PhotoAsset, 'mediaType' | 'creationDate'>,
  written: Pick<ExportedPhoto, 'name' | 'mimeType'>,
): string {
  const dot = written.name.lastIndexOf('.');
  const extension =
    dot > 0
      ? written.name.slice(dot)
      : written.mimeType === 'video/mp4'
        ? '.mp4'
        : '.jpg';
  const kind =
    asset.mediaType === 'video' ? strings.videoKind : strings.photoKind;
  if (asset.creationDate === null) {
    return `${kind}${extension}`;
  }
  const d = new Date(asset.creationDate);
  return `${kind} ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} at ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}${extension}`;
}

/**
 * The person's own file name for a written item: the stored file's name (`IMG_0042.HEIC`, from `getAssetInfo`) with the
 * written file's extension (`IMG_0042.jpg` when written as a JPEG); undefined without a stored name.
 */
export function storedFileName(
  stored: string | undefined,
  written: Pick<ExportedPhoto, 'name'>,
): string | undefined {
  if (stored === undefined || stored.trim() === '') {
    return undefined;
  }
  const dot = written.name.lastIndexOf('.');
  const extension = dot > 0 ? written.name.slice(dot) : '';
  const storedDot = stored.lastIndexOf('.');
  const base = storedDot > 0 ? stored.slice(0, storedDot) : stored;
  return `${base}${extension}`;
}

/**
 * One written item as a field record: its name (the stored file's, else its kind and date), the file's own facts, the
 * asset's date and length, and its library id.
 */
export function recordFromExport(
  strings: Strings,
  asset: PhotoAsset,
  written: ExportedPhoto,
  stored?: string,
): FileInputFile {
  return {
    name:
      storedFileName(stored, written) ?? photoFileName(strings, asset, written),
    size: written.size,
    ...(written.mimeType !== '' ? {type: written.mimeType} : null),
    uri: written.file,
    width: written.width > 0 ? written.width : asset.width,
    height: written.height > 0 ? written.height : asset.height,
    ...(asset.creationDate !== null
      ? {creationDate: asset.creationDate}
      : null),
    duration: asset.mediaType === 'video' ? asset.duration : 0,
    assetId: asset.id,
  };
}

/**
 * The field's value after a grid pick: the files that did not come from the grid stay first, then the selection in
 * the person's order — an item the field already held keeps its record (nothing is written twice), a new one takes
 * its written record. Items whose write failed are left out.
 */
export function valueAfterGridPick(
  value: ReadonlyArray<FileInputFile>,
  selection: readonly string[],
  written: ReadonlyMap<string, FileInputFile>,
  isMultiple: boolean,
): FileInputFile[] {
  const held = new Map<string, FileInputFile>();
  for (const file of value) {
    if (file.assetId !== undefined) {
      held.set(file.assetId, file);
    }
  }
  const picked = selection
    .map(id => held.get(id) ?? written.get(id))
    .filter((file): file is FileInputFile => file !== undefined);
  if (!isMultiple) {
    return picked.slice(0, 1);
  }
  return [...value.filter(file => file.assetId === undefined), ...picked];
}

/** The selection items the field does not hold yet: the only ones the export writes. */
export function itemsToWrite(
  value: ReadonlyArray<FileInputFile>,
  selection: readonly string[],
): string[] {
  const held = new Set(preselection(value));
  return selection.filter(id => !held.has(id));
}

/**
 * A system photo picker item whose name is only a number (Android's Photo Picker hands out `21.mp4`, keeping the stored
 * name to itself) takes its kind and date instead (`Video YYYY-MM-DD at HH.MM.SS.mp4`), as grid items without a stored
 * name do. Other names and other sources are kept.
 */
export function readableName(
  strings: Strings,
  source: string,
  file: FileInputFile,
): FileInputFile {
  if (source !== 'photos' || !/^\d+\.[A-Za-z0-9]+$/.test(file.name)) {
    return file;
  }
  const type = (file.type ?? '').toLowerCase();
  const mediaType = type.startsWith('video/')
    ? 'video'
    : type.startsWith('image/')
      ? 'image'
      : null;
  if (mediaType === null) {
    return file;
  }
  return {
    ...file,
    name: photoFileName(
      strings,
      {mediaType, creationDate: file.creationDate ?? null},
      {name: file.name, mimeType: type},
    ),
  };
}
