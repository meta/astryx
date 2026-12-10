// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scripts/contracts/rn-additions.ts
 * @input None (type re-exports)
 * @output `RNAdditions` and the upstream contract model, for the contracts scripts
 * @position The types live in src/contract/additions.ts so `<Name>.additions.ts` files can import them
 *   without leaving src/ (rn-library.md section 5); this module is the scripts-side name for the same types.
 */
export type {BaseTarget} from '../../src/contract/base';
export type {
  ComponentContract,
  NativeAdditions,
  NativePlatform,
  PropMap,
  PropSpec,
  PropType,
  RNAdditions,
  SlotKind,
  WebOnlyProp,
} from '../../src/contract/additions';

/** Fields RNAdditions adds to the upstream NativeAdditions object. */
export const RN_ONLY_FIELDS = [
  'divergesFromUpstream',
  'typeOverrides',
  'contractFrom',
  'handle',
  'typeImports',
  'libraryProps',
  'numericValues',
  'libraryValues',
  'libraryDefaults',
  'docOverrides',
  'platformDocs',
  'elementSlots',
] as const;
