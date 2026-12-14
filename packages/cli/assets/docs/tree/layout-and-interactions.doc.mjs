// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/layout-and-interactions`: how charts adapt to space, data and input.
 */

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = {
  type: 'namespace',
  name: 'layout-and-interactions',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 20},
  title: 'Layout & interactions',
  summary: 'Keep charts readable as their container size, data, and input methods change.',
  slots: {
    guides: {title: 'Guides', accepts: {kinds: ['generic']}},
  },
};
