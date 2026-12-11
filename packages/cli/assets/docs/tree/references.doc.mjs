// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references`: Data color tokens for charts.
 */

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = {
  type: 'namespace',
  name: 'references',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 50},
  title: 'Token reference',
  summary:
    'Data color tokens for charts. See Foundations for chart styling and guidance on choosing and using chart colors.',
  keywords: ['chart tokens', 'data visualization tokens', 'chart colors'],
  slots: {
    guides: {title: 'Guides', accepts: {kinds: ['generic']}},
  },
};
