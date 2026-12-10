// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxClientIdentity over a mocked TurboModule (null: absent; {}: an older binary; full: current). The Secure Enclave,
// StrongBox, the CSR bytes and TLS client authentication are simulator and emulator evidence.
import {Platform} from 'react-native';
import {
  AstryxClientIdentity,
  setClientIdentityModuleForTesting,
  toIdentityInfo,
} from './identity';
import type {Spec} from '../specs/NativeAstryxClientIdentity';

afterEach(() => setClientIdentityModuleForTesting(undefined));

const ok = {status: 'ok', reason: '', message: ''};

function fake(overrides: Partial<Record<keyof Spec, unknown>> = {}) {
  const module = {getConstants: () => ({version: 1}), ...overrides};
  setClientIdentityModuleForTesting(module as unknown as Spec);
  return module;
}

test('without the module: no-module; an older binary: unsupported', async () => {
  setClientIdentityModuleForTesting(null);
  expect(AstryxClientIdentity.isAvailable()).toBe(false);
  await expect(AstryxClientIdentity.createKey('work')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  fake();
  await expect(
    AstryxClientIdentity.createCsr('work', [{type: 'CN', value: 'Ada'}]),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
});

test('createKey, createCsr, sign and storeCertificate cross as one request each; optional keys only when given', async () => {
  const createKey = jest.fn(async () => ({
    ...ok,
    label: 'work',
    publicKey: 'MFkw',
    hardware: true,
  }));
  const createCsr = jest.fn(async () => ({
    ...ok,
    csr: '-----BEGIN CERTIFICATE REQUEST-----\n…',
  }));
  const sign = jest.fn(async () => ({...ok, signature: 'MEUC'}));
  const storeCertificate = jest.fn(async () => ok);
  fake({createKey, createCsr, sign, storeCertificate});
  await expect(AstryxClientIdentity.createKey('work')).resolves.toEqual({
    ok: true,
    publicKey: 'MFkw',
    isHardwareBacked: true,
    hardware: true,
  });
  expect(createKey).toHaveBeenLastCalledWith({label: 'work'});
  await AstryxClientIdentity.createKey('sim', {allowSoftware: true});
  expect(createKey).toHaveBeenLastCalledWith({
    label: 'sim',
    allowSoftware: true,
  });
  await expect(
    AstryxClientIdentity.createCsr('work', [{type: 'CN', value: 'Ada'}]),
  ).resolves.toEqual({ok: true, csr: '-----BEGIN CERTIFICATE REQUEST-----\n…'});
  expect(createCsr).toHaveBeenLastCalledWith({
    label: 'work',
    subject: [{type: 'CN', value: 'Ada'}],
  });
  await AstryxClientIdentity.createCsr(
    'work',
    [{type: 'CN', value: 'Ada'}],
    [{type: 'upn', value: 'ada@example.com'}],
  );
  expect(createCsr).toHaveBeenLastCalledWith({
    label: 'work',
    subject: [{type: 'CN', value: 'Ada'}],
    altNames: [{type: 'upn', value: 'ada@example.com'}],
  });
  // One options object (D7); the positional form above is the deprecated alias.
  await AstryxClientIdentity.createCsr('work', {
    subject: [{type: 'CN', value: 'Ada'}],
    altNames: [{type: 'dns', value: 'ada.example.com'}],
  });
  expect(createCsr).toHaveBeenLastCalledWith({
    label: 'work',
    subject: [{type: 'CN', value: 'Ada'}],
    altNames: [{type: 'dns', value: 'ada.example.com'}],
  });
  await AstryxClientIdentity.createCsr('work', {
    subject: [{type: 'CN', value: 'Ada'}],
  });
  expect(createCsr).toHaveBeenLastCalledWith({
    label: 'work',
    subject: [{type: 'CN', value: 'Ada'}],
  });
  await expect(
    AstryxClientIdentity.sign('work', 'AAEC', {input: 'digest'}),
  ).resolves.toEqual({ok: true, signature: 'MEUC'});
  expect(sign).toHaveBeenLastCalledWith({
    label: 'work',
    data: 'AAEC',
    input: 'digest',
  });
  await expect(
    AstryxClientIdentity.storeCertificate('work', ['PEM']),
  ).resolves.toEqual({ok: true});
  expect(storeCertificate).toHaveBeenLastCalledWith({
    label: 'work',
    certificates: ['PEM'],
  });
});

test('errors are data: a known reason passes through, an unknown one is error', async () => {
  fake({
    storeCertificate: jest.fn(async () => ({
      status: 'error',
      reason: 'key-mismatch',
      message: 'Not this key',
    })),
    bindToHosts: jest.fn(async () => ({
      status: 'error',
      reason: 'not-presentable',
      message: 'The app runtime',
    })),
    createKey: jest.fn(async () => ({
      status: 'error',
      label: '',
      publicKey: '',
      hardware: false,
      reason: 'gremlins',
      message: '',
    })),
  });
  await expect(
    AstryxClientIdentity.storeCertificate('work', ['PEM']),
  ).resolves.toEqual({
    ok: false,
    reason: 'key-mismatch',
    message: 'Not this key',
  });
  await expect(
    AstryxClientIdentity.bindToHosts('work', ['api.example.com']),
  ).resolves.toEqual({
    ok: false,
    reason: 'not-presentable',
    message: 'The app runtime',
  });
  await expect(AstryxClientIdentity.createKey('work')).resolves.toEqual({
    ok: false,
    reason: 'error',
  });
});

test('getInfo and list read info defensively; missing is a null info', async () => {
  const info = {
    label: 'work',
    hasCertificate: true,
    hardware: true,
    subject: 'Ada',
    notBefore: 1000,
    notAfter: -1,
    sha256: 'ab',
    hosts: ['api.example.com', 7],
  };
  fake({
    getInfo: jest
      .fn()
      .mockResolvedValueOnce({...ok, info})
      .mockResolvedValueOnce({
        status: 'missing',
        info: {},
        reason: '',
        message: '',
      }),
    list: jest.fn(async () => ({
      ...ok,
      identities: [info],
      namespace: 'preview-0123456789abcdef',
    })),
  });
  const expected = {
    label: 'work',
    hasCertificate: true,
    isHardwareBacked: true,
    subject: 'Ada',
    validFromAt: 1000,
    validUntilAt: null,
    sha256: 'ab',
    hosts: ['api.example.com'],
    isSystemIdentity: false,
    system: false,
    hardware: true,
    notBefore: 1000,
    notAfter: null,
  };
  await expect(AstryxClientIdentity.getInfo('work')).resolves.toEqual({
    ok: true,
    info: expected,
  });
  await expect(AstryxClientIdentity.getInfo('none')).resolves.toEqual({
    ok: true,
    info: null,
  });
  await expect(AstryxClientIdentity.list()).resolves.toEqual({
    ok: true,
    identities: [expected],
    namespace: 'preview-0123456789abcdef',
  });
  expect(toIdentityInfo(null)).toEqual({
    label: '',
    hasCertificate: false,
    isHardwareBacked: false,
    subject: '',
    validFromAt: null,
    validUntilAt: null,
    sha256: '',
    hosts: [],
    isSystemIdentity: false,
    system: false,
    hardware: false,
    notBefore: null,
    notAfter: null,
  });
});

test('bindToHosts and remove cross as one request each', async () => {
  const bindToHosts = jest.fn(async () => ok);
  const remove = jest.fn(async () => ok);
  fake({bindToHosts, remove});
  await expect(
    AstryxClientIdentity.bindToHosts('work', [
      'api.example.com',
      '*.example.com',
    ]),
  ).resolves.toEqual({ok: true});
  expect(bindToHosts).toHaveBeenCalledWith({
    label: 'work',
    hosts: ['api.example.com', '*.example.com'],
  });
  await expect(AstryxClientIdentity.remove('work')).resolves.toEqual({
    ok: true,
  });
  expect(remove).toHaveBeenCalledWith({label: 'work'});
});

test("an older binary's bindToHosts refusal (unsupported from a present method) reads as not-presentable", async () => {
  fake({
    bindToHosts: jest.fn(async () => ({
      status: 'error',
      reason: 'unsupported',
      message: 'Android',
    })),
  });
  await expect(
    AstryxClientIdentity.bindToHosts('work', ['api.example.com']),
  ).resolves.toEqual({
    ok: false,
    reason: 'not-presentable',
    message: 'Android',
  });
});

test("the app runtime's exact-host rule answers invalid-host with the native message", async () => {
  fake({
    bindToHosts: jest.fn(async () => ({
      status: 'error',
      reason: 'invalid-host',
      message: "The app's runtime binds exact hosts",
    })),
  });
  await expect(
    AstryxClientIdentity.bindToHosts('work', ['*.example.com']),
  ).resolves.toEqual({
    ok: false,
    reason: 'invalid-host',
    message: "The app's runtime binds exact hosts",
  });
});

describe('system identities (version 3, Android KeyChain)', () => {
  const os = Platform.OS;
  afterEach(() => {
    setClientIdentityModuleForTesting(undefined);
    Platform.OS = os;
  });
  it('passes the label, a kept alias and the host; maps ok, cancelled and failures', async () => {
    const useSystemIdentity = jest.fn(
      async (request: {label: string; alias?: string; hosts: string[]}) =>
        request.alias === 'gone'
          ? {
              status: 'cancelled',
              label: request.label,
              alias: '',
              subject: '',
              reason: '',
              message: '',
            }
          : {
              status: 'ok',
              label: request.label,
              alias: request.alias ?? 'mdm-cert',
              subject: 'CN=Ada',
              reason: '',
              message: '',
            },
    );
    setClientIdentityModuleForTesting({
      getConstants: () => ({version: 3}),
      useSystemIdentity,
    } as never);
    // The probe is the platform plus the method: an iOS or engine binary at any revision has no system store.
    expect(AstryxClientIdentity.supports('systemIdentity')).toBe(false);
    Platform.OS = 'android';
    expect(AstryxClientIdentity.supports('systemIdentity')).toBe(true);
    expect(AstryxClientIdentity.hasSystemIdentities()).toBe(true);
    expect(
      await AstryxClientIdentity.useSystemIdentity('work', {
        hosts: ['api.example.com'],
      }),
    ).toEqual({ok: true, alias: 'mdm-cert', subject: 'CN=Ada'});
    expect(useSystemIdentity).toHaveBeenLastCalledWith({
      label: 'work',
      hosts: ['api.example.com'],
    });
    expect(
      await AstryxClientIdentity.useSystemIdentity('work', {
        hosts: ['api.example.com'],
        alias: 'kept',
      }),
    ).toEqual({ok: true, alias: 'kept', subject: 'CN=Ada'});
    expect(
      await AstryxClientIdentity.useSystemIdentity('work', {
        hosts: ['api.example.com'],
        alias: 'gone',
      }),
    ).toEqual({ok: false, reason: 'cancelled'});
  });
  it("an older binary: unsupported (it predates the method); iOS: no-system-identities (a platform limit, the module reason) — supports('systemIdentity') says which binaries offer it", async () => {
    Platform.OS = 'android';
    setClientIdentityModuleForTesting({
      getConstants: () => ({version: 2}),
    } as never);
    expect(AstryxClientIdentity.supports('systemIdentity')).toBe(false);
    expect(
      await AstryxClientIdentity.useSystemIdentity('work', {
        hosts: ['a.example.com'],
      }),
    ).toMatchObject({ok: false, reason: 'unsupported'});
    Platform.OS = 'ios';
    setClientIdentityModuleForTesting({
      getConstants: () => ({version: 2}),
      useSystemIdentity: async () => ({
        status: 'error',
        reason: 'unsupported',
        message: 'iOS has no system certificate store for apps',
      }),
    } as never);
    expect(AstryxClientIdentity.supports('systemIdentity')).toBe(false);
    // iOS at version 4 with the method present: still no system store, so still false.
    setClientIdentityModuleForTesting({
      getConstants: () => ({version: 4, simulator: false}),
      useSystemIdentity: async () => ({
        status: 'error',
        reason: 'no-system-identities',
        message: '',
      }),
    } as never);
    expect(AstryxClientIdentity.supports('systemIdentity')).toBe(false);
    setClientIdentityModuleForTesting({
      getConstants: () => ({version: 2}),
      useSystemIdentity: async () => ({
        status: 'error',
        reason: 'unsupported',
        message: 'iOS has no system certificate store for apps',
      }),
    } as never);
    expect(
      await AstryxClientIdentity.useSystemIdentity('work', {
        hosts: ['a.example.com'],
      }),
    ).toEqual({
      ok: false,
      reason: 'no-system-identities',
      message: 'iOS has no system certificate store for apps',
    });
    // The current iOS stub and the engine answer the token themselves: it crosses as is, never as `error`.
    setClientIdentityModuleForTesting({
      getConstants: () => ({version: 2}),
      useSystemIdentity: async () => ({
        status: 'error',
        label: 'work',
        alias: '',
        subject: '',
        reason: 'no-system-identities',
        message: 'iOS has no system certificate store for apps',
      }),
    } as never);
    expect(
      await AstryxClientIdentity.useSystemIdentity('work', {
        hosts: ['a.example.com'],
      }),
    ).toEqual({
      ok: false,
      reason: 'no-system-identities',
      message: 'iOS has no system certificate store for apps',
    });
  });
  it('a refusal (not allowed in this runtime, a wildcard host) reads as itself', async () => {
    setClientIdentityModuleForTesting({
      getConstants: () => ({version: 3}),
      useSystemIdentity: async (r: {hosts: string[]}) => ({
        status: 'error',
        reason: r.hosts.some(h => h.includes('*'))
          ? 'invalid-host'
          : 'not-allowed',
        message: '',
      }),
    } as never);
    expect(
      await AstryxClientIdentity.useSystemIdentity('work', {
        hosts: ['a.example.com'],
      }),
    ).toMatchObject({ok: false, reason: 'not-allowed'});
    expect(
      await AstryxClientIdentity.useSystemIdentity('work', {
        hosts: ['*.example.com'],
      }),
    ).toMatchObject({ok: false, reason: 'invalid-host'});
  });
});

describe('the simulator signal (version 4, both platforms)', () => {
  it('isSimulator reads the constant: true, false, or null where the binary predates it or the module is absent', () => {
    fake({getConstants: () => ({version: 4, simulator: true})});
    expect(AstryxClientIdentity.isSimulator()).toBe(true);
    fake({getConstants: () => ({version: 4, simulator: false})});
    expect(AstryxClientIdentity.isSimulator()).toBe(false);
    fake({getConstants: () => ({version: 3})});
    expect(AstryxClientIdentity.isSimulator()).toBeNull();
    fake({getConstants: () => ({version: 4, simulator: 'yes'})});
    expect(AstryxClientIdentity.isSimulator()).toBeNull();
    fake({
      getConstants: () => {
        throw new Error('no constants');
      },
    });
    expect(AstryxClientIdentity.isSimulator()).toBeNull();
    setClientIdentityModuleForTesting(null);
    expect(AstryxClientIdentity.isSimulator()).toBeNull();
  });

  it('createKey carries isSimulator on both branches when the native result says so, and leaves it out on a device', async () => {
    fake({
      createKey: async () => ({
        ...ok,
        label: 'sim',
        publicKey: 'MFkw',
        hardware: false,
        simulator: true,
      }),
    });
    await expect(
      AstryxClientIdentity.createKey('sim', {allowSoftware: true}),
    ).resolves.toEqual({
      ok: true,
      publicKey: 'MFkw',
      isHardwareBacked: false,
      isSimulator: true,
      hardware: false,
    });
    fake({
      createKey: async () => ({
        status: 'error',
        label: 'sim',
        publicKey: '',
        hardware: false,
        simulator: true,
        reason: 'no-secure-hardware',
        message: 'The Simulator has no Secure Enclave',
      }),
    });
    await expect(AstryxClientIdentity.createKey('sim')).resolves.toEqual({
      ok: false,
      reason: 'no-secure-hardware',
      message: 'The Simulator has no Secure Enclave',
      isSimulator: true,
    });
    fake({
      createKey: async () => ({
        ...ok,
        label: 'work',
        publicKey: 'MFkw',
        hardware: true,
      }),
    });
    const device = await AstryxClientIdentity.createKey('work');
    expect(device).toEqual({
      ok: true,
      publicKey: 'MFkw',
      isHardwareBacked: true,
      hardware: true,
    });
    expect('isSimulator' in device).toBe(false);
  });
});
