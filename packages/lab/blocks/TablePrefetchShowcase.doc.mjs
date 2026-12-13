// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export default {
  type: 'block',
  name: 'useTablePrefetch — Warm order details',
  displayName: 'useTablePrefetch — Warm order details',
  description:
    'An orders Table that warms each order in a small promise cache when a person points at, focuses or presses its row. Opening an order reads the warmed request, and the Open buttons work as they do without the plugin.',
  exampleFor: 'useTablePrefetch',
  isReady: true,
  isShowcase: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['Table', 'Button', 'VStack', 'Text'],
};
