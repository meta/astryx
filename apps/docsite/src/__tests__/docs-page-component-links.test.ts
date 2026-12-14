// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file docs-page-component-links.test.ts
 * @input Every topic in the generated docs registry, and the docs page
 * @output Proof that a docs page hands its view each section as authored, so
 *   a bare word that spells a component name stays text. Only a code span or
 *   an explicit link points at a component page.
 * @position Docs page data verification. code-linkifiers.test.ts covers which
 *   code spans link.
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {describe, expect, it, vi} from 'vitest';
import DocPage from '../app/(docs)/docs/[topic]/page';
import {docTopics} from '../generated/docsRegistry';

// The page's views use StyleX, which this suite does not compile. The test
// reads the props that the page gives its view.
vi.mock('../components/docs/PackageStubPage', () => ({
  PackageStubPage: () => null,
}));
vi.mock('../components/docs/FoundationsDocView', () => ({
  FoundationsDocView: () => null,
}));
vi.mock('../components/docs/LayoutInteractionsDocView', () => ({
  LayoutInteractionsDocView: () => null,
}));
vi.mock('../components/docs/ReferenceDocView', () => ({
  ReferenceDocView: () => null,
}));
vi.mock('../components/docs/TokensDocView', () => ({
  TokensDocView: () => null,
}));

describe('a docs page', () => {
  it('hands its view every section as authored', async () => {
    for (const topic of docTopics) {
      const page = await DocPage({
        params: Promise.resolve({topic: topic.topic}),
      });
      expect(page.props.sections).toEqual(topic.sections);
    }
  });
});
