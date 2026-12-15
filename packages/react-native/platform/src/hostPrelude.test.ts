// Copyright (c) Meta Platforms, Inc. and affiliates.

import {
  hostPrelude,
  hostPreludeMark,
  isHostedProject,
  setHostedProjectForTesting,
  setHostPreludeForTesting,
} from './hostPrelude';

afterEach(() => {
  setHostPreludeForTesting(undefined);
  setHostedProjectForTesting(false);
});

test("the app's own runtime carries no mark and is no hosted project", () => {
  expect(hostPreludeMark()).toBeUndefined();
  expect(hostPrelude()).toBeUndefined();
  expect(isHostedProject()).toBe(false);
});

test('the testing marks: a prelude with a numeric version or the entry flag make a hosted project', () => {
  setHostPreludeForTesting({version: 1, linkPrefixes: ['astryx://']});
  expect(hostPrelude()).toEqual({version: 1, linkPrefixes: ['astryx://']});
  expect(isHostedProject()).toBe(true);
  setHostPreludeForTesting(true);
  expect(hostPreludeMark()).toBe(true);
  expect(hostPrelude()).toBeUndefined();
  expect(isHostedProject()).toBe(false);
  setHostPreludeForTesting(undefined);
  setHostedProjectForTesting(true);
  expect(isHostedProject()).toBe(true);
});

test('an explicit scope reads itself, never the testing mark', () => {
  setHostPreludeForTesting({version: 1});
  expect(hostPrelude({})).toBeUndefined();
  expect(isHostedProject({})).toBe(false);
});
