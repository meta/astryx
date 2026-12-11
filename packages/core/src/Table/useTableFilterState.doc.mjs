// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableFilterState',
  subComponentOf: 'Table',
  displayName: 'useTableFilterState',
  isHiddenFromOverview: true,
  description:
    'Managed state hook for table filtering. Returns filters (the current filter map), onFilterChange, and clearAll (clears every filter, for example from a "Clear filters" button in the Table emptyState). Pass filters and onFilterChange to useTableFiltering. It takes the initial filter map itself as its one optional argument, not an options object: `useTableFilterState({status: statusFilter})` starts with a status filter, and `useTableFilterState({initialState: …})` would add a filter keyed initialState.',
  props: [
    {
      name: 'initialState',
      type: 'TableFilterState',
      description: 'Positional, optional: the initial filter map itself (column key to filter value), passed as the first argument. Omit it to start with no filters.',
    },
  ],
};

export const docsZh = {
  name: 'useTableFilterState',
  isHiddenFromOverview: true,
  displayName: 'useTableFilterState',
  description:
    '表格筛选的受管状态 hook。返回 filters（当前筛选映射）、onFilterChange 和 clearAll（清除所有筛选，例如 Table emptyState 中的“清除筛选”按钮）。将 filters 和 onFilterChange 传给 useTableFiltering。它唯一的可选参数就是初始筛选映射本身，而不是选项对象：`useTableFilterState({status: statusFilter})` 以一个 status 筛选开始，而 `useTableFilterState({initialState: …})` 会添加一个键为 initialState 的筛选。',
  props: [
    {
      name: 'initialState',
      type: 'TableFilterState',
      description: '位置参数，可选：初始筛选映射本身（列键到筛选值），作为第一个参数传入。省略时不带任何筛选开始。',
    },
  ],
};

export const docsDense = {
  name: 'useTableFilterState',
  isHiddenFromOverview: true,
  displayName: 'useTableFilterState',
  description:
    'Managed filter state hook. Returns {filters, onFilterChange, clearAll}; pass filters + onFilterChange to useTableFiltering; clearAll resets every filter. Arg is the initial filter map itself, positional (`useTableFilterState({status: f})`), not {initialState}.',
  propDescriptions: {
    initialState: 'Positional optional 1st arg: the initial filter map itself.',
  },
};
