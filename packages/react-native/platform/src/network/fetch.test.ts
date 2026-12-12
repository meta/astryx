// Copyright (c) Meta Platforms, Inc. and affiliates.

// The fetch wrapper's mode header and fail-closed gate (a recording stand-in fetch; the native handlers' redirect rules
// are device evidence).
import {
  installRedirectModes,
  REDIRECT_MODE_HEADER,
  withRedirectModes,
} from './fetch';
import {ORIGIN_MODE_HEADER, resetOriginWarningForTesting} from './origin';
import {setNetworkModuleForTesting} from './handle';
import type {Spec} from '../specs/NativeAstryxNetwork';

afterEach(() => setNetworkModuleForTesting(undefined));
const version = (v: number, redirectModes = true) =>
  setNetworkModuleForTesting({
    getConstants: () => ({version: v}),
    redirectModes: () => redirectModes,
  } as unknown as Spec);

function recorder() {
  const calls: [unknown, Record<string, unknown> | undefined][] = [];
  const base = jest.fn(
    async (input: unknown, init?: Record<string, unknown>) => {
      calls.push([input, init]);
      return 'response';
    },
  );
  return {calls, fetch: withRedirectModes(base), base};
}

test('follow (and no mode) passes through untouched', async () => {
  version(4);
  const {calls, fetch} = recorder();
  const init = {headers: {A: '1'}};
  await fetch('https://a.example.com/', init);
  await fetch('https://a.example.com/', {redirect: 'follow'});
  expect(calls[0]).toEqual(['https://a.example.com/', init]);
  expect(calls[1]![1]).toEqual({redirect: 'follow'});
});

test('error and manual add the internal header, keeping the caller headers in every form', async () => {
  version(4);
  const {calls, fetch} = recorder();
  await fetch('https://a.example.com/', {
    redirect: 'manual',
    headers: {Authorization: 'Bearer t'},
  });
  expect(calls[0]![1]).toEqual({
    redirect: 'manual',
    headers: {Authorization: 'Bearer t', [REDIRECT_MODE_HEADER]: 'manual'},
  });
  await fetch('https://a.example.com/', {
    redirect: 'error',
    headers: [['X-A', '1']],
  });
  expect(calls[1]![1]!.headers).toEqual({
    'X-A': '1',
    [REDIRECT_MODE_HEADER]: 'error',
  });
  const headers = new Map([['x-b', '2']]);
  await fetch('https://a.example.com/', {redirect: 'error', headers});
  expect(calls[2]![1]!.headers).toEqual({
    'x-b': '2',
    [REDIRECT_MODE_HEADER]: 'error',
  });
  // A caller cannot smuggle another mode in by hand.
  await fetch('https://a.example.com/', {
    redirect: 'manual',
    headers: {'x-astryx-redirect': 'follow'},
  });
  expect(calls[3]![1]!.headers).toEqual({[REDIRECT_MODE_HEADER]: 'manual'});
  // A Request-like input carries its own mode and headers.
  await fetch({
    url: 'https://a.example.com/',
    redirect: 'manual',
    headers: {C: '3'},
  });
  expect(calls[4]![1]!.headers).toEqual({
    C: '3',
    [REDIRECT_MODE_HEADER]: 'manual',
  });
});

test('fails closed on older hosts and refuses unknown modes', async () => {
  const {fetch, base} = recorder();
  version(2);
  await expect(
    fetch('https://a.example.com/', {redirect: 'manual'}),
  ).rejects.toThrow(TypeError);
  setNetworkModuleForTesting(null);
  await expect(
    fetch('https://a.example.com/', {redirect: 'error'}),
  ).rejects.toThrow(TypeError);
  // The app's own runtime on a device keeps React Native's handler.
  version(4, false);
  await expect(
    fetch('https://a.example.com/', {redirect: 'manual'}),
  ).rejects.toThrow(TypeError);
  setNetworkModuleForTesting({
    getConstants: () => ({version: 4}),
  } as unknown as Spec);
  await expect(
    fetch('https://a.example.com/', {redirect: 'manual'}),
  ).rejects.toThrow(TypeError);
  version(4);
  await expect(
    fetch('https://a.example.com/', {redirect: 'sideways'}),
  ).rejects.toThrow(TypeError);
  expect(base).not.toHaveBeenCalled();
});

test('installRedirectModes wraps once', () => {
  const original = jest.fn();
  const target: Record<string, unknown> = {fetch: original};
  expect(installRedirectModes(target)).toBe(true);
  const first = target.fetch;
  expect(first).not.toBe(original);
  expect(installRedirectModes(target)).toBe(true);
  expect(target.fetch).toBe(first);
  expect(installRedirectModes({})).toBe(false);
});

test('origin: none unless asked; a hand-set one is dropped with one warning; anything else is a TypeError', async () => {
  version(4);
  resetOriginWarningForTesting();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const {calls, fetch} = recorder();
  await fetch('https://a.example.com/', {
    headers: {Origin: 'https://evil.example', A: '1'},
  });
  expect(calls[0]![1]!.headers).toEqual({A: '1'});
  await fetch('https://a.example.com/', {
    headers: {origin: 'https://evil.example'},
  });
  expect(calls[1]![1]!.headers).toEqual({});
  expect(warn).toHaveBeenCalledTimes(1);
  await fetch('https://a.example.com/', {origin: 'project'} as never);
  expect(calls[2]![1]).toEqual({headers: {[ORIGIN_MODE_HEADER]: 'project'}});
  await fetch('https://a.example.com/', {
    origin: 'self',
    headers: {'X-Astryx-Origin': 'project'},
  } as never);
  expect(calls[3]![1]).toEqual({headers: {[ORIGIN_MODE_HEADER]: 'self'}});
  await expect(
    fetch('https://a.example.com/', {origin: 'https://evil.example'} as never),
  ).rejects.toThrow(TypeError);
  warn.mockRestore();
});

test("origin in the app runtime: left as React Native handles it (only a bad value is refused); 'project' has no effect there and says so once per call site in development", async () => {
  version(4, false);
  resetOriginWarningForTesting();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const {calls, fetch} = recorder();
  const init = {headers: {Origin: 'https://app.example'}};
  await fetch('https://a.example.com/', init);
  expect(calls[0]).toEqual(['https://a.example.com/', init]);
  expect(warn).not.toHaveBeenCalled();
  await expect(
    fetch('https://a.example.com/', {origin: 'elsewhere'} as never),
  ).rejects.toThrow(TypeError);
  // No project origin in this runtime: the request goes out untouched, with one warning for this call site (fetch).
  const asked = {origin: 'project', headers: {A: '1'}};
  await fetch('https://a.example.com/', asked as never);
  expect(calls[1]).toEqual(['https://a.example.com/', asked]);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenLastCalledWith(
    expect.stringContaining(
      "fetch: origin 'project' has no effect in this runtime",
    ),
  );
  await fetch('https://a.example.com/', {origin: 'project'} as never);
  await fetch('https://a.example.com/', {origin: 'self'} as never);
  expect(warn).toHaveBeenCalledTimes(1);
  // An older host (a project before AstryxNetwork 4) has none either.
  version(2);
  resetOriginWarningForTesting();
  await fetch('https://a.example.com/', {origin: 'project'} as never);
  expect(warn).toHaveBeenCalledTimes(2);
  warn.mockRestore();
});
