// Copyright (c) Meta Platforms, Inc. and affiliates.

import {readFileSync} from 'node:fs';
import {expect, it} from 'vitest';
import {docs} from '../../../../packages/cli/assets/docs/tree/layout-and-interactions-about.doc.mjs';
import {stripCodeExampleCopyrightHeader} from '../lib/codeExamples';

it.each([
  ['Zero vs. missing', 'OrderValues'],
  ['Chart states', 'OrderStates'],
  ['Explore orders', 'ExploreOrders'],
])('keeps the %s Code tab in sync with its live example', (label, file) => {
  const block = docs.sections
    .flatMap(section => section.content)
    .find(block => block.type === 'code' && block.label === label);
  const source = readFileSync(
    new URL(
      `../components/docs/foundations-examples/${file}.tsx`,
      import.meta.url,
    ),
    'utf8',
  );
  expect(block && 'code' in block ? block.code : undefined).toBe(
    stripCodeExampleCopyrightHeader(source).trimEnd(),
  );
});
