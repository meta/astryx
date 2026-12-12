// Copyright (c) Meta Platforms, Inc. and affiliates.

// The sign-in wrapper's pure mappings (src/web/authSession.ts): the start request it sends and the result it reads.
// The browser flows are simulator and emulator evidence.
import {authResult, startRequest} from './authSession';

test('the start request always carries a callbackScheme (empty when absent) and only the options given', () => {
  expect(startRequest({url: 'https://id.example.com/authorize'})).toEqual({
    url: 'https://id.example.com/authorize',
    callbackScheme: '',
  });
  expect(
    startRequest({
      url: 'https://id.example.com/a',
      callbackScheme: 'myapp-auth',
      prefersEphemeral: false,
      callback: {host: '__sso__'},
    }),
  ).toEqual({
    url: 'https://id.example.com/a',
    callbackScheme: 'myapp-auth',
    prefersEphemeral: false,
    callbackHost: '__sso__',
  });
});

test('version 4 reasons pass through; unknown ones become error', () => {
  expect(
    authResult({
      status: 'unavailable',
      url: '',
      reason: 'redirect-not-owned',
      message: 'Not its own',
    }),
  ).toEqual({
    status: 'unavailable',
    reason: 'redirect-not-owned',
    message: 'Not its own',
  });
  expect(
    authResult({
      status: 'unavailable',
      url: '',
      reason: 'invalid-url',
      message: '',
    }),
  ).toEqual({status: 'unavailable', reason: 'invalid-url'});
  // A project's flight whose callback names no namespace (a start page that redirects to the provider) fails, no URL.
  expect(
    authResult({
      status: 'failed',
      url: 'astryx://callback?code=c',
      reason: 'redirect-not-owned',
      message: '',
    }),
  ).toEqual({status: 'failed', reason: 'redirect-not-owned'});
  expect(
    authResult({
      status: 'failed',
      url: '',
      reason: 'something-new',
      message: '',
    }),
  ).toEqual({status: 'failed', reason: 'error'});
  expect(
    authResult({
      status: 'cancelled',
      url: '',
      reason: '',
      message: 'The app started its own sign-in.',
    }),
  ).toEqual({status: 'cancelled'});
});
