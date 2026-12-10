// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCrypto and the polyfill installer over a mocked TurboModule (null: absent; a fake drawing from Node's
// crypto: present). The system generators themselves (SecRandomCopyBytes, SecureRandom, arc4random_buf) are device and
// engine evidence, not Jest facts.
import {randomBytes as nodeRandomBytes} from 'crypto';
import {readFileSync} from 'fs';
import {join} from 'path';
import {
  AstryxCrypto,
  decodeBase64,
  installCryptoPolyfills,
  MAX_RANDOM_BYTES,
  setCryptoModuleForTesting,
} from './crypto';
import type {Spec} from '../specs/NativeAstryxCrypto';

afterEach(() => setCryptoModuleForTesting(undefined));

function fake(
  randomBytes: (n: number) => string = n =>
    nodeRandomBytes(n).toString('base64'),
) {
  const module = {
    getConstants: () => ({version: 1}),
    randomBytes: jest.fn((request: {byteLength: number}) =>
      randomBytes(request.byteLength),
    ),
  };
  setCryptoModuleForTesting(module as unknown as Spec);
  return module;
}

test('decodeBase64 round-trips every length and refuses bad input', () => {
  for (let n = 0; n < 40; n++) {
    const bytes = nodeRandomBytes(n);
    expect(Buffer.from(decodeBase64(bytes.toString('base64'))!)).toEqual(bytes);
    expect(
      Buffer.from(decodeBase64(bytes.toString('base64').replace(/[=]+$/, ''))!),
    ).toEqual(bytes);
  }
  expect(decodeBase64('ab$c')).toBeNull();
  expect(decodeBase64('a')).toBeNull();
});

test('without the module: unavailable, every random call throws, never Math.random', () => {
  setCryptoModuleForTesting(null);
  expect(AstryxCrypto.isAvailable()).toBe(false);
  expect(AstryxCrypto.version()).toBeNull();
  expect(() => AstryxCrypto.randomBytes(16)).toThrow(
    expect.objectContaining({name: 'NotSupportedError'}),
  );
  expect(() => AstryxCrypto.getRandomValues(new Uint8Array(4))).toThrow(
    expect.objectContaining({name: 'NotSupportedError'}),
  );
  expect(() => AstryxCrypto.randomUUID()).toThrow(
    expect.objectContaining({name: 'NotSupportedError'}),
  );
  // A binary whose module lacks the method is the same as none.
  setCryptoModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(AstryxCrypto.isAvailable()).toBe(false);
  expect(() => AstryxCrypto.randomBytes(1)).toThrow(
    expect.objectContaining({name: 'NotSupportedError'}),
  );
  // And no code path reaches a non-secure source (Jest's own internals call Math.random, so this reads the source).
  expect(readFileSync(join(__dirname, 'crypto.ts'), 'utf8')).not.toMatch(
    /Math\.random\s*\(/,
  );
});

test('randomBytes: native bytes, length rules, the Web Crypto ceiling', () => {
  const module = fake();
  expect(AstryxCrypto.isAvailable()).toBe(true);
  expect(AstryxCrypto.version()).toBe(1);
  const a = AstryxCrypto.randomBytes(32);
  expect(a).toBeInstanceOf(Uint8Array);
  expect(a).toHaveLength(32);
  expect(module.randomBytes).toHaveBeenCalledWith({byteLength: 32});
  expect(AstryxCrypto.randomBytes(0)).toHaveLength(0);
  expect(AstryxCrypto.randomBytes(MAX_RANDOM_BYTES)).toHaveLength(
    MAX_RANDOM_BYTES,
  );
  expect(() => AstryxCrypto.randomBytes(MAX_RANDOM_BYTES + 1)).toThrow(
    expect.objectContaining({name: 'QuotaExceededError'}),
  );
  expect(() => AstryxCrypto.randomBytes(-1)).toThrow(TypeError);
  expect(() => AstryxCrypto.randomBytes(1.5)).toThrow(TypeError);
});

test('randomBytes fails closed when the generator answers nothing or the wrong length', () => {
  fake(() => '');
  expect(() => AstryxCrypto.randomBytes(8)).toThrow(
    expect.objectContaining({name: 'OperationError'}),
  );
  fake(n => nodeRandomBytes(n - 1).toString('base64'));
  expect(() => AstryxCrypto.randomBytes(8)).toThrow(
    expect.objectContaining({name: 'OperationError'}),
  );
});

test('getRandomValues fills integer typed arrays in place (views included) and refuses the rest', () => {
  fake(n => Buffer.alloc(n, 0xab).toString('base64'));
  const u32 = new Uint32Array(4);
  expect(AstryxCrypto.getRandomValues(u32)).toBe(u32);
  expect([...u32]).toEqual([0xabababab, 0xabababab, 0xabababab, 0xabababab]);
  const buffer = new Uint8Array(8);
  AstryxCrypto.getRandomValues(new Uint8Array(buffer.buffer, 2, 4));
  expect([...buffer]).toEqual([0, 0, 0xab, 0xab, 0xab, 0xab, 0, 0]);
  for (const ok of [
    new Int8Array(2),
    new Uint8ClampedArray(2),
    new Int16Array(2),
    new Uint16Array(2),
    new Int32Array(2),
    new BigInt64Array(1),
    new BigUint64Array(1),
  ]) {
    expect(() => AstryxCrypto.getRandomValues(ok)).not.toThrow();
  }
  for (const bad of [
    new Float32Array(2),
    new Float64Array(2),
    new DataView(new ArrayBuffer(2)),
    [1, 2],
    null,
  ]) {
    expect(() =>
      AstryxCrypto.getRandomValues(bad as unknown as Uint8Array),
    ).toThrow(expect.objectContaining({name: 'TypeMismatchError'}));
  }
  expect(() =>
    AstryxCrypto.getRandomValues(new Uint8Array(MAX_RANDOM_BYTES + 1)),
  ).toThrow(expect.objectContaining({name: 'QuotaExceededError'}));
});

test('randomUUID is version 4, variant 10, from 16 native bytes', () => {
  const module = fake();
  const id = AstryxCrypto.randomUUID();
  expect(id).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  expect(module.randomBytes).toHaveBeenCalledWith({byteLength: 16});
  expect(AstryxCrypto.randomUUID()).not.toBe(id);
});

test('installCryptoPolyfills: installs what is missing, keeps what exists, nothing without the module', () => {
  setCryptoModuleForTesting(null);
  const bare: Record<string, unknown> = {};
  expect(installCryptoPolyfills(bare)).toEqual({
    installed: [],
    reason: 'no-module',
  });
  expect(bare.crypto).toBeUndefined();

  fake();
  const target: Record<string, unknown> = {};
  expect(installCryptoPolyfills(target)).toEqual({
    installed: ['getRandomValues', 'randomUUID'],
  });
  const crypto = target.crypto as {
    getRandomValues: (a: Uint8Array) => Uint8Array;
    randomUUID: () => string;
  };
  expect(crypto.getRandomValues(new Uint8Array(8))).toHaveLength(8);
  // Detached from the object, as libraries call it (`const {getRandomValues} = crypto`).
  const {getRandomValues} = crypto;
  expect(getRandomValues(new Uint8Array(3))).toHaveLength(3);
  expect(crypto.randomUUID()).toHaveLength(36);
  expect(installCryptoPolyfills(target)).toEqual({installed: []});

  const own = () => new Uint8Array(0);
  const existing: Record<string, unknown> = {
    crypto: {getRandomValues: own, subtle: 'kept'},
  };
  expect(installCryptoPolyfills(existing)).toEqual({installed: ['randomUUID']});
  expect((existing.crypto as {getRandomValues: unknown}).getRandomValues).toBe(
    own,
  );
  expect((existing.crypto as {subtle: unknown}).subtle).toBe('kept');
});
