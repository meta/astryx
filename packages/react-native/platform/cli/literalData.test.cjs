// Copyright (c) Meta Platforms, Inc. and affiliates.

// literalData.js: a generated table reads the same as JSON and as a formatter lays it out.
const test = require('node:test');
const assert = require('node:assert/strict');
const {constantLiteral, readLiteral} = require('./literalData');

const TABLE = {build: 55, platformBuilds: {ios: 55, android: 55}, reactNative: '0.88.0', platforms: ['ios', 'android'], modules: [], optional: null, on: true, quote: "it's \"x\"\n"};

test('JSON and the formatted layout of one table read as the same value', () => {
  const json = `export const ASTRYX_HOST = ${JSON.stringify(TABLE, null, 2)} as const;\n`;
  const formatted = [
    '// generated',
    'export const ASTRYX_HOST = {',
    '  build: 55,',
    '  platformBuilds: {',
    '    ios: 55, // the iOS build',
    '    android: 55,',
    '  },',
    "  reactNative: '0.88.0',",
    "  platforms: ['ios', 'android'],",
    '  modules: [],',
    '  /* none */ optional: null,',
    "  'on': true,",
    '  quote: \'it\\\'s "x"\\n\',',
    '} as const;',
    "export const PREVIEW_BUILTIN_APP_KEYS = ['LogBox'] as const;",
  ].join('\n');
  assert.deepEqual(constantLiteral(json, 'ASTRYX_HOST'), TABLE);
  assert.deepEqual(constantLiteral(formatted, 'ASTRYX_HOST'), TABLE);
  assert.deepEqual(constantLiteral(formatted, 'PREVIEW_BUILTIN_APP_KEYS'), ['LogBox']);
  assert.equal(constantLiteral(formatted, 'MISSING'), undefined);
  assert.deepEqual(constantLiteral('const T: Readonly<Record<string, number>> = {a: -1.5, b: 0x10};', 'T'), {a: -1.5, b: 16});
});

test('anything but data is refused with its position', () => {
  assert.throws(() => readLiteral('{a: someName}'), /not a data literal at position 4/);
  assert.throws(() => readLiteral('{...rest}'), /a key at position 1/);
  assert.throws(() => readLiteral('[1 2]'), /a missing comma/);
  assert.throws(() => readLiteral('`a${b}`'), /a template placeholder/);
  assert.throws(() => readLiteral("'open"), /an unclosed string/);
});
