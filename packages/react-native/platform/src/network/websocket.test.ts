// Copyright (c) Meta Platforms, Inc. and affiliates.

// createWebSocket's header rules and the constructor call (a stand-in WebSocket records its arguments). The handshake
// itself (SocketRocket, OkHttp, the engine's helper) is device and engine evidence.
import {
  checkWebSocketHeaders,
  createWebSocket,
  isAllowedWebSocketHeader,
} from './websocket';
import {withRedirectModes} from './fetch';
import {ORIGIN_MODE_HEADER, resetOriginWarningForTesting} from './origin';
import {setNetworkModuleForTesting} from './handle';
import type {Spec} from '../specs/NativeAstryxNetwork';

const runtime = (project: boolean) =>
  setNetworkModuleForTesting({
    getConstants: () => ({version: 4}),
    redirectModes: () => project,
  } as unknown as Spec);
afterEach(() => setNetworkModuleForTesting(undefined));

const realWebSocket = globalThis.WebSocket;
let calls: unknown[][] = [];
beforeEach(() => {
  calls = [];
  (globalThis as {WebSocket: unknown}).WebSocket = class {
    constructor(...args: unknown[]) {
      calls.push(args);
    }
  };
});
afterAll(() => {
  (globalThis as {WebSocket: unknown}).WebSocket = realWebSocket;
});

test('Origin, Cookie and custom headers pass; handshake-owned ones do not', () => {
  for (const name of [
    'Origin',
    'Cookie',
    'Authorization',
    'X-Client',
    'user-agent',
  ])
    expect(isAllowedWebSocketHeader(name, 'v')).toBe(true);
  for (const name of [
    'Host',
    'connection',
    'Upgrade',
    'Content-Length',
    'Transfer-Encoding',
    'Sec-WebSocket-Key',
    'sec-websocket-protocol',
    'Sec-WebSocket-Version',
    'bad name',
    '',
  ]) {
    expect(isAllowedWebSocketHeader(name, 'v')).toBe(false);
  }
  expect(isAllowedWebSocketHeader('X-A', 'a\r\nX-B: b')).toBe(false);
  expect(isAllowedWebSocketHeader('X-A', 'a\0')).toBe(false);
  expect(isAllowedWebSocketHeader('X-A', 1 as unknown as string)).toBe(false);
});

test('checkWebSocketHeaders throws a TypeError naming the refused header', () => {
  expect(checkWebSocketHeaders(undefined)).toEqual({});
  expect(checkWebSocketHeaders({Origin: 'https://a.example.com'})).toEqual({
    Origin: 'https://a.example.com',
  });
  expect(() => checkWebSocketHeaders({Host: 'evil'})).toThrow(
    new TypeError(
      'createWebSocket: the header "Host" cannot be set on a WebSocket handshake',
    ),
  );
});

test('createWebSocket passes protocols and headers as React Native third argument', () => {
  createWebSocket('wss://a.example.com/live', {
    protocols: ['v1'],
    headers: {Authorization: 'Bearer t', Cookie: 'x=1'},
  });
  expect(calls).toEqual([
    [
      'wss://a.example.com/live',
      ['v1'],
      {headers: {Authorization: 'Bearer t', Cookie: 'x=1'}},
    ],
  ]);
  createWebSocket('ws://127.0.0.1:8080');
  expect(calls[1]).toEqual(['ws://127.0.0.1:8080', undefined, {headers: {}}]);
});

test('createWebSocket refuses before connecting', () => {
  expect(() => createWebSocket('https://a.example.com')).toThrow(TypeError);
  expect(() =>
    createWebSocket('wss://a.example.com', {
      headers: {'Sec-WebSocket-Key': 'x'},
    }),
  ).toThrow(TypeError);
  expect(calls).toEqual([]);
});

test("Origin is the platform's: self by default, project on request; a hand-set one is dropped with one warning", () => {
  runtime(true);
  resetOriginWarningForTesting();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  createWebSocket('wss://a.example.com/live', {
    headers: {Origin: 'https://evil.example', 'X-A': '1'},
  });
  createWebSocket('wss://a.example.com/live', {
    headers: {origin: 'https://evil.example'},
  });
  expect(calls[0]![2]).toEqual({headers: {'X-A': '1'}});
  expect(calls[1]![2]).toEqual({headers: {}});
  expect(warn).toHaveBeenCalledTimes(1);
  createWebSocket('wss://a.example.com/live', {origin: 'project'});
  expect(calls[2]![2]).toEqual({headers: {[ORIGIN_MODE_HEADER]: 'project'}});
  createWebSocket('wss://a.example.com/live', {
    origin: 'self',
    headers: {'X-Astryx-Origin': 'project'},
  });
  expect(calls[3]![2]).toEqual({headers: {}});
  expect(() =>
    createWebSocket('wss://a.example.com/live', {
      origin: 'https://evil.example' as never,
    }),
  ).toThrow(TypeError);
  warn.mockRestore();
});

test("the app runtime never sends the internal mode header to a server (React Native's handler would pass it on); 'project' has no effect there and says so once per call site in development", async () => {
  runtime(false);
  resetOriginWarningForTesting();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  createWebSocket('wss://a.example.com/live', {origin: 'project'});
  expect(calls[0]![2]).toEqual({headers: {}});
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenLastCalledWith(
    expect.stringContaining(
      "createWebSocket: origin 'project' has no effect in this runtime",
    ),
  );
  createWebSocket('wss://a.example.com/live', {origin: 'project'});
  createWebSocket('wss://a.example.com/live', {origin: 'self'});
  createWebSocket('wss://a.example.com/live');
  expect(warn).toHaveBeenCalledTimes(1);
  // Each call site warns on its own: fetch's warning is not silenced by this one.
  await withRedirectModes(async () => 'response')('https://a.example.com/', {
    origin: 'project',
  });
  expect(warn).toHaveBeenCalledTimes(2);
  expect(warn).toHaveBeenLastCalledWith(
    expect.stringContaining("fetch: origin 'project'"),
  );
  warn.mockRestore();
});
