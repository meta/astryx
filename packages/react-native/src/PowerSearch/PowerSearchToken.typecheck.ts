// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for PowerSearchToken (rn-library.md section 4). No runtime.
import type {PowerSearchTokenProps} from './PowerSearchToken';
import {ISSUE_CONFIG, STATUS_OPEN} from './internal/samples';

const field = ISSUE_CONFIG.fields[0]!;
const operator = field.operators[0]!;
const required = {
  config: ISSUE_CONFIG,
  filter: STATUS_OPEN,
  field,
  operator,
  maxLength: 40,
};

export const accepted: PowerSearchTokenProps[] = [
  required,
  {
    ...required,
    onClick: () => undefined,
    onRemove: () => undefined,
    isDisabled: true,
    id: 't',
    isHidden: false,
  },
];

export const rejected: PowerSearchTokenProps[] = [
  // prettier-ignore
  // @ts-expect-error maxLength is required
  {config: ISSUE_CONFIG, filter: STATUS_OPEN, field, operator},
  // prettier-ignore
  // @ts-expect-error field is a field record, not its key
  {...required, field: 'status'},
  // prettier-ignore
  // @ts-expect-error onClick is a press with no event
  {...required, onClick: (event: {stopPropagation(): void}) => event.stopPropagation()},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {...required, style: {}},
  // onPress is the same press as onClick: either name type-checks
  {...required, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {...required, testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {...required, accessibilityLabel: 'x'},
];
