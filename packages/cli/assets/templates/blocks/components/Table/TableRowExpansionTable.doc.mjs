// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'useTableRowExpansion',
  registry: {aliases: ['use-table-row-expansion/tree-table']},
  name: 'useTableRowExpansion — Order Details',
  displayName: 'useTableRowExpansion — Order Details',
  description:
    "Orders whose chevron (or right-click) opens a full-width detail panel listing the order's line items. For nested rows that reuse the parent columns, see the useTableTreeData tree table.",
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['Table'],
};
