// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for FileInput (rn-library.md section 4): core props plus id/isHidden. No runtime.
import type {FileInputProps} from './FileInput';
import type {FileInputFile} from './FileInput.contract';

const onChange = (_files: ReadonlyArray<FileInputFile>) => undefined;

export const accepted: FileInputProps[] = [
  {label: 'Attachment', value: [], onChange},
  {
    label: 'x',
    value: [{name: 'a.pdf', size: 1, type: 'application/pdf'}],
    onChange,
    accept: '.pdf',
    isMultiple: true,
    maxSize: 10,
    maxFiles: 2,
    isLabelHidden: true,
    description: 'x',
    isOptional: true,
    isRequired: false,
    isDisabled: true,
    disabledMessage: 'x',
    isLoading: true,
    placeholder: 'x',
    mode: 'dropzone',
    status: {type: 'error', message: 'x'},
    statusVariant: 'tooltip',
    labelTooltip: 'x',
    id: 'f',
    isHidden: false,
  },
];

export const rejected: FileInputProps[] = [
  // prettier-ignore
  // @ts-expect-error onChange is required (controlled only)
  {label: 'x', value: []},
  // prettier-ignore
  // @ts-expect-error value is a list of file records, never null (core's null arm is not offered)
  {label: 'x', value: null, onChange},
  // prettier-ignore
  // @ts-expect-error a file record has a name and a size
  {label: 'x', value: [{uri: 'file:///a'}], onChange},
  // prettier-ignore
  // @ts-expect-error mode is input | dropzone
  {label: 'x', value: [], onChange, mode: 'area'},
  // prettier-ignore
  // @ts-expect-error statusVariant is attached | detached | tooltip
  {label: 'x', value: [], onChange, statusVariant: 'inline'},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {label: 'x', value: [], onChange, changeAction: async () => undefined},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', value: [], onChange, width: 200},
  // prettier-ignore
  // @ts-expect-error controlXstyle is web-only
  {label: 'x', value: [], onChange, controlXstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: [], onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', value: [], onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', value: [], onChange, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', value: [], onChange, accessibilityLabel: 'x'},
];
