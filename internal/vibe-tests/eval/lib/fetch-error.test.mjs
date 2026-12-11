// Copyright (c) Meta Platforms, Inc. and affiliates.

import {createRequire} from 'node:module';
import {describe, expect, it} from 'vitest';
import {safeFetchError} from './fetch-error.mjs';

const require = createRequire(import.meta.url);
const repositoryCopy = require('../../../../.github/scripts/lib/fetch-error.js');

function timeoutError(message) {
  const error = new Error(message);
  error.name = 'TimeoutError';
  return error;
}

// Fake values only.
const CALL_LOG = [
  'apiRequestContext.get: connect ECONNREFUSED http://user:FAKE-PASS@docs.example.com/a?token=FAKE',
  'Call log:',
  '  - → GET http://docs.example.com/a?token=FAKE',
  '  -     cookie: session=FAKE-COOKIE',
  '  - ← 302 Found',
  '  - → GET https://docs.example.com/b?x=FAKE',
  '  - ← 503 Service Unavailable',
].join('\n');

const INPUTS = [
  ['a call log with a redirect', new Error(CALL_LOG)],
  [
    'a request with no answer',
    new Error(
      'page.goto: net::ERR_FAILED\nCall log:\n  - → GET http://a.example/x?q=1',
    ),
  ],
  [
    'a named error',
    timeoutError(
      'locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for x',
    ),
  ],
  ['a long first line', new Error(`boom ${'x'.repeat(400)}`)],
  ['a value that is not an error', 'plain text http://u:p@h.example/p?q#f'],
  [
    'an address that does not parse, with credentials',
    new Error('page.goto: failed http://user:FAKE-PASS@[zz]/p?q=FAKE'),
  ],
  [
    'a request address over 200 characters',
    new Error(
      `page.goto: failed\nCall log:\n  - → GET http://a.example/${'x'.repeat(300)}`,
    ),
  ],
  [
    'a status with no request before it',
    new Error(
      'apiRequestContext.get: failed\nCall log:\n  - ← 503 Service Unavailable',
    ),
  ],
  [
    'a status before the last request and none after it',
    new Error(
      'page.goto: failed\nCall log:\n  - → GET http://a.example/1\n  - ← 302 Found\n  - → GET http://a.example/2',
    ),
  ],
];

describe('safeFetchError, the eval copy', () => {
  it.each(INPUTS)(
    'gives the same error as the repository copy for %s',
    (_name, input) => {
      const ours = safeFetchError(input);
      const theirs = repositoryCopy.safeFetchError(input);
      expect({name: ours.name, message: ours.message}).toEqual({
        name: theirs.name,
        message: theirs.message,
      });
    },
  );

  it('drops the call log and keeps the last request and its status', () => {
    const {message} = safeFetchError(new Error(CALL_LOG));
    expect(message).toBe(
      'apiRequestContext.get: connect ECONNREFUSED http://docs.example.com/a (GET https://docs.example.com/b, status 503)',
    );
    expect(message).not.toMatch(/FAKE/);
  });
});
