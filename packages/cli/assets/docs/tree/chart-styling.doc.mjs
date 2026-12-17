// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-styling`: color, styling and theming for charts in any renderer.
 */

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = {
  type: 'namespace',
  name: 'chart-styling',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 30},
  title: 'Styling',
  summary:
    'Choose colors that fit your data and style charts for light and dark mode.',
  slots: {
    guides: {title: 'Guides', accepts: {kinds: ['generic']}},
  },
};
