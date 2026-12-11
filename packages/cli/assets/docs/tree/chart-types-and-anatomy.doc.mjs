// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-types-and-anatomy`: the Chart types
 * page, which helps you choose the right type of chart for your use case.
 */

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = {
  type: 'namespace',
  name: 'chart-types-and-anatomy',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 10},
  title: 'Chart types',
  summary: 'Choose the right type of chart for your use case.',
  keywords: ['chart guidelines', 'chart best practices'],
  slots: {
    guides: {title: 'Guides', accepts: {kinds: ['generic']}},
  },
};
