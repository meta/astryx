// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Tokenizer (rn-library.md section 4): core props plus id/isHidden. No runtime.
import type {TokenizerProps} from './Tokenizer';
import type {TokenizerChange, TokenizerItem} from './Tokenizer.contract';
import type {TokenizerSearchSource} from './TokenizerSearchSource';

const source: TokenizerSearchSource = {
  search: async () => [],
  bootstrap: () => [],
};
const onChange = (
  _items: ReadonlyArray<TokenizerItem>,
  _change: TokenizerChange,
) => undefined;

export const accepted: TokenizerProps[] = [
  {label: 'Tags', searchSource: source, value: [], onChange},
  {
    label: 'x',
    searchSource: {search: query => [{id: query, label: query}]},
    value: [{id: '1', label: 'Design'}],
    onChange,
    placeholder: 'x',
    maxEntries: 3,
    hasClear: true,
    isDisabled: true,
    disabledMessage: 'x',
    status: {type: 'error'},
    statusVariant: 'tooltip',
    isLabelHidden: true,
    description: 'x',
    isRequired: true,
    isOptional: false,
    labelTooltip: 'x',
    hasEntriesOnFocus: true,
    maxMenuItems: 5,
    menuWidth: 320,
    minQueryLength: 2,
    emptySearchText: 'x',
    hasAutoFocus: false,
    size: 'lg',
    debounceMs: 0,
    hasCreate: true,
    onChangeQuery: (_query: string) => undefined,
    startIcon: 'search',
    endContent: null,
    tokenOverflowBehavior: 'unfocusedInline',
    id: 't',
    isHidden: false,
  },
];

export const rejected: TokenizerProps[] = [
  // prettier-ignore
  // @ts-expect-error searchSource is required
  {label: 'x', value: [], onChange},
  // prettier-ignore
  // @ts-expect-error a search source needs search()
  {label: 'x', searchSource: {bootstrap: () => []}, value: [], onChange},
  // prettier-ignore
  // @ts-expect-error items are {id, label} records
  {label: 'x', searchSource: source, value: ['Design'], onChange},
  // prettier-ignore
  // @ts-expect-error onChange gets the items and the change, never an event
  {label: 'x', searchSource: source, value: [], onChange: (_event: {nativeEvent: unknown}) => undefined},
  // prettier-ignore
  // @ts-expect-error tokenOverflowBehavior is none | unfocusedInline | unfocusedLayer
  {label: 'x', searchSource: source, value: [], onChange, tokenOverflowBehavior: 'scroll'},
  // prettier-ignore
  // @ts-expect-error renderToken is web-only (render function)
  {label: 'x', searchSource: source, value: [], onChange, renderToken: () => null},
  // prettier-ignore
  // @ts-expect-error renderItem is web-only (render function)
  {label: 'x', searchSource: source, value: [], onChange, renderItem: () => null},
  // prettier-ignore
  // @ts-expect-error handleRef is web-only
  {label: 'x', searchSource: source, value: [], onChange, handleRef: null},
  // prettier-ignore
  // @ts-expect-error presentation takes core's three values only
  {label: 'x', searchSource: source, value: [], onChange, presentation: 'sheet'},
  // prettier-ignore
  // @ts-expect-error the experimental spelling is gone (core main: presentation is a stable prop)
  {label: 'x', searchSource: source, value: [], onChange, experimental: {presentation: 'bottom-sheet'}},
  // prettier-ignore
  // @ts-expect-error htmlName is web-only
  {label: 'x', searchSource: source, value: [], onChange, htmlName: 'x'},
  // prettier-ignore
  // @ts-expect-error onFocus is web-only (DOM event)
  {label: 'x', searchSource: source, value: [], onChange, onFocus: () => undefined},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {label: 'x', searchSource: source, value: [], onChange, width: 200},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', searchSource: source, value: [], onChange, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', searchSource: source, value: [], onChange, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', searchSource: source, value: [], onChange, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', searchSource: source, value: [], onChange, accessibilityLabel: 'x'},
];
