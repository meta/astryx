// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/FileInput/FileInput.doc.mjs) with this library's additions (./FileInput.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   width (CSS length)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream:
//   statusVariant (default by mode: 'attached' in input mode; a dropzone draws an attached status detached, as core does)
//   maxDuration (Core has no video length rule (a browser cannot read a length before a pick); the photo grid can, so it shows longer videos unavailable)
//   onPickFailure (Core reports only rule rejections, through its error status; on a phone a source can also give no files for refused photo or camera access, a source the device lacks or an iCloud item that did not download)
// library additions (core does not document them; offered on iOS and Android): maxDuration, onPickFailure
// type overrides:
//   value (doc type replaced by `FileInputFile[]`, DECISIONS A5)
//   onChange (doc type replaced by `(files: FileInputFile[]) => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the control.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface FileInputFile {
  name: string;
  size: number;
  type?: string;
  uri?: string;
  /** A photo or video: its pixel width as written. */
  width?: number;
  /** A photo or video: its pixel height as written. */
  height?: number;
  /** A photo or video: when it was taken, in milliseconds since 1970 (absent when unknown). */
  creationDate?: number;
  /** A photo or video: its length in seconds (0 for a photo). */
  duration?: number;
  /** A video: a JPEG of its first frame, beside the written file. */
  posterUri?: string;
  /** An item picked from the photo grid: its photo library id (PhotoThumbnail draws it; the grid opens with it selected). */
  assetId?: string;
}

export interface FileInputPickFailure {
  source: 'photos' | 'camera' | 'files';
  reason:
    | 'denied'
    | 'restricted'
    | 'unsupported-source'
    | 'no-window'
    | 'download-failed'
    | 'error';
}

/** FileInput core contract: shared by iOS and Android. */
export interface FileInputCoreProps extends AstryxSharedBaseProps {
  /** Accessible label for the file input. */
  label: string;
  /** Currently selected file(s). Controlled component. */
  value: ReadonlyArray<FileInputFile>;
  /** Callback fired when files are selected or removed. */
  onChange: (files: ReadonlyArray<FileInputFile>) => void;
  /** Accepted file types. Uses the HTML accept attribute format (e.g. "image/*", ".pdf,.doc"). */
  accept?: string;
  /** Whether multiple files can be selected. When true, value and onChange use File[] instead of File. */
  isMultiple?: boolean;
  /** Maximum file size in bytes. Files exceeding this are rejected with an error status. */
  maxSize?: number;
  /** Maximum number of files (only applies when isMultiple is true). */
  maxFiles?: number;
  /** Visually hides the label while keeping it accessible to screen readers. */
  isLabelHidden?: boolean;
  /** Description text displayed between the label and input. */
  description?: string;
  /** Displays an "Optional" indicator next to the label. Mutually exclusive with isRequired. */
  isOptional?: boolean;
  /** Displays a "Required" indicator next to the label and adds a screen-reader-only "Required" description to the trigger (assistive tech does not reliably announce aria-required on the trigger). Mutually exclusive with isOptional. */
  isRequired?: boolean;
  /** Disables the input, preventing interaction and dimming the element. */
  isDisabled?: boolean;
  /** Explains why the input is disabled. With isDisabled, shows a tooltip on hover/keyboard focus and keeps the trigger focusable via aria-disabled (opening the file picker stays blocked). Use this instead of wrapping a disabled FileInput in Tooltip; disabled controls swallow the hover events an external Tooltip needs. */
  disabledMessage?: string;
  /** Puts the input in a loading state, showing a spinner and setting aria-busy. */
  isLoading?: boolean;
  /** Placeholder text shown when no file is selected. */
  placeholder?: string;
  /** Visual mode. 'input' is a compact inline style; 'dropzone' is a larger area with drag-and-drop support. */
  mode?: 'input' | 'dropzone';
  /** Validation status: applies a colored border. If message is provided, displays a floating message below the input. Error type also sets aria-invalid. */
  status?: {type: 'error' | 'warning' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon. Dropzone mode does not support attached, so a dropzone defaults to detached; an explicit attached keeps its released rendering until the next minor release, which resolves it to detached. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Tooltip text displayed in an info icon at the end of the label. */
  labelTooltip?: string;
  /** The longest video a person can pick, in seconds (above 0; 0 or below is ignored). The photo grid shows longer videos unavailable; a longer video from the system photo picker is rejected and named in the error status. */
  maxDuration?: number;
  /** Called when a source gives no files for a reason other than the person cancelling (`denied`, `restricted`, `unsupported-source`, `no-window`, `error`), once when the photo source opens without photo access, and once per picked item that could not be downloaded or written (`download-failed`, `error`). Files core's rules reject reach only the error status. Cancelling calls nothing. */
  onPickFailure?: (failure: FileInputPickFailure) => void;
}

export const FILE_INPUT_CONTRACT: ContractData = {
  name: 'FileInput',
  baseTarget: 'control',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'array', required: true},
    onChange: {kind: 'fn', required: true},
    accept: {kind: 'string', required: false},
    isMultiple: {kind: 'boolean', required: false, default: false},
    maxSize: {kind: 'number', required: false},
    maxFiles: {kind: 'number', required: false},
    isLabelHidden: {kind: 'boolean', required: false, default: false},
    description: {kind: 'string', required: false},
    isOptional: {kind: 'boolean', required: false, default: false},
    isRequired: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    disabledMessage: {kind: 'string', required: false},
    isLoading: {kind: 'boolean', required: false, default: false},
    placeholder: {kind: 'string', required: false},
    mode: {
      kind: 'enum',
      required: false,
      values: ['input', 'dropzone'],
      default: 'input',
    },
    status: {kind: 'record', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached', 'tooltip'],
      default: 'attached',
    },
    labelTooltip: {kind: 'string', required: false},
    maxDuration: {kind: 'number', required: false},
    onPickFailure: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'changeAction',
    'width',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: ['statusVariant', 'maxDuration', 'onPickFailure'],
  typeOverrides: ['value', 'onChange'],
};
