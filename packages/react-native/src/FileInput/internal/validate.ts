// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/FileInput/internal/validate.ts
 * @input The files a FileInput holds or a picker returned, its accept/maxSize/maxFiles/isMultiple rules and the strings
 *   catalog
 * @output Core's pick rules (`applyPick`: the accepted files, the new value and one message naming every rejected
 *   file), the first rule an app-passed value breaks (`firstViolation`), picked records as values, byte sizes in words
 * @position Core rejects a picked file that breaks a rule, keeps the others and shows one error status naming each
 *   rejected file; `applyPick` does the same for the native pickers. `firstViolation` checks a value the app passes (a
 *   file it picked with its own module). `accept` follows the HTML attribute: `.ext`, `type/*` or `type/subtype`,
 *   comma-separated, case-insensitive.
 */
import {composeLabel} from '../../internal/a11y';
import {
  formatCountMessage,
  formatMessage,
  type Strings,
} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import type {PickedFile} from '../../platform/capabilities/types';
import type {FileInputFile} from '../FileInput.contract';

export function acceptsFile(
  accept: string | undefined,
  file: FileInputFile,
): boolean {
  if (accept === undefined || accept.trim() === '') {
    return true;
  }
  const name = file.name.toLowerCase();
  const type = (file.type ?? '').toLowerCase();
  return accept
    .split(',')
    .map(rule => rule.trim().toLowerCase())
    .filter(rule => rule !== '')
    .some(rule => {
      if (rule === '*/*' || rule === '*') {
        return true;
      }
      if (rule.startsWith('.')) {
        return name.endsWith(rule);
      }
      if (rule.endsWith('/*')) {
        return type.startsWith(rule.slice(0, -1));
      }
      return type === rule;
    });
}

type SizeStrings = Pick<
  Strings,
  'locale' | 'fileSizeBytes' | 'fileSizeKilobytes' | 'fileSizeMegabytes'
>;

/**
 * A byte count in the catalog's words: bytes, KB or MB with one decimal at most (decimal units, as iOS and Android
 * show file sizes, and iOS Files' capital KB; core divides by 1024). The value is rounded before it is formatted:
 * Hermes ignores the unit style and its fraction digits (it drew "1.485MB" for 1 484 524 bytes).
 */
export function formatBytes(bytes: number, strings: SizeStrings): string {
  const [template, value, digits] =
    bytes >= 1_000_000
      ? [strings.fileSizeMegabytes, bytes / 1_000_000, 1]
      : bytes >= 1_000
        ? [strings.fileSizeKilobytes, bytes / 1_000, 1]
        : [strings.fileSizeBytes, bytes, 0];
  const scale = 10 ** digits;
  const rounded = Math.round(value * scale) / scale;
  // Grouped like every count (1,500 MB).
  const size = formatNumber(strings, rounded, {maximumFractionDigits: digits});
  return formatMessage(template, {size});
}

/** The short kind a row shows beside the size: the extension in capitals (`PDF`, `JPG`), else the media subtype. */
export function fileKind(file: FileInputFile): string | undefined {
  const dot = file.name.lastIndexOf('.');
  if (dot > 0 && dot < file.name.length - 1) {
    return file.name.slice(dot + 1).toUpperCase();
  }
  const subtype = file.type?.split('/')[1];
  return subtype !== undefined && subtype !== ''
    ? subtype.toUpperCase()
    : undefined;
}

/** What a row's leading slot draws: the image itself, or a glyph for the kind of file. */
export function fileVisual(
  file: FileInputFile,
): 'image' | 'video' | 'audio' | 'document' {
  const type = (file.type ?? '').toLowerCase();
  if (type.startsWith('image/')) {
    return 'image';
  }
  if (type.startsWith('video/')) {
    return 'video';
  }
  if (type.startsWith('audio/')) {
    return 'audio';
  }
  return 'document';
}

/** A picked record as a FileInput value: core's `{name, size, type}`, the `uri` the app reads the file from, and a photo's or video's details when the picker gave them. */
export function toFileInputFile(file: PickedFile): FileInputFile {
  const details = {
    ...(file.width !== undefined ? {width: file.width} : null),
    ...(file.height !== undefined ? {height: file.height} : null),
    ...(file.duration !== undefined ? {duration: file.duration} : null),
    ...(file.creationDate !== undefined
      ? {creationDate: file.creationDate}
      : null),
  };
  return {
    name: file.name,
    size: file.size,
    ...(file.type !== undefined && file.type !== '' ? {type: file.type} : null),
    uri: file.uri,
    ...details,
  };
}

export interface FileRules {
  readonly accept?: string | undefined;
  readonly maxSize?: number | undefined;
  readonly maxFiles?: number | undefined;
  readonly isMultiple: boolean;
}

export function firstViolation(
  files: ReadonlyArray<FileInputFile>,
  rules: FileRules,
  strings: Strings,
): string | undefined {
  if (
    rules.isMultiple &&
    rules.maxFiles !== undefined &&
    files.length > rules.maxFiles
  ) {
    return formatCountMessage(strings, strings.tooManyFiles, rules.maxFiles);
  }
  for (const file of files) {
    if (!acceptsFile(rules.accept, file)) {
      return formatMessage(strings.fileTypeNotAccepted, {name: file.name});
    }
    if (rules.maxSize !== undefined && file.size > rules.maxSize) {
      return formatMessage(strings.fileTooLarge, {
        name: file.name,
        size: formatBytes(rules.maxSize, strings),
      });
    }
  }
  return undefined;
}

export interface PickOutcome {
  /** The value after the pick. Unchanged (the same array) when nothing was accepted. */
  readonly value: ReadonlyArray<FileInputFile>;
  /** The picked files that were added, in pick order. */
  readonly added: ReadonlyArray<FileInputFile>;
  /** One message naming every rejected file (core joins them as a list), or undefined when none was rejected. */
  readonly error: string | undefined;
}

/**
 * Applies core's rules to a pick: files `accept` does not match or larger than `maxSize` are rejected, each named in
 * the error. A single field's pick replaces the value; a multiple field's pick is added to the files it holds (a file
 * already held, by uri, is not added twice) and anything over `maxFiles` is dropped with core's count message.
 */
export function applyPick(
  current: ReadonlyArray<FileInputFile>,
  picked: ReadonlyArray<FileInputFile>,
  rules: FileRules,
  strings: Strings,
): PickOutcome {
  const errors: string[] = [];
  let accepted = picked.filter(file => {
    if (acceptsFile(rules.accept, file)) {
      return true;
    }
    errors.push(formatMessage(strings.fileTypeNotAccepted, {name: file.name}));
    return false;
  });
  if (rules.maxSize !== undefined) {
    const maxSize = rules.maxSize;
    accepted = accepted.filter(file => {
      if (file.size <= maxSize) {
        return true;
      }
      errors.push(
        formatMessage(strings.fileTooLarge, {
          name: file.name,
          size: formatBytes(maxSize, strings),
        }),
      );
      return false;
    });
  }
  if (!rules.isMultiple) {
    accepted = accepted.slice(0, 1);
  }
  const held = new Set(
    current
      .map(file => file.uri)
      .filter((uri): uri is string => uri !== undefined),
  );
  if (rules.isMultiple) {
    accepted = accepted.filter(
      file => file.uri === undefined || !held.has(file.uri),
    );
  }
  if (rules.isMultiple && rules.maxFiles !== undefined) {
    const room = Math.max(0, rules.maxFiles - current.length);
    if (accepted.length > room) {
      errors.push(
        formatCountMessage(strings, strings.tooManyFiles, rules.maxFiles),
      );
      accepted = accepted.slice(0, room);
    }
  }
  const error = errors.length > 0 ? composeLabel(strings, errors) : undefined;
  if (accepted.length === 0) {
    return {value: current, added: [], error};
  }
  return {
    value: rules.isMultiple ? [...current, ...accepted] : accepted,
    added: accepted,
    error,
  };
}
