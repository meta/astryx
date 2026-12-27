// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/FileInput/internal/accept.ts
 * @input FileInput's `accept` (the HTML attribute: `.ext`, `type/*`, `type/subtype`, comma-separated) and the sources a
 *   file picker engine offers
 * @output What a picker is asked for: the photo/camera media `accept` allows (or none), the media types and extensions
 *   the document picker filters by, the sources that make sense here, in menu order, and each source's menu words
 * @position Read by FileInput when it opens a picker. Pure; the parsing itself is the platform's `parseAccept` (one
 *   parser for FileInput and `AstryxFilePicker.pick({accept})`); the natives map types to UTTypes (iOS) or MIME
 *   filters (Android). The rules the picked files are then checked against are in ./validate.ts (core's rules).
 */
import {Platform} from 'react-native';
import {parseAccept} from '../../../platform/src/filePicker/accept';
import type {AcceptPlan} from '../../../platform/src/index';
import type {Strings} from '../../i18n/strings';
import type {FilePickerSource} from '../../platform/capabilities/types';

export type {AcceptPlan};

/** The platform's one `accept` parser (`parseAccept`): FileInput plans its sources from the same result the picker uses. */
export function planAccept(accept: string | undefined): AcceptPlan {
  return parseAccept(accept);
}

/**
 * The sources to offer for a plan, in the engine's order: the photo library when `accept` allows images or videos; the
 * camera when it allows images (it takes photos only: recording video would need a microphone purpose string too);
 * the document picker always (any accepted file can live in Files).
 */
export function sourcesFor(
  offered: readonly FilePickerSource[],
  plan: AcceptPlan,
): FilePickerSource[] {
  return offered.filter(source =>
    source === 'photos'
      ? plan.media !== null
      : source === 'camera'
        ? plan.media === 'images' || plan.media === 'all'
        : true,
  );
}

/** A source's menu words: iOS follows Safari's file input menu; Android names the system pickers. */
export function sourceLabel(
  strings: Strings,
  source: FilePickerSource,
): string {
  if (source === 'photos') {
    return Platform.select({
      ios: strings.photoLibrary,
      default: strings.photosSource,
    });
  }
  if (source === 'camera') {
    return strings.takePhoto;
  }
  return Platform.select({
    ios: strings.chooseFileSource,
    default: strings.filesSource,
  });
}
