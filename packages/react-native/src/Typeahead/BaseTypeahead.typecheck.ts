// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for BaseTypeahead (rn-library.md section 4). No runtime.
import React from 'react';
import type {InputHandle} from '../contract/base';
import {BaseTypeahead, type BaseTypeaheadProps} from './BaseTypeahead';
import type {SearchSource} from '../internal/searchSource';

const searchSource: SearchSource = {
  search: () => [],
  bootstrap: () => Promise.resolve([]),
};
const onChange = () => undefined;

export const accepted: BaseTypeaheadProps[] = [
  {searchSource, value: null, onChange},
  {
    searchSource: {
      search: (query, context) => {
        context.update([{id: query, label: query}]);
        return Promise.resolve([]);
      },
    },
    value: {id: 'a', label: 'A'},
    onChange: item => item?.id,
    placeholder: 'Find',
    hasEntriesOnFocus: true,
    maxMenuItems: 5,
    menuWidth: 280,
    minQueryLength: 2,
    emptySearchText: 'Nothing',
    isDisabled: false,
    isFocusableDisabled: false,
    hasAutoFocus: false,
    debounceMs: 0,
    size: 'sm',
    onChangeQuery: (_query: string) => undefined,
    onOpenChange: (_isOpen: boolean) => undefined,
    ariaLabelledBy: 'label-id',
    id: 'b',
    isHidden: false,
  },
];

export const rejected: BaseTypeaheadProps[] = [
  // prettier-ignore
  // @ts-expect-error searchSource is required
  {value: null, onChange},
  // prettier-ignore
  // @ts-expect-error value is required (null when nothing is selected)
  {searchSource, onChange},
  // prettier-ignore
  // @ts-expect-error a search source needs search()
  {searchSource: {bootstrap: () => []}, value: null, onChange},
  // prettier-ignore
  // @ts-expect-error renderItem is web-only
  {searchSource, value: null, onChange, renderItem: () => null},
  // prettier-ignore
  // @ts-expect-error anchorRef is web-only
  {searchSource, value: null, onChange, anchorRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error onKeyDown is web-only (DOM event)
  {searchSource, value: null, onChange, onKeyDown: () => undefined},
  // prettier-ignore
  // @ts-expect-error inputTabIndex is web-only
  {searchSource, value: null, onChange, inputTabIndex: 0},
  // prettier-ignore
  // @ts-expect-error inputId is web-only (the base id is the identifier)
  {searchSource, value: null, onChange, inputId: 'x'},
  // prettier-ignore
  // @ts-expect-error ariaDescribedBy is web-only
  {searchSource, value: null, onChange, ariaDescribedBy: 'x'},
  // prettier-ignore
  // @ts-expect-error inputXStyle is web-only
  {searchSource, value: null, onChange, inputXStyle: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {searchSource, value: null, onChange, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {searchSource, value: null, onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a prop
  {searchSource, value: null, onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID is not a prop (use id)
  {searchSource, value: null, onChange, testID: 't'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {searchSource, value: null, onChange, accessibilityLabel: 'x'},
];

/** The only ref is the InputHandle (DECISIONS A6). */
export const handle = React.createElement(BaseTypeahead, {
  searchSource,
  value: null,
  onChange,
  ref: React.createRef<InputHandle>(),
});
