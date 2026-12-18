// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "FileInput",
  displayName: "File Input",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "fileinput",
    "file",
    "upload",
    "drag",
    "drop",
    "dropzone",
    "attachment",
    "browse",
  ],
  usage: {
    description: "FileInput provides file upload with a compact trigger or a larger dropzone-style trigger (no drag and drop here). Use it for single or multiple file selection with built-in validation for file type, size, and count. Pair with validation status for upload feedback.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Picking needs the platform package's file picker (PHPicker, the camera and the document picker on iOS; the Photo Picker and the system file picker on Android). Without it (the web, an app without the platform package, the platform turned off) the trigger is announced unavailable, says so under it, and lists only the files the app passes in.\n- value is a list of file records ({name, size, type, uri}): core's browser File object and its single-file and null forms are not offered (type override). uri is a local copy (iOS: the app's temporary folder) or a content:// grant (Android) for the app to read or upload.\n- changeAction (upload on selection) is web-only: it returns a promise. Start an upload from onChange and show isLoading.\n- No drag and drop: the dropzone is a larger dashed trigger only (phones have no drop target).\n- With several sources a tap opens a menu: on iOS the system menu pulled down from the field (Photo Library, Take Photo, Choose File), else an action sheet; Android offers Photos and Files (no camera source).\n- A multiple field adds each pick to the files it holds and each file has its own Remove (core replaces the selection and has one Clear button). The trigger names the action (Choose, Replace file, Add more files) and the list holds the names; core shows the names in the trigger.\n- The photo source is the Astryx photo grid when the app links the photos capability (it declares photo-library access; the grid asks for it the first time it opens), else the system photo picker, which needs no permission and has no duration filter: a video longer than maxDuration is rejected after the pick. On Android the system picker's items are its grants as they are (their stored metadata is not removed).\n- A written video keeps its stored metadata, and a video row shows its kind glyph rather than a poster (posterUri is not filled yet).\n- Photos come back in their most compatible form (HEIC as JPEG), so an accept of image/heic rejects a library photo; the document picker returns the file as it is.\n- Sizes are in decimal units (1 KB = 1,000 bytes, written KB as iOS Files does), as iOS and Android show them; core divides by 1,024, so maxSize={5 * 1024 * 1024} reads “5.2 MB” here and “5 MB” in core. A size a picker cannot read is 0 bytes.\n- iOS copies each picked file into the app’s temporary folder; the copies are removed before the first pick of the next launch, so an app that keeps a file longer copies it elsewhere.\n- On Android, when the activity is recreated while a picker is open (a font or locale change, Don’t keep activities), the pick still settles and later picks work, but a field that the recreation remounted does not receive the picked files: choose again.\n- An attached status sits under the file list, not joined to the trigger box; a dropzone resolves attached to detached (core’s next-minor rule, applied now).\n- disabledMessage shows on a long press of the trigger and is its accessibility hint; core shows it on hover and keyboard focus.\n\nNative additions: camera/photo sources.",
    bestPractices: [
      {
        guidance: true,
        description: "Always specify an accept prop to guide users toward valid file types.",
      },
      {
        guidance: true,
        description: "Use maxSize and maxFiles to prevent oversized uploads; the component handles validation and error display automatically.",
      },
      {
        guidance: true,
        description: "Add a description to communicate constraints like file size limits or accepted formats.",
      },
      {
        guidance: true,
        description: "For an immediate upload, start it from onChange and show isLoading while it runs (core’s changeAction is not offered here).",
      },
      {
        guidance: false,
        description: "Don't use FileInput for directory or folder uploads; that is not supported in v1.",
      },
      {
        guidance: false,
        description: "Don't avoid dropzone mode unless space is constrained: its larger trigger is easier to find and press.",
      },
      {
        guidance: false,
        description: "Don't wrap a disabled FileInput in Tooltip to explain why it's disabled. Use the disabledMessage prop instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessible label for the file input.",
      required: true,
    },
    {
      name: "value",
      type: "ReadonlyArray<FileInputFile>",
      description: "Currently selected file(s). Controlled component.",
      required: true,
    },
    {
      name: "onChange",
      type: "(files: ReadonlyArray<FileInputFile>) => void",
      description: "Callback fired when files are selected or removed.",
      required: true,
    },
    {
      name: "accept",
      type: "string",
      description: "Accepted file types. Takes MIME types and file extensions (e.g. \"image/*\", \".pdf,.doc\").",
    },
    {
      name: "isMultiple",
      type: "boolean",
      description: "Whether multiple files can be selected. When true, value and onChange use File[] instead of File.",
      default: "false",
    },
    {
      name: "maxSize",
      type: "number",
      description: "Maximum file size in bytes. Files exceeding this are rejected with an error status.",
    },
    {
      name: "maxFiles",
      type: "number",
      description: "Maximum number of files (only applies when isMultiple is true).",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hides the label while keeping it accessible to screen readers.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Description text displayed between the label and input.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Displays an \"Optional\" indicator next to the label. Mutually exclusive with isRequired.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Displays a \"Required\" indicator next to the label and adds a screen-reader-only \"Required\" description to the trigger. Mutually exclusive with isOptional.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the input, preventing interaction and dimming the element.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the input is disabled. With isDisabled, shows a tooltip and keeps the trigger focusable (opening the file picker stays blocked). Use this instead of wrapping a disabled FileInput in Tooltip; disabled controls swallow the hover events an external Tooltip needs.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Puts the input in a loading state, showing a spinner and announcing it as busy.",
      default: "false",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown when no file is selected.",
    },
    {
      name: "mode",
      type: "'input' | 'dropzone'",
      description: "Visual mode. 'input' is a compact inline style; 'dropzone' is a larger dashed trigger (no drag and drop: phones have no drop target).",
      default: "'input'",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message?: string}",
      description: "Validation status: applies a colored border. If message is provided, displays a floating message below the input. Error type also marks it invalid for screen readers.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon. Dropzone mode does not support attached, so a dropzone defaults to detached; an explicit attached keeps its released rendering until the next minor release, which resolves it to detached.",
      default: "'attached'",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text displayed in an info icon at the end of the label.",
    },
    {
      name: "maxDuration",
      type: "number",
      description: "The longest video a person can pick, in seconds (above 0; 0 or below is ignored). The photo grid shows longer videos unavailable; a longer video from the system photo picker is rejected and named in the error status.",
    },
    {
      name: "onPickFailure",
      type: "(failure: FileInputPickFailure) => void",
      description: "Called when a source gives no files for a reason other than the person cancelling (`denied`, `restricted`, `unsupported-source`, `no-window`, `error`), once when the photo source opens without photo access, and once per picked item that could not be downloaded or written (`download-failed`, `error`). Files core's rules reject reach only the error status. Cancelling calls nothing.",
    },
  ],
  examples: [],
};
