// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for LayerProvider (rn-library.md section 4). No runtime.
import type {LayerProviderProps} from './LayerProvider';

export const accepted: LayerProviderProps[] = [
  {children: null},
  {children: null, id: 'layers', isHidden: false},
  {
    children: null,
    toast: {position: 'topStart', maxVisible: 3, inset: {top: 56, start: 8}},
  },
];

export const rejected: LayerProviderProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a platform override
  {children: null, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error a DOM portal container is web-only
  {children: null, container: {}},
  // prettier-ignore
  // @ts-expect-error toast position is a closed set (core LayerToastConfig)
  {children: null, toast: {position: 'center'}},
  // prettier-ignore
  // @ts-expect-error a toast inset is numbers (CSS lengths are not offered)
  {children: null, toast: {inset: {bottom: '56px'}}},
  // prettier-ignore
  // @ts-expect-error inset is left out of the contract (LayerInset has no portable definition yet)
  {children: null, inset: {blockEnd: 56}},
];
