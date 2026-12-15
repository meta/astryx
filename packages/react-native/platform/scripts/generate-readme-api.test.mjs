// Copyright (c) Meta Platforms, Inc. and affiliates.

// generate-readme-api --check: a document is current when it is what the script writes, or the same text outside the
// API regions with each region's declarations the same code (a later formatting pass may lay them out differently).

import assert from 'node:assert/strict';
import test from 'node:test';

import {sameDocument} from './generate-readme-api.mjs';

const doc = code => `# Title\n\nProse.\n\n<!-- api:results -->\n\`\`\`ts\n${code}\`\`\`\n<!-- /api -->\n\nMore prose.\n`;

test('the same declarations in another layout are current', () => {
  const written = doc('interface A {\n  on(listener: () => void): {remove(): void};\n}\n');
  const relaid = doc('interface A {\n  on(\n    listener: () => void,\n  ): {\n    remove(): void;\n  };\n}\n');
  assert.ok(sameDocument(written, written));
  assert.ok(sameDocument(relaid, written));
});

test('a changed declaration, comment, prose or region is stale', () => {
  const written = doc('/** One. */\ninterface A {\n  on(): void;\n}\n');
  assert.equal(sameDocument(doc('/** One. */\ninterface A {\n  off(): void;\n}\n'), written), false, 'a renamed member');
  assert.equal(sameDocument(doc('/** Two. */\ninterface A {\n  on(): void;\n}\n'), written), false, 'a reworded comment');
  assert.equal(sameDocument(written.replace('More prose.', 'Other prose.'), written), false, 'prose outside the regions');
  assert.equal(sameDocument(written.replace('<!-- api:results -->\n', '<!-- api:results -->\nA note.\n'), written), false, 'text inside a region beside its block');
  assert.equal(sameDocument(written.replace('api:results', 'api:other'), written), false, 'another region name');
});
