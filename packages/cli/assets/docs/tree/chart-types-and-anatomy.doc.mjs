// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-types-and-anatomy`: decide whether
 * you need a chart, choose the right type, and learn what each part does.
 */

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = {
  type: 'namespace',
  name: 'chart-types-and-anatomy',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 10},
  title: 'Chart types & anatomy',
  summary:
    'Decide whether you need a chart, choose the right type, and learn what each part does.',
  keywords: ['chart guidelines', 'chart best practices', 'chart parts'],
  slots: {
    guides: {title: 'Guides', accepts: {kinds: ['generic']}},
  },
};
