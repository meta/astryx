// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for List (rn-library.md section 4). No runtime.
import type React from 'react';
import type {ListProps} from './List';
import type {ListHandle} from '../index';
import type {ScreenScrollProps} from '../navigation/chrome/screen';

export const accepted: ListProps[] = [
  {},
  {
    children: null,
    header: 'Header',
    density: 'compact',
    hasDividers: true,
    edge: 'bleed',
    edgeCompensation: 'inline',
    id: 'l',
    isHidden: false,
  },
  {density: 'table', hasDividers: true, separatorInset: 'text'},
  {separatorInset: 'full'},
  {separatorInset: 'none'},
  {
    variant: 'insetGrouped',
    header: 'Wireless',
    footer: 'Turn these off to save battery.',
    separatorColor: 'border',
  },
  {variant: 'plain', footer: 'Updated just now', separatorInset: 'auto'},
  {density: 'table', hasDividers: true, separatorInset: 'content'},
];

// Data mode (library addition): items typed by the list's own item type.
const files = [{id: 'a', name: 'Notes'}];
export const acceptedData: ListProps<{id: string; name: string}>[] = [
  {data: files, renderItem: file => file.name},
  // itemHeight per item (exact row heights) and itemType (row kinds), typed by the item.
  {
    data: files,
    renderItem: file => file.name,
    itemHeight: file => (file.name.length > 10 ? 88 : 44),
    itemType: (file, index) => (index === 0 ? 'header' : file.id),
  },
  {
    data: files,
    renderItem: (file, index) => `${index} ${file.name}`,
    extraData: files.length,
    keyOf: file => file.id,
    itemHeight: 56,
    estimatedItemHeight: 44,
    numColumns: 2,
    overscan: 2,
    hasRowReuse: true,
    isRefreshing: false,
    onRefresh: () => undefined,
    onEndReached: () => undefined,
    header: 'Files',
    hasDividers: true,
  },
];

// scrollProps (library addition, data mode as its own scroller): React Native ScrollView props plus a ref; the
// router's `useScreenScrollProps()` result fits, as CodeBlock's `scrollProps` does.
declare const screenScroll: ScreenScrollProps;
export const acceptedScroll: ListProps<{id: string; name: string}>[] = [
  {data: files, renderItem: file => file.name, scrollProps: screenScroll},
  {
    data: files,
    renderItem: file => file.name,
    scrollProps: {
      contentInset: {bottom: 83},
      scrollIndicatorInsets: {bottom: 83},
      contentContainerStyle: {paddingTop: 100},
      onScroll: () => undefined,
      onMomentumScrollEnd: () => undefined,
      ref: () => undefined,
    },
  },
];

// ref (data mode): the List's scroll handle, a ListHandle from the package root.
declare const handle: React.RefObject<ListHandle | null>;
export const acceptedRef: ListProps<{id: string; name: string}>[] = [
  {data: files, renderItem: file => file.name, ref: handle},
];
export const handleCalls = (list: ListHandle): void => {
  list.scrollToOffset({offset: -96});
  list.scrollToIndex({index: 3, viewPosition: 0.5, animated: true});
  list.scrollToEnd();
};

export const rejectedScroll: ListProps<{id: string; name: string}>[] = [
  // prettier-ignore
  // @ts-expect-error scrollProps takes ScrollView props
  {data: files, renderItem: file => file.name, scrollProps: {renderItem: () => null}},
];

export const rejectedData: ListProps<{id: string; name: string}>[] = [
  // prettier-ignore
  // @ts-expect-error itemHeight returns a number
  {data: files, renderItem: file => file.name, itemHeight: file => file.name},
  // prettier-ignore
  // @ts-expect-error itemType returns a string
  {data: files, renderItem: file => file.name, itemType: () => 1},
  // prettier-ignore
  // @ts-expect-error itemType reads the list's item type
  {data: files, renderItem: file => file.name, itemType: (file: {title: string}) => file.title},
  // prettier-ignore
  // @ts-expect-error renderItem reads the list's item type
  {data: files, renderItem: (file: {title: string}) => file.title},
  // prettier-ignore
  // @ts-expect-error keyOf returns a string
  {data: files, renderItem: () => null, keyOf: () => 1},
];

export const rejected: ListProps[] = [
  // prettier-ignore
  // @ts-expect-error density is a closed set
  {density: 'dense'},
  // prettier-ignore
  // @ts-expect-error separatorInset is a closed set
  {separatorInset: 'leading'},
  // prettier-ignore
  // @ts-expect-error edge is a closed set
  {edge: 'inset'},
  // prettier-ignore
  // @ts-expect-error listStyle is web-only (upstream reads every *Style name as web styling)
  {listStyle: 'decimal'},
  // prettier-ignore
  // @ts-expect-error start is web-only with listStyle
  {start: 3},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
];
