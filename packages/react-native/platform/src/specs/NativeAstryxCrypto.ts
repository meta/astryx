// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the secure random TurboModule (ios/crypto/AstryxCrypto.mm: SecRandomCopyBytes;
 * android/…/crypto/AstryxCryptoModule.kt: java.security.SecureRandom). The wrapper is `AstryxCrypto` in
 * src/crypto/crypto.ts; the `crypto.getRandomValues` / `crypto.randomUUID` installer is
 * `installCryptoPolyfills()` on `./network`.
 *
 * Owner: @astryxdesign/react-native (platform core). Platforms: iOS, Android. Since: 2026-11-09. Stability: exploration.
 *
 * Synchronous on purpose: `crypto.getRandomValues` is synchronous in every JavaScript platform, and portable code (UUID
 * and id generators, PKCE, nonce makers) calls it inline. The bytes come from the operating system's cryptographically
 * secure generator; there is no fallback to a non-secure source.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type RandomBytesRequest = {
  /** 0 to 65,536 (the Web Crypto ceiling for one call). */
  byteLength: number;
};

export interface Spec extends TurboModule {
  /** Spec evolution rules (README): this module's behaviour revision (see the history above). */
  getConstants(): {version: number};
  /**
   * `request.byteLength` bytes (0 to 65,536, the Web Crypto ceiling for one call) from the system's secure generator, base64
   * encoded; '' when `byteLength` is out of range or the generator failed (the wrapper throws then).
   */
  randomBytes?(request: RandomBytesRequest): string;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxCrypto');
