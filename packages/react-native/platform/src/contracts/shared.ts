// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * What every contract suite asserts the same way: the capability shape (`isAvailable()`, `version()`, `supports()`),
 * and the absent contract — a call on a module that is not linked here answers a common reason as data, never throws.
 */
import type {AstryxCapability} from '../capability';
import type {ContractHarness} from './types';
import {capabilityRevision} from '../capabilityRevision';

/** The six reasons any call may answer (src/result.ts), as the absent contract allows them. */
export const COMMON_REASONS: readonly string[] = [
  'no-module',
  'not-linked',
  'unsupported',
  'cancelled',
  'not-allowed',
  'error',
];

/** `isAvailable()` is a boolean; the revision (`capabilityRevision`) is null or a revision of 1 or more, and a revision where the module is linked. */
export function expectCapabilityShape(
  harness: ContractHarness,
  api: Pick<AstryxCapability<string>, 'isAvailable'>,
): void {
  const {expect} = harness;
  const available = api.isAvailable();
  expect(typeof available).toBe('boolean');
  const version = capabilityRevision(api);
  expect(version === null || (Number.isInteger(version) && version >= 1)).toBe(
    true,
  );
  if (available) {
    expect(version).not.toBeNull();
  }
}

/**
 * A React component as an entry exports it: a function component, a `forwardRef` / `memo` object, or — a codegen host
 * component at runtime — the registered view name, a string (`codegenNativeComponent` returns what
 * `ReactNativeViewConfigRegistry.register` returns: the name). A view double's stand-in is a function or an object.
 */
export function expectComponent(
  harness: ContractHarness,
  value: unknown,
): void {
  harness.expect(['function', 'object', 'string']).toContain(typeof value);
  harness.expect(value).not.toBeNull();
  harness.expect(value).not.toBe('');
}

/** A failed `AstryxResult` whose reason is one of the common reasons (the absent module's answer). */
export function expectCommonFailure(
  harness: ContractHarness,
  result: {readonly ok: boolean; readonly reason?: string},
): void {
  const {expect} = harness;
  expect(result.ok).toBe(false);
  expect(COMMON_REASONS).toContain(result.reason);
}
