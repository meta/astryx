// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for MultiSelector (rn-library.md section 4). No runtime.
import type {MultiSelectorProps} from './MultiSelector';
import type {MultiSelectorChangeArg} from './internal/change';

const options = [
  {value: 'a', label: 'A'},
  {value: 'b', disabled: true},
];
const onChange = (
  _value: ReadonlyArray<string>,
  _change: MultiSelectorChangeArg,
) => undefined;

export const accepted: MultiSelectorProps[] = [
  {
    label: 'Fruit',
    options,
    value: [],
    onChange: (_value: ReadonlyArray<string>) => undefined,
  },
  {
    label: 'Fruit',
    options,
    value: ['a'],
    onChange,
    placeholder: 'Pick',
    size: 'sm',
    variant: 'secondary',
    triggerDisplay: 'badges',
    maxBadges: 2,
    hasSelectAll: true,
    selectAllLabel: 'All',
    hasSearch: true,
    searchPlaceholder: 'Find',
    emptyText: 'None',
    emptySearchText: 'No match',
    hasCreate: true,
    isDisabled: false,
    isReadOnly: false,
    disabledMessage: 'x',
    isLabelHidden: false,
    description: 'd',
    isOptional: true,
    isRequired: false,
    isLoading: false,
    status: {type: 'success'},
    statusVariant: 'attached',
    indicatorPosition: 'end',
    presentation: 'adaptive',
    startIcon: 'funnel',
    hasClear: true,
    isDefaultOpen: false,
    onOpenChange: (_isOpen: boolean) => undefined,
    id: 'm',
    isHidden: false,
  },
];

export const rejected: MultiSelectorProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required (controlled only)
  {label: 'x', options, onChange},
  // prettier-ignore
  // @ts-expect-error onChange is required
  {label: 'x', options, value: []},
  // prettier-ignore
  // @ts-expect-error value is a list of strings
  {label: 'x', options, value: 'a', onChange},
  // prettier-ignore
  // @ts-expect-error options are objects; core's plain strings have no portable form
  {label: 'x', options: ['a'], value: [], onChange},
  // prettier-ignore
  // @ts-expect-error triggerDisplay is a closed set
  {label: 'x', options, value: [], onChange, triggerDisplay: 'chips'},
  // prettier-ignore
  // @ts-expect-error formatValue is web-only (returns words)
  {label: 'x', options, value: [], onChange, formatValue: () => 'x'},
  // prettier-ignore
  // @ts-expect-error changeAction is web-only (returns a promise)
  {label: 'x', options, value: [], onChange, changeAction: () => undefined},
  // prettier-ignore
  // @ts-expect-error renderOption is web-only
  {label: 'x', options, value: [], onChange, renderOption: () => null},
  // prettier-ignore
  // @ts-expect-error renderTrigger is web-only
  {label: 'x', options, value: [], onChange, renderTrigger: () => null},
  // prettier-ignore
  // @ts-expect-error handleRef is web-only
  {label: 'x', options, value: [], onChange, handleRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error htmlName is web-only
  {label: 'x', options, value: [], onChange, htmlName: 'x'},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', options, value: [], onChange, width: 100},
  // prettier-ignore
  // @ts-expect-error onClick is web-only (DOM event)
  {label: 'x', options, value: [], onChange, onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onFocus is web-only (DOM event)
  {label: 'x', options, value: [], onChange, onFocus: () => undefined},
  // prettier-ignore
  // @ts-expect-error onKeyDown is web-only (DOM event)
  {label: 'x', options, value: [], onChange, onKeyDown: () => undefined},
  // prettier-ignore
  // @ts-expect-error containerXstyle is web-only
  {label: 'x', options, value: [], onChange, containerXstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', options, value: [], onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a prop
  {label: 'x', options, value: [], onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {label: 'x', options, value: [], onChange, testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', options, value: [], onChange, accessibilityLabel: 'x'},
];
