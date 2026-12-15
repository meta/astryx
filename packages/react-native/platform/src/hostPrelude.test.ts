// Copyright (c) Meta Platforms, Inc. and affiliates.

import {
  hostPrelude,
  hostPreludeMark,
  isNamespacedRuntime,
  setNamespacedRuntimeForTesting,
  setHostPreludeForTesting,
} from './hostPrelude';

afterEach(() => {
  setHostPreludeForTesting(undefined);
  setNamespacedRuntimeForTesting(false);
});

test("the app's own runtime carries no mark and is no namespaced runtime", () => {
  expect(hostPreludeMark()).toBeUndefined();
  expect(hostPrelude()).toBeUndefined();
  expect(isNamespacedRuntime()).toBe(false);
});

test('the testing marks: a prelude with a numeric version or the entry flag make a namespaced runtime', () => {
  setHostPreludeForTesting({version: 1, linkPrefixes: ['astryx://']});
  expect(hostPrelude()).toEqual({version: 1, linkPrefixes: ['astryx://']});
  expect(isNamespacedRuntime()).toBe(true);
  setHostPreludeForTesting(true);
  expect(hostPreludeMark()).toBe(true);
  expect(hostPrelude()).toBeUndefined();
  expect(isNamespacedRuntime()).toBe(false);
  setHostPreludeForTesting(undefined);
  setNamespacedRuntimeForTesting(true);
  expect(isNamespacedRuntime()).toBe(true);
});

test('an explicit scope reads itself, never the testing mark', () => {
  setHostPreludeForTesting({version: 1});
  expect(hostPrelude({})).toBeUndefined();
  expect(isNamespacedRuntime({})).toBe(false);
});
