// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `useFilePicker()`: the system pickers through the platform's `AstryxFilePicker`, as FileInput (and any app attachment
 * button) use them. `sources` lists what this device offers now, in menu order (empty without the native module, in
 * Jest, on the web, and under the provider's `isPlatformEnabled={false}`); `pick(request, events?)` presents one picker
 * and resolves the platform's `PickFilesResult` (`{ok: true, files}`, `cancelled`, or the reason), never rejects. The
 * calling surface's root tag is filled in when the request has none, so the picker presents over this surface (the
 * Another runtime presents over itself). A picker asked for while a sheet is still leaving waits until it
 * has left (gap gap-art-sheet-then-picker).
 */
import React from 'react';
import {AstryxFilePicker} from '../../../platform/src/filePicker/filePicker';
import {fail} from '../../../platform/src/result';
import type {
  FilePickerEvents,
  FilePickerReason,
  FilePickerRequest,
  FilePickerSource,
  PickFilesResult,
} from '../../../platform/src/index';
import {
  presentationMayWait,
  whenPresentationsSettle,
} from '../presentationSettle';
import {useSurfaceRootTag} from '../surface';
import {probe, usePlatformEnabled} from './context';
import {reportUnknownProps, withoutCheck} from '../../../platform/src/warnings';

export interface FilePicker {
  /** The platform's probe under the provider's switch and at least one source: false means FileInput draws its not-available form. */
  readonly isAvailable: boolean;
  /** The sources offered here, in menu order. Empty when unavailable. */
  readonly sources: readonly FilePickerSource[];
  /** Never rejects: a platform failure resolves `error` with its message; unavailable resolves `no-module`. */
  pick(
    request: FilePickerRequest,
    events?: FilePickerEvents,
  ): Promise<PickFilesResult>;
}

function safeSources(): readonly FilePickerSource[] {
  try {
    return AstryxFilePicker.sources();
  } catch {
    return [];
  }
}

/** The file picker in effect (see the file comment). */
export function useFilePicker(): FilePicker {
  const isPlatformEnabled = usePlatformEnabled();
  const rootTag = useSurfaceRootTag();
  return React.useMemo(() => {
    const sources =
      isPlatformEnabled && probe(() => AstryxFilePicker.isAvailable())
        ? safeSources()
        : [];
    const isAvailable = sources.length > 0;
    return {
      isAvailable,
      sources,
      pick: async (
        request: FilePickerRequest,
        events?: FilePickerEvents,
      ): Promise<PickFilesResult> => {
        // The hook checks the request under the name the app called; the picker skips its check for this call. A request
        // without a root tag gets the surface's, in a new object.
        if (__DEV__) {
          reportUnknownProps('useFilePicker().pick', request);
        }
        const sent =
          request.rootTag === undefined && rootTag !== undefined
            ? {...request, rootTag}
            : request;
        // Only the platform being off is answered here (as if the module were absent); the object answers for itself
        // otherwise (`no-module`, `unsupported-source`, …).
        if (!isPlatformEnabled) {
          return fail<FilePickerReason>(
            'no-module',
            'The platform is off (AstryxCapabilitiesProvider isPlatformEnabled={false}).',
          );
        }
        try {
          if (presentationMayWait()) {
            await whenPresentationsSettle();
          }
          return await withoutCheck('AstryxFilePicker.pick', () =>
            AstryxFilePicker.pick(sent, events),
          );
        } catch (error) {
          return fail<FilePickerReason>(
            'error',
            error instanceof Error ? error.message : String(error),
          );
        }
      },
    };
  }, [isPlatformEnabled, rootTag]);
}
