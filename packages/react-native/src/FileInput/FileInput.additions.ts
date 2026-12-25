// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for FileInput (rn-library.md section 4; authored by A §1.2: upstream has no components/FileInput.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'FileInput',
  /** The trigger: the one element a screen reader reaches (input fields route base props to their control). */
  baseTarget: 'control',
  /**
   * core's `File | File[] | null` names the browser's File object and mixes a single item with a list, so upstream
   * would leave the field with no value at all. Here the value is always a list of portable file records (empty for
   * none, one item when isMultiple is false); the single-File and null arms are lost (DECISIONS I2).
   */
  /** Core documents the default by mode ('attached' in input mode, 'detached' in dropzone mode); the record keeps the input-mode value. */
  libraryDefaults: {statusVariant: 'attached'},
  divergesFromUpstream: {
    statusVariant:
      "default by mode: 'attached' in input mode; a dropzone draws an attached status detached, as core does",
    maxDuration:
      'Core has no video length rule (a browser cannot read a length before a pick); the photo grid can, so it shows longer videos unavailable',
    onPickFailure:
      'Core reports only rule rejections, through its error status; on a phone a source can also give no files for refused photo or camera access, a source the device lacks or an iCloud item that did not download',
  },
  libraryProps: {
    maxDuration: {
      type: {kind: 'number'},
      optional: true,
      doc: 'The longest video a person can pick, in seconds (above 0; 0 or below is ignored). The photo grid shows longer videos unavailable; a longer video from the system photo picker is rejected and named in the error status.',
    },
    onPickFailure: {
      type: {kind: 'fn', args: [{kind: 'named', name: 'FileInputPickFailure'}]},
      params: ['failure'],
      optional: true,
      doc: "Called when a source gives no files for a reason other than the person cancelling (`denied`, `restricted`, `unsupported-source`, `no-window`, `error`), once when the photo source opens without photo access, and once per picked item that could not be downloaded or written (`download-failed`, `error`). Files core's rules reject reach only the error status. Cancelling calls nothing.",
    },
  },
  typeOverrides: {
    value: 'FileInputFile[]',
    onChange: '(files: FileInputFile[]) => void',
  },
  types: {
    /**
     * What a selected file is on every platform: core's name, size in bytes and, when known, media type, plus the
     * local `uri` a native picker gives (iOS `file://` in the app's temporary directory, Android a `content://` grant)
     * so the app can read or upload the file. A file the app passes in may leave `uri` out.
     */
    FileInputFile: {
      name: {type: {kind: 'string'}},
      size: {type: {kind: 'number'}},
      type: {type: {kind: 'string'}, optional: true},
      uri: {type: {kind: 'string'}, optional: true},
      width: {
        type: {kind: 'number'},
        optional: true,
        doc: 'A photo or video: its pixel width as written.',
      },
      height: {
        type: {kind: 'number'},
        optional: true,
        doc: 'A photo or video: its pixel height as written.',
      },
      creationDate: {
        type: {kind: 'number'},
        optional: true,
        doc: 'A photo or video: when it was taken, in milliseconds since 1970 (absent when unknown).',
      },
      duration: {
        type: {kind: 'number'},
        optional: true,
        doc: 'A photo or video: its length in seconds (0 for a photo).',
      },
      posterUri: {
        type: {kind: 'string'},
        optional: true,
        doc: 'A video: a JPEG of its first frame, beside the written file.',
      },
      assetId: {
        type: {kind: 'string'},
        optional: true,
        doc: 'An item picked from the photo grid: its photo library id (PhotoThumbnail draws it; the grid opens with it selected).',
      },
    },
    /** Why a source gave no files, or why one picked item was not written (`onPickFailure`). */
    FileInputPickFailure: {
      source: {type: {kind: 'enum', values: ['photos', 'camera', 'files']}},
      reason: {
        type: {
          kind: 'enum',
          values: [
            'denied',
            'restricted',
            'unsupported-source',
            'no-window',
            'download-failed',
            'error',
          ],
        },
      },
    },
  },
};
