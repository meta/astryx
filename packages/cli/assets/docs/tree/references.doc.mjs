// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references`: token and API reference for charts.
 */

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = {
  type: 'namespace',
  name: 'references',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 50},
  title: 'References',
  summary: 'Token and API reference for charts.',
  slots: {
    guides: {title: 'Guides', accepts: {kinds: ['generic']}},
  },
};
