// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ExampleState} from '../examples/types';
import {FileInput, type FileInputProps} from './FileInput';
import {FILE_INPUT_CONTRACT, type FileInputFile} from './FileInput.contract';

const REPORT: FileInputFile = {
  name: 'quarterly-report.pdf',
  size: 482_000,
  type: 'application/pdf',
};
const PHOTOS: FileInputFile[] = [
  {name: 'beach.jpg', size: 2_400_000, type: 'image/jpeg'},
  {name: 'sunset.png', size: 860_000, type: 'image/png'},
];
const CLIP: FileInputFile = {
  name: 'site-walkthrough.mov',
  size: 18_300_000,
  type: 'video/quicktime',
};
const LIBRARY_PICKS: FileInputFile[] = [
  {
    name: 'Photo 2026-11-03 at 14.05.09.jpg',
    size: 2_100_000,
    type: 'image/jpeg',
    width: 4032,
    height: 3024,
    creationDate: Date.UTC(2026, 10, 3, 22, 5, 9),
    duration: 0,
  },
  {
    name: 'Video 2026-11-02 at 09.41.30.mp4',
    size: 14_800_000,
    type: 'video/mp4',
    width: 1920,
    height: 1080,
    creationDate: Date.UTC(2026, 10, 2, 17, 41, 30),
    duration: 42,
  },
];
const SCAN: FileInputFile = {
  name: 'signed-form-scan.png',
  size: 3_100_000,
  type: 'image/png',
};

/** Every example keeps its files in example state, so picking and removing work on the page. */
const controlled =
  (fallback: string) =>
  (props: Partial<FileInputProps>, state: ExampleState<FileInputProps>) => {
    const [value, setValue] = state.useValue('value', props.value ?? []);
    return (
      <FileInput
        {...props}
        label={props.label ?? fallback}
        value={value ?? []}
        onChange={setValue}
      />
    );
  };

export const examples = defineExamples<FileInputProps>({
  name: 'FileInput',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: "Picking needs the platform package's file picker (PHPicker, the camera and the document picker on iOS; the Photo Picker and the system file picker on Android). Without it (the web, an app without the platform package, the platform turned off) the trigger is announced unavailable, says so under it, and lists only the files the app passes in.",
    },
    {
      kind: 'missing',
      text: "value is a list of file records ({name, size, type, uri}): core's browser File object and its single-file and null forms are not offered (type override). uri is a local copy (iOS: the app's temporary folder) or a content:// grant (Android) for the app to read or upload.",
    },
    {
      kind: 'missing',
      text: 'changeAction (upload on selection) is web-only: it returns a promise. Start an upload from onChange and show isLoading.',
    },
    {
      kind: 'platform',
      text: 'No drag and drop: the dropzone is a larger dashed trigger only (phones have no drop target).',
    },
    {
      kind: 'platform',
      text: 'With several sources a tap opens a menu: on iOS the system menu pulled down from the field (Photo Library, Take Photo, Choose File), else an action sheet; Android offers Photos and Files (no camera source).',
    },
    {
      kind: 'platform',
      text: 'A multiple field adds each pick to the files it holds and each file has its own Remove (core replaces the selection and has one Clear button). The trigger names the action (Choose, Replace file, Add more files) and the list holds the names; core shows the names in the trigger.',
    },
    {
      kind: 'platform',
      text: "The photo source is the Astryx photo grid when the app links the photos capability (it declares photo-library access; the grid asks for it the first time it opens), else the system photo picker, which needs no permission and has no duration filter: a video longer than maxDuration is rejected after the pick. On Android the system picker's items are its grants as they are (their stored metadata is not removed).",
    },
    {
      kind: 'missing',
      text: 'A written video keeps its stored metadata, and a video row shows its kind glyph rather than a poster (posterUri is not filled yet).',
    },
    {
      kind: 'platform',
      text: 'Photos come back in their most compatible form (HEIC as JPEG), so an accept of image/heic rejects a library photo; the document picker returns the file as it is.',
    },
    {
      kind: 'platform',
      text: 'Sizes are in decimal units (1 KB = 1,000 bytes, written KB as iOS Files does), as iOS and Android show them; core divides by 1,024, so maxSize={5 * 1024 * 1024} reads “5.2 MB” here and “5 MB” in core. A size a picker cannot read is 0 bytes.',
    },
    {
      kind: 'platform',
      text: 'iOS copies each picked file into the app’s temporary folder; the copies are removed before the first pick of the next launch, so an app that keeps a file longer copies it elsewhere.',
    },
    {
      kind: 'missing',
      text: 'On Android, when the activity is recreated while a picker is open (a font or locale change, Don’t keep activities), the pick still settles and later picks work, but a field that the recreation remounted does not receive the picked files: choose again.',
    },
    {
      kind: 'platform',
      text: 'An attached status sits under the file list, not joined to the trigger box; a dropzone resolves attached to detached (core’s next-minor rule, applied now).',
    },
    {
      kind: 'platform',
      text: 'disabledMessage shows on a long press of the trigger and is its accessibility hint; core shows it on hover and keyboard focus.',
    },
  ],
  nativeAdditions: ['camera/photo sources'],
  platforms: ['ios', 'android'],
  grid: ['mode'],
  examples: [
    {
      id: 'default',
      title: 'Attachment',
      description:
        'One file from the photo library, the camera or Files; choosing again replaces it.',
      props: {
        ...seed<FileInputProps>('FileInput', FILE_INPUT_CONTRACT),
        label: 'Attachment',
        value: [],
      },
      render: controlled('Attachment'),
    },
    {
      id: 'images',
      title: 'Images only',
      description:
        'accept="image/*": the menu offers the photo library and the camera, and Files filtered to images.',
      props: {
        label: 'Profile photo',
        accept: 'image/*',
        description: 'JPEG, PNG or HEIC',
        value: [],
      },
      render: controlled('Profile photo'),
    },
    {
      id: 'multiple',
      title: 'Several files',
      description:
        'Each pick adds to the list, up to five files; each row shows the file and has its own Remove.',
      props: {
        label: 'Site photos and documents',
        isMultiple: true,
        maxFiles: 5,
        value: [...PHOTOS, CLIP, REPORT],
      },
      render: controlled('Site photos and documents'),
    },
    {
      id: 'photos',
      title: 'Photos and videos',
      description:
        'accept="image/*,video/*": the photo library is a grid with selection order, up to ten items and videos up to a minute.',
      props: {
        label: 'Photos and videos',
        accept: 'image/*,video/*',
        isMultiple: true,
        maxFiles: 10,
        maxDuration: 60,
        value: LIBRARY_PICKS,
      },
      render: controlled('Photos and videos'),
    },
    {
      id: 'validation',
      title: 'Validation error',
      description:
        'PDF only, up to 1 MB; the error names the file that breaks a rule.',
      props: {
        label: 'Signed form',
        accept: '.pdf,application/pdf',
        maxSize: 1_000_000,
        value: [SCAN],
      },
      render: controlled('Signed form'),
    },
    {
      id: 'disabled',
      title: 'Disabled',
      description:
        'No picker opens and files cannot be removed; a long press shows the reason.',
      props: {
        label: 'Attachment',
        isDisabled: true,
        disabledMessage: 'Uploads are closed',
        value: [REPORT],
      },
      render: controlled('Attachment'),
    },
  ],
  stories: [
    {id: 'with-file', label: 'With a file', props: {value: [REPORT]}},
    {
      id: 'placeholder',
      label: 'Placeholder',
      props: {placeholder: 'Add a PDF'},
    },
    {
      id: 'description',
      label: 'Description',
      props: {description: 'PDF or Word, up to 5 MB'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'Shared with your manager'},
    },
    {
      id: 'loading',
      label: 'Loading',
      props: {isLoading: true, value: [REPORT]},
    },
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Attach the signed form'}},
    },
    {
      id: 'detached-warning',
      label: 'Warning, detached message',
      props: {
        statusVariant: 'detached',
        status: {type: 'warning', message: 'Large files take longer'},
      },
    },
    {
      id: 'tooltip-success',
      label: 'Success, tooltip message',
      props: {
        statusVariant: 'tooltip',
        status: {type: 'success', message: 'Uploaded'},
        value: [REPORT],
      },
    },
    {
      id: 'multiple-dropzone',
      label: 'Several files, empty dropzone',
      example: 'multiple',
      props: {mode: 'dropzone', value: []},
    },
    {
      id: 'validation-too-large',
      label: 'File too large',
      example: 'validation',
      props: {value: [REPORT], maxSize: 100_000},
    },
    {id: 'loading-empty', label: 'Loading, no files', props: {isLoading: true}},
    {
      id: 'disabled-empty',
      label: 'Disabled, no files',
      example: 'disabled',
      props: {value: []},
    },
    {
      id: 'error-no-message',
      label: 'Error with no message',
      props: {status: {type: 'error'}},
    },
    {
      id: 'error-disabled',
      label: 'Error and disabled',
      example: 'disabled',
      props: {status: {type: 'error', message: 'Attach the signed form'}},
    },
    {
      id: 'everything',
      label: 'Required, description, tooltip and a file',
      props: {
        isRequired: true,
        description: 'PDF or Word, up to 5 MB',
        labelTooltip: 'Shared with your manager',
        value: [REPORT],
      },
    },
    {
      id: 'dropzone-with-files',
      label: 'Dropzone with files',
      example: 'multiple',
      props: {mode: 'dropzone'},
    },
    {
      id: 'dropzone-disabled',
      label: 'Dropzone, disabled',
      example: 'disabled',
      props: {mode: 'dropzone'},
    },
    {
      id: 'dropzone-error',
      label: 'Dropzone, error',
      props: {
        mode: 'dropzone',
        status: {type: 'error', message: 'Attach the signed form'},
      },
    },
    {
      id: 'zero-byte-file',
      label: 'Empty file (0 bytes)',
      props: {value: [{name: 'notes.txt', size: 0, type: 'text/plain'}]},
    },
    {
      id: 'huge-file',
      label: 'Very large file (5 GB)',
      props: {
        value: [
          {
            name: 'site-survey-drone-footage.mov',
            size: 5_368_709_120,
            type: 'video/quicktime',
          },
        ],
      },
    },
    {
      id: 'unknown-type',
      label: 'File with no type',
      props: {value: [{name: 'README', size: 2_048}]},
    },
    {
      id: 'long-file-name',
      label: 'Long file name',
      props: {
        value: [
          {
            name: 'Quarterly revenue and retention report for the northern region, final version approved by finance (March 2026).pdf',
            size: 482_000,
            type: 'application/pdf',
          },
        ],
      },
    },
    {
      id: 'unbroken-file-name',
      label: 'Unbroken file name',
      props: {
        value: [
          {
            name: 'quarterly_revenue_retention_report_northern_region_final_approved_2026_03_21_v12.pdf',
            size: 482_000,
            type: 'application/pdf',
          },
        ],
      },
    },
    {
      id: 'non-latin-file-names',
      label: 'Chinese and Arabic file names',
      example: 'multiple',
      props: {
        value: [
          {name: '季度报告.pdf', size: 482_000, type: 'application/pdf'},
          {
            name: 'تقرير ربع سنوي.docx',
            size: 120_000,
            type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          },
        ],
      },
    },
    {
      id: 'max-files-reached',
      label: 'At the five-file limit',
      example: 'multiple',
      props: {value: [...PHOTOS, CLIP, REPORT, SCAN]},
    },
    {
      id: 'over-max-files',
      label: 'Over the five-file limit',
      example: 'multiple',
      props: {
        value: [
          ...PHOTOS,
          CLIP,
          REPORT,
          SCAN,
          {name: 'floor-plan.pdf', size: 640_000, type: 'application/pdf'},
          {name: 'permit.pdf', size: 210_000, type: 'application/pdf'},
        ],
      },
    },
    {
      id: 'many-files',
      label: '25 files',
      example: 'multiple',
      props: {
        maxFiles: 30,
        value: Array.from({length: 25}, (_, index) => ({
          name: `site-photo-${String(index + 1).padStart(2, '0')}.jpg`,
          size: 1_200_000 + index * 37_000,
          type: 'image/jpeg',
        })),
      },
    },
    {
      id: 'one-file-limit',
      label: 'Several allowed, limit of one',
      example: 'multiple',
      props: {maxFiles: 1, value: [REPORT]},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Signed copy of the contractor agreement, including every amendment and the insurance certificate',
        isRequired: true,
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Upload the signed agreement as a single PDF. Scans are fine if every page is legible; photos of individual pages are not accepted, and files over 10 MB are rejected by the server.',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder:
          'Choose the signed agreement from your photo library, the camera or Files',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'This file is a photo of a single page. Upload the whole signed agreement as one PDF so legal can check every page and the signatures.',
        },
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label and description',
      props: {
        label: '附件',
        description: 'PDF 或 Word，最大 5 MB',
        placeholder: '添加文件',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label and description',
      props: {label: 'مرفق', description: 'PDF أو Word، حتى ٥ ميغابايت'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        label: 'Attachment 附件 مرفق',
        status: {type: 'error', message: 'Attach 请附加 أرفق'},
      },
    },
    {
      id: 'many-accepted-types',
      label: 'Many accepted types',
      props: {
        accept:
          '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.odt,.ods,image/*,video/*',
        description: 'Documents, spreadsheets, slides, images or videos',
      },
    },
  ],
});
