// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TableSelectionToolbar (rn-library.md section 4). No runtime.
import type {TableSelectionToolbarProps} from './TableSelectionToolbar';

const selection = {
  selectedKeys: ['a'],
  selectedCount: 1,
  hasSelection: true,
  clearSelection: () => undefined,
};

export const accepted: TableSelectionToolbarProps[] = [
  {selection},
  {
    selection,
    startContent: null,
    label: 'Bulk',
    clearLabel: 'Clear',
    size: 'lg',
    variant: 'section',
    id: 't',
    isHidden: false,
  },
];

export const rejected: TableSelectionToolbarProps[] = [
  // prettier-ignore
  // @ts-expect-error selection is required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error the selection needs its clear command
  {selection: {selectedKeys: [], selectedCount: 0, hasSelection: false}},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {selection, variant: 'card'},
  // prettier-ignore
  // @ts-expect-error renderSelectionLabel is web-only (a render function)
  {selection, renderSelectionLabel: (count: number) => String(count)},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {selection, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {selection, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {selection, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {selection, accessibilityLabel: 'x'},
];
