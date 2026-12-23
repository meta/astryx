// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Typeahead (rn-library.md section 4). No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import type {SearchSource} from '../internal/searchSource';
import {Typeahead, type TypeaheadProps} from './Typeahead';

const searchSource: SearchSource = {search: () => []};
const onChange = () => undefined;

export const accepted: TypeaheadProps[] = [
  {label: 'Owner', searchSource, value: null, onChange},
  {
    label: 'Owner',
    searchSource,
    value: {id: 'a', label: 'A', auxiliaryData: {group: 'G'}},
    onChange: item => item?.label,
    placeholder: 'Search people',
    hasEntriesOnFocus: true,
    hasClear: false,
    isDisabled: false,
    disabledMessage: 'x',
    maxMenuItems: 5,
    minQueryLength: 2,
    status: {type: 'error', message: 'Required'},
    statusVariant: 'tooltip',
    isLabelHidden: false,
    description: 'd',
    isRequired: true,
    isOptional: false,
    labelTooltip: 't',
    emptySearchText: 'Nobody',
    hasAutoFocus: false,
    size: 'lg',
    debounceMs: 0,
    onChangeQuery: (_query: string) => undefined,
    onOpenChange: (_isOpen: boolean) => undefined,
    startIcon: 'search',
    id: 't',
    isHidden: false,
  },
];

export const rejected: TypeaheadProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {searchSource, value: null, onChange},
  // prettier-ignore
  // @ts-expect-error value is required (null when nothing is selected)
  {label: 'x', searchSource, onChange},
  // prettier-ignore
  // @ts-expect-error onChange gets the item or null, never an event
  {label: 'x', searchSource, value: null, onChange: (event: {nativeEvent: unknown}) => event.nativeEvent},
  // prettier-ignore
  // @ts-expect-error renderItem is web-only
  {label: 'x', searchSource, value: null, onChange, renderItem: () => null},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', searchSource, value: null, onChange, width: 200},
  // prettier-ignore
  // @ts-expect-error containerStyle is web-only
  {label: 'x', searchSource, value: null, onChange, containerStyle: {}},
  // prettier-ignore
  // @ts-expect-error controlXstyle is web-only
  {label: 'x', searchSource, value: null, onChange, controlXstyle: {}},
  // prettier-ignore
  // @ts-expect-error startIcon takes an icon name, not an element
  {label: 'x', searchSource, value: null, onChange, startIcon: {}},
  // prettier-ignore
  // @ts-expect-error statusVariant is a closed set
  {label: 'x', searchSource, value: null, onChange, statusVariant: 'inline'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', searchSource, value: null, onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a prop
  {label: 'x', searchSource, value: null, onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {label: 'x', searchSource, value: null, onChange, testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', searchSource, value: null, onChange, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', searchSource, value: null, onChange, xstyle: {}},
];

/** The only ref is the InputHandle (DECISIONS A6). */
export const handle = React.createElement(Typeahead, {
  label: 'x',
  searchSource,
  value: null,
  onChange,
  ref: React.createRef<InputHandle>(),
});
