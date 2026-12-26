// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references`: Astryx tokens for chart styling.
 */

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = {
  type: 'namespace',
  name: 'references',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 50},
  title: 'Token reference',
  summary:
    'Astryx tokens for chart styling. Colors are shown in the Astryx Neutral theme. The Styling guidelines say when to use each set.',
  keywords: ['chart tokens', 'data visualization tokens', 'chart styling'],
  slots: {
    guides: {title: 'Guides', accepts: {kinds: ['generic']}},
  },
};
