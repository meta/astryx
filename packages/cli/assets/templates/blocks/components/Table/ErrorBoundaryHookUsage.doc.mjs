// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'useTableErrorBoundary',
  name: 'useTableErrorBoundary - Shipments With A Bad Row',
  displayName: 'useTableErrorBoundary - Shipments With A Bad Row',
  description:
    'A shipments Table renders every row although one shipment has no weight and its Weight cell throws. That row shows an error message across its columns, and onError reports the failure.',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['Table'],
};
