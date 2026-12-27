// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for PowerSearch (rn-library.md section 4). No runtime.
import {ISSUE_CONFIG, STATUS_OPEN} from './internal/samples';
import type {PowerSearchFilter} from './PowerSearch.contract';
import type {PowerSearchProps} from './PowerSearch';

const onChange = (
  _filters: ReadonlyArray<PowerSearchFilter>,
  _changeType: 'add' | 'edit' | 'remove',
  _index: number,
) => undefined;
const required = {config: ISSUE_CONFIG, filters: [STATUS_OPEN], onChange};

export const accepted: PowerSearchProps[] = [
  required,
  {
    ...required,
    label: 'Filter issues',
    isLabelHidden: false,
    placeholder: 'Filter…',
    hasAutoFocus: false,
    hasClear: false,
    isReadOnly: false,
    isDisabled: false,
    disabledMessage: 'x',
    status: {type: 'warning', message: 'w'},
    statusVariant: 'detached',
    maxTokenLength: 30,
    maxOperatorMenuItems: 5,
    maxSearchResults: 5,
    menuWidth: 280,
    popoverSaveButtonLabel: 'Save',
    timezoneID: 'UTC',
    size: 'lg',
    tokenOverflowBehavior: 'unfocusedInline',
    presentation: 'adaptive',
    startIcon: 'search',
    endContent: null,
    resultCount: '24 issues',
    id: 'p',
    isHidden: false,
  },
];

export const rejected: PowerSearchProps[] = [
  // prettier-ignore
  // @ts-expect-error config is required
  {filters: [], onChange},
  // prettier-ignore
  // @ts-expect-error filters is required (controlled only)
  {config: ISSUE_CONFIG, onChange},
  // prettier-ignore
  // @ts-expect-error changeType is a closed set
  {...required, onChange: (_filters: ReadonlyArray<PowerSearchFilter>, _changeType: 'move') => undefined},
  // prettier-ignore
  // @ts-expect-error statusVariant has no tooltip form here (core: attached | detached)
  {...required, statusVariant: 'tooltip'},
  // prettier-ignore
  // @ts-expect-error resultCount is the string form (core's number arm has no portable union)
  {...required, resultCount: 24},
  // prettier-ignore
  // @ts-expect-error handleRef is web-only
  {...required, handleRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error onFocus is web-only (DOM event)
  {...required, onFocus: () => undefined},
  // prettier-ignore
  // @ts-expect-error onBlur is web-only (DOM event)
  {...required, onBlur: () => undefined},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {...required, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error startIcon takes an icon name
  {...required, startIcon: {}},
  // prettier-ignore
  // @ts-expect-error presentation takes core's three values only
  {...required, presentation: 'sheet'},
  // prettier-ignore
  // @ts-expect-error the experimental spelling is gone (core main: presentation is a stable prop)
  {...required, experimental: {presentation: 'popover'}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {...required, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a prop
  {...required, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {...required, testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {...required, accessibilityLabel: 'x'},
];
