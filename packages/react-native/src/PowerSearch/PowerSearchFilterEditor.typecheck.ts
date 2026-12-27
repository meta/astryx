// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for PowerSearchFilterEditor (rn-library.md section 4). No runtime.
import {ISSUE_CONFIG, STATUS_OPEN} from './internal/samples';
import type {PowerSearchFilter} from './PowerSearch.contract';
import type {PowerSearchFilterEditorProps} from './PowerSearchFilterEditor';

const required = {
  config: ISSUE_CONFIG,
  filter: STATUS_OPEN,
  mode: 'edit' as const,
  onSave: (_filter: PowerSearchFilter) => undefined,
  onCancel: () => undefined,
};

export const accepted: PowerSearchFilterEditorProps[] = [
  required,
  {
    ...required,
    mode: 'add',
    saveButtonLabel: 'Add',
    isReadOnly: true,
    id: 'e',
    isHidden: false,
  },
];

export const rejected: PowerSearchFilterEditorProps[] = [
  // prettier-ignore
  // @ts-expect-error mode is required
  {config: ISSUE_CONFIG, filter: STATUS_OPEN, onSave: required.onSave, onCancel: required.onCancel},
  // prettier-ignore
  // @ts-expect-error mode is add or edit
  {...required, mode: 'remove'},
  // prettier-ignore
  // @ts-expect-error onSave receives the filter, not an event
  {...required, onSave: (event: {nativeEvent: unknown}) => event.nativeEvent},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {...required, style: {}},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {...required, testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {...required, accessibilityLabel: 'x'},
];
