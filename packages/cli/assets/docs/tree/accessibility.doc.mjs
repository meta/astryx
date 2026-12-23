// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility`: make charts usable by everyone, including people using assistive technology.
 */

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = {
  type: 'namespace',
  name: 'accessibility',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 40},
  title: 'Accessibility',
  summary:
    'Make charts usable by everyone, including people using assistive technology.',
  keywords: ['chart accessibility', 'accessible charts', 'WCAG'],
  slots: {
    guides: {title: 'Guides', accepts: {kinds: ['generic']}},
  },
};
