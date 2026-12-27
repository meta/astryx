// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The one parser of the HTML `accept` attribute (`.ext`, `type/*`, `type/subtype`, comma-separated or a list) for the
 * file picker: what a picker is asked for — the media the photo picker and camera offer (`null` when `accept` allows
 * neither images nor videos: a PDF field), and the media types and extensions the document picker filters by. Pure;
 * `AstryxFilePicker.pick` parses a request's `accept` once with it, and the library's FileInput plans its sources
 * from the same result. The natives map the types to UTTypes (iOS) or MIME filters (Android).
 */
import type {FilePickerMedia} from './types';

/** Extensions the photo picker and camera produce or carry, so `.jpg` alone still offers the photo library. */
const IMAGE_EXTENSIONS: ReadonlySet<string> = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'heic',
  'heif',
  'webp',
  'avif',
  'bmp',
  'tif',
  'tiff',
]);
const VIDEO_EXTENSIONS: ReadonlySet<string> = new Set([
  'mov',
  'mp4',
  'm4v',
  'avi',
  'webm',
  '3gp',
  'hevc',
]);

/** What `accept` asks a picker for. */
export interface AcceptPlan {
  /** Photos and camera: the media `accept` allows; `null` when it allows neither images nor videos (a PDF field). */
  readonly media: FilePickerMedia | null;
  /** Document picker: media types and wildcards, lower case (`image/*`, `application/pdf`); empty for any. */
  readonly mimeTypes: readonly string[];
  /** Document picker: extensions, lower case, without the dot; empty for none. */
  readonly extensions: readonly string[];
}

const ANY: AcceptPlan = {media: 'all', mimeTypes: [], extensions: []};

/** Parses `accept` (a comma-separated string, a list of rules, or nothing: anything). */
export function parseAccept(
  accept: string | readonly string[] | undefined,
): AcceptPlan {
  const rules = (
    typeof accept === 'string' ? accept.split(',') : [...(accept ?? [])]
  )
    .map(rule => rule.trim().toLowerCase())
    .filter(rule => rule !== '');
  if (rules.length === 0) {
    return ANY;
  }
  const mimeTypes = rules.filter(
    rule => !rule.startsWith('.') && rule.includes('/'),
  );
  const extensions = rules
    .filter(rule => rule.startsWith('.') && rule.length > 1)
    .map(rule => rule.slice(1));
  const anyType = mimeTypes.includes('*/*') || mimeTypes.includes('*');
  const images =
    anyType ||
    mimeTypes.some(type => type.startsWith('image/')) ||
    extensions.some(ext => IMAGE_EXTENSIONS.has(ext));
  const videos =
    anyType ||
    mimeTypes.some(type => type.startsWith('video/')) ||
    extensions.some(ext => VIDEO_EXTENSIONS.has(ext));
  const media: FilePickerMedia | null =
    images && videos ? 'all' : images ? 'images' : videos ? 'videos' : null;
  return {
    media,
    mimeTypes: anyType ? [] : mimeTypes,
    extensions: anyType ? [] : extensions,
  };
}
