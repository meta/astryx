// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxCrypto`: bytes from the operating system's cryptographically secure generator, synchronously, and the Web
 * Crypto pieces portable code expects (`getRandomValues`, `randomUUID`). `installCryptoPolyfills()` (on `./network`)
 * installs them as `globalThis.crypto.*` where they are missing; the Preview package calls it before a project's own
 * modules evaluate, and an app calls it itself if it wants the globals. The library and the platform never read the
 * global (check:source): they call `AstryxCrypto`.
 *
 * - iOS: SecRandomCopyBytes. Android: java.security.SecureRandom.
 * - **Never a non-secure fallback.** Without the native module (web, Jest, an Astryx build older than the module) every
 *   method that would return random bytes throws, and the installer leaves `crypto.getRandomValues` undefined, so a
 *   library that probes for it takes its own documented path instead of getting predictable values.
 * - Limits are the Web Crypto standard's, not this package's: one call fills at most 65,536 bytes
 *   (`QuotaExceededError`), and only integer typed arrays are accepted (`TypeMismatchError`).
 */
/* eslint-disable no-bitwise -- base64 decoding and UUID version bits are bit operations */
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import type {Spec} from '../specs/NativeAstryxCrypto';
import {cryptoModule} from './module';

/** The Web Crypto ceiling for one `getRandomValues` call, in bytes. */
export const MAX_RANDOM_BYTES = 65536;

let override: Spec | null | undefined;
const native = (): Spec | null =>
  override !== undefined ? override : cryptoModule;

/** Test seam: replace the crypto module (`undefined` restores it, `null` simulates its absence). */
export function setCryptoModuleForTesting(next: Spec | null | undefined): void {
  override = next;
}

function namedError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX: Readonly<Record<string, number>> = Object.fromEntries(
  [...B64].map((c, i) => [c, i]),
);

/** Standard base64 (padding optional) to bytes; null on any character outside the alphabet. */
export function decodeBase64(text: string): Uint8Array | null {
  const clean = text.replace(/[=]+$/, '');
  if (clean.length % 4 === 1) return null;
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let value = 0;
  let at = 0;
  for (const c of clean) {
    const index = B64_INDEX[c];
    if (index === undefined) return null;
    value = (value << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[at++] = (value >> bits) & 0xff;
    }
  }
  return out;
}

const INTEGER_ARRAYS = [
  'Int8Array',
  'Uint8Array',
  'Uint8ClampedArray',
  'Int16Array',
  'Uint16Array',
  'Int32Array',
  'Uint32Array',
  'BigInt64Array',
  'BigUint64Array',
];

function isIntegerTypedArray(value: unknown): value is ArrayBufferView {
  if (!ArrayBuffer.isView(value) || value instanceof DataView) return false;
  const name = Object.prototype.toString.call(value).slice(8, -1);
  return INTEGER_ARRAYS.includes(name);
}

function nativeBytes(module: Spec, byteLength: number): Uint8Array {
  if (byteLength === 0) return new Uint8Array(0);
  const encoded = module.randomBytes?.({byteLength});
  const bytes = typeof encoded === 'string' ? decodeBase64(encoded) : null;
  if (bytes === null || bytes.length !== byteLength)
    throw namedError(
      'OperationError',
      'The system random generator gave no bytes',
    );
  return bytes;
}

/**
 * The shape of `AstryxCrypto` (what apps program against; `/testing` ships `mockCrypto()` for it). Web Crypto's
 * synchronous contract: the three methods throw a named `Error` (never a non-secure fallback) instead of resolving an
 * `AstryxResult`; `isAvailable()` is the probe to ask first.
 */
export interface AstryxCryptoApi extends AstryxCapability {
  /**
   * `byteLength` secure random bytes (0 to 65,536). Throws `TypeError` for a bad length, `QuotaExceededError` above the
   * ceiling, `NotSupportedError` without the module and `OperationError` if the generator fails; never falls back.
   */
  randomBytes(byteLength: number): Uint8Array;
  /** Fills an integer typed array in place and returns it, as Web Crypto's `crypto.getRandomValues`. */
  getRandomValues<T extends ArrayBufferView | null>(array: T): T;
  /** A version 4 UUID from secure random bytes, as Web Crypto's `crypto.randomUUID()` (lower-case, hyphenated). */
  randomUUID(): string;
}

export const AstryxCrypto: AstryxCryptoApi = {
  /** Whether the secure generator is reachable (false on web, in Jest and in builds without the module). */
  isAvailable(): boolean {
    return typeof native()?.randomBytes === 'function';
  },
  version(): number | null {
    return moduleVersion(native());
  },
  /**
   * `byteLength` secure random bytes (0 to 65,536). Throws `TypeError` for a bad length, `QuotaExceededError` above the
   * ceiling, `NotSupportedError` without the module and `OperationError` if the generator fails; never falls back.
   */
  randomBytes(byteLength: number): Uint8Array {
    if (!Number.isInteger(byteLength) || byteLength < 0)
      throw new TypeError('byteLength must be a non-negative integer');
    if (byteLength > MAX_RANDOM_BYTES)
      throw namedError(
        'QuotaExceededError',
        `At most ${MAX_RANDOM_BYTES} bytes per call`,
      );
    const module = native();
    if (module === null || typeof module.randomBytes !== 'function')
      throw namedError(
        'NotSupportedError',
        'No secure random generator in this host (AstryxCrypto)',
      );
    return nativeBytes(module, byteLength);
  },
  /** Fills an integer typed array in place and returns it, as Web Crypto's `crypto.getRandomValues`. */
  getRandomValues<T extends ArrayBufferView | null>(array: T): T {
    if (!isIntegerTypedArray(array))
      throw namedError(
        'TypeMismatchError',
        'getRandomValues takes an integer typed array',
      );
    if (array.byteLength > MAX_RANDOM_BYTES)
      throw namedError(
        'QuotaExceededError',
        `At most ${MAX_RANDOM_BYTES} bytes per call`,
      );
    const bytes = AstryxCrypto.randomBytes(array.byteLength);
    new Uint8Array(array.buffer, array.byteOffset, array.byteLength).set(bytes);
    return array;
  },
  /** A version 4 UUID from secure random bytes, as Web Crypto's `crypto.randomUUID()` (lower-case, hyphenated). */
  randomUUID(): string {
    const b = AstryxCrypto.randomBytes(16);
    b[6] = (b[6]! & 0x0f) | 0x40;
    b[8] = (b[8]! & 0x3f) | 0x80;
    const hex = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  },
};

export type CryptoPolyfillResult = {
  /** What this call set on `globalThis.crypto` (empty when everything was already there or the module is missing). */
  installed: Array<'getRandomValues' | 'randomUUID'>;
  /** Why nothing could be installed: `no-module` (no secure generator; the globals stay undefined). */
  reason?: 'no-module';
};

/**
 * Sets `globalThis.crypto.getRandomValues` and `globalThis.crypto.randomUUID` to AstryxCrypto's where they are missing
 * (an existing implementation is kept). Idempotent. Without the module nothing is installed: never a Math.random fill.
 */
export function installCryptoPolyfills(
  target: Record<string, unknown> = globalThis as unknown as Record<
    string,
    unknown
  >,
): CryptoPolyfillResult {
  if (!AstryxCrypto.isAvailable()) return {installed: [], reason: 'no-module'};
  const existing = target.crypto;
  const crypto = (
    typeof existing === 'object' && existing !== null ? existing : {}
  ) as Record<string, unknown>;
  const installed: CryptoPolyfillResult['installed'] = [];
  if (typeof crypto.getRandomValues !== 'function') {
    crypto.getRandomValues = AstryxCrypto.getRandomValues;
    installed.push('getRandomValues');
  }
  if (typeof crypto.randomUUID !== 'function') {
    crypto.randomUUID = AstryxCrypto.randomUUID;
    installed.push('randomUUID');
  }
  if (crypto !== existing) target.crypto = crypto;
  return {installed};
}
