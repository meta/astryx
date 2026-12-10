// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DockedBar (rn-library.md section 4). No runtime.
import type {DockedBarProps} from './DockedBar';

export const accepted: DockedBarProps[] = [
  {label: 'Now playing', children: null},
  {
    label: 'Now playing',
    children: null,
    placement: 'inline',
    onHeightChange: (_height: number) => undefined,
    id: 'bar',
    isHidden: false,
  },
];

export const rejected: DockedBarProps[] = [
  // prettier-ignore
  // @ts-expect-error label (the region's name) is required
  {children: null},
  // prettier-ignore
  // @ts-expect-error placement is floating, regular or inline
  {label: 'x', children: null, placement: 'top'},
  // prettier-ignore
  // @ts-expect-error onHeightChange takes a number
  {label: 'x', children: null, onHeightChange: (_event: {nativeEvent: unknown}) => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: null, style: {}},
];
