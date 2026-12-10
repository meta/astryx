// Copyright (c) Meta Platforms, Inc. and affiliates.

import {beforeEach, describe, expect, it, vi} from 'vitest';

/** @type {any[]} */
let catalog = [];

vi.mock('../../../template/template.mjs', () => ({
  findRelatedBlocks: async () => catalog,
  pkgOf: () => '@astryxdesign/core',
}));

const {componentDetailBlocks} = await import('./blocks.mjs');

/**
 * @param {Record<string, unknown>} fields
 * @returns {any}
 */
const block = fields => ({
  description: '',
  isReady: true,
  componentsUsed: [],
  ...fields,
});

describe('componentDetailBlocks showcase', () => {
  beforeEach(() => {
    catalog = [
      block({
        dirName: 'CardShowcase',
        name: 'Card showcase',
        category: 'components/Card',
        isShowcase: true,
        alsoExampleFor: ['useCard'],
      }),
      block({
        dirName: 'CardHookUsage',
        name: 'Card hook usage',
        category: 'components/Card',
        alsoShowcaseFor: ['useCard'],
      }),
    ];
  });

  it('gives the hero slot to alsoShowcaseFor, not to another showcase that names the hook in alsoExampleFor', async () => {
    const {data} = await componentDetailBlocks(
      'useCard',
      '/tmp',
      '@astryxdesign/core',
    );
    expect(data.showcase?.name).toBe('CardHookUsage');
    expect(data.examples.map(b => b.name)).toEqual(['CardShowcase']);
  });

  it('keeps the component’s own showcase', async () => {
    const {data} = await componentDetailBlocks(
      'Card',
      '/tmp',
      '@astryxdesign/core',
    );
    expect(data.showcase?.name).toBe('CardShowcase');
  });
});
