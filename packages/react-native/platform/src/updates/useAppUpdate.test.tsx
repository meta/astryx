// Copyright (c) Meta Platforms, Inc. and affiliates.

// useAppUpdate's timing over a scripted provider: a check at mount and on each return to the foreground, the hourly hold
// after a real answer, bounded retries on no-answer, Not now and install through the hook, and the Preview project's
// silence. Fake timers; AppState is spied.
import React from 'react';
import {AppState, Linking} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {mockPlatform} from '../testing';
import type {
  AppUpdateState,
  UpdateCheckResult,
  UseAppUpdateOptions,
} from './types';
import {AstryxUpdates, resetUpdatesForTesting} from './updates';
import {APP_UPDATE_DEFAULTS, useAppUpdate} from './useAppUpdate';

const MARKER = '__astryxPreviewPrelude';
const OFFER: UpdateCheckResult = {
  ok: true,
  available: true,
  version: '14',
  installUrl: 'https://builds.example.com/install/14',
  basis: 'build',
};
const NONE: UpdateCheckResult = {ok: true, available: false};
const NO_ANSWER: UpdateCheckResult = {ok: false, reason: 'no-answer'};

let listeners: Array<(state: string) => void> = [];
let platform: ReturnType<typeof mockPlatform>;

beforeEach(() => {
  jest.useFakeTimers();
  listeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _type: string,
    listener: (state: string) => void,
  ) => {
    listeners.push(listener);
    return {remove: () => undefined};
  }) as never);
  platform = mockPlatform({platformInfo: 'current', storage: 'current'});
});

afterEach(() => {
  platform.restore();
  resetUpdatesForTesting();
  delete (globalThis as Record<string, unknown>)[MARKER];
  jest.clearAllMocks();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

function script(answers: UpdateCheckResult[]) {
  const check = jest.fn(async () =>
    answers.length > 1 ? answers.shift()! : answers[0]!,
  );
  AstryxUpdates.registerProvider({id: 'scripted', check});
  return check;
}

function render(options?: UseAppUpdateOptions) {
  let latest: AppUpdateState | null = null;
  function Probe() {
    latest = useAppUpdate(options);
    return null;
  }
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Probe />);
  });
  return {tree, last: () => latest!};
}

const settle = () => act(async () => undefined);
const foreground = () =>
  act(async () => listeners.forEach(listener => listener('active')));
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

test('checks at mount, offers an available answer, and holds for recheckMs across foregrounds', async () => {
  const check = script([OFFER]);
  const {last} = render();
  await settle();
  expect(check).toHaveBeenCalledTimes(1);
  expect(last().offer).toMatchObject({
    version: '14',
    installUrl: 'https://builds.example.com/install/14',
  });
  expect(last().isChecking).toBe(false);
  expect(last().lastResult).toEqual(OFFER);
  await foreground();
  expect(check).toHaveBeenCalledTimes(1);
  // One hour later the next foreground checks again (the default hold).
  await advance(APP_UPDATE_DEFAULTS.recheckMs);
  await foreground();
  expect(check).toHaveBeenCalledTimes(2);
  // A background transition is not a foreground.
  await advance(APP_UPDATE_DEFAULTS.recheckMs);
  await act(async () => listeners.forEach(listener => listener('background')));
  expect(check).toHaveBeenCalledTimes(2);
});

test('no-answer retries retryMs × retries, then waits for the next foreground; a real answer stops the retries', async () => {
  const check = script([
    NO_ANSWER,
    NO_ANSWER,
    NO_ANSWER,
    NO_ANSWER,
    NO_ANSWER,
    NO_ANSWER,
    NO_ANSWER,
    NO_ANSWER,
    NONE,
  ]);
  const {last} = render();
  await settle();
  expect(check).toHaveBeenCalledTimes(1);
  expect(last().isChecking).toBe(true);
  expect(last().offer).toBeNull();
  for (let retry = 1; retry <= APP_UPDATE_DEFAULTS.retries; retry++) {
    await advance(APP_UPDATE_DEFAULTS.retryMs);
    expect(check).toHaveBeenCalledTimes(1 + retry);
  }
  // Seven no-answers: the retries are spent; nothing more until a foreground.
  expect(last().isChecking).toBe(false);
  await advance(APP_UPDATE_DEFAULTS.retryMs * 10);
  expect(check).toHaveBeenCalledTimes(1 + APP_UPDATE_DEFAULTS.retries);
  // A no-answer is no real answer, so the foreground checks at once (no hold) and retries again.
  await foreground();
  expect(check).toHaveBeenCalledTimes(2 + APP_UPDATE_DEFAULTS.retries);
  await advance(APP_UPDATE_DEFAULTS.retryMs);
  expect(check).toHaveBeenCalledTimes(3 + APP_UPDATE_DEFAULTS.retries);
  expect(last().lastResult).toEqual(NONE);
  expect(last().isChecking).toBe(false);
  await advance(APP_UPDATE_DEFAULTS.retryMs * 10);
  expect(check).toHaveBeenCalledTimes(3 + APP_UPDATE_DEFAULTS.retries);
});

test('refused and unavailable are real answers: no retry, the hold applies, nothing offered', async () => {
  const check = script([{ok: false, reason: 'refused'}]);
  const {last} = render({retryMs: 1000, retries: 3});
  await settle();
  await advance(10_000);
  expect(check).toHaveBeenCalledTimes(1);
  expect(last().offer).toBeNull();
  expect(last().lastResult).toEqual({ok: false, reason: 'refused'});
  await foreground();
  expect(check).toHaveBeenCalledTimes(1);
});

test('options: a shorter hold and retry budget', async () => {
  const check = script([NO_ANSWER, NO_ANSWER, NONE]);
  render({recheckMs: 5000, retryMs: 100, retries: 1});
  await settle();
  await advance(100);
  expect(check).toHaveBeenCalledTimes(2);
  await advance(1000);
  expect(check).toHaveBeenCalledTimes(2);
  await foreground();
  expect(check).toHaveBeenCalledTimes(3);
  await foreground();
  expect(check).toHaveBeenCalledTimes(3);
  await advance(5000);
  await foreground();
  expect(check).toHaveBeenCalledTimes(4);
});

test('checkNow ignores the hold; dismiss is Not now for the offer; install opens its URL', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  const check = script([OFFER]);
  const {last} = render();
  await settle();
  await act(async () => {
    await last().checkNow();
  });
  expect(check).toHaveBeenCalledTimes(2);
  await act(async () => {
    await expect(last().install()).resolves.toEqual({ok: true});
  });
  expect(open).toHaveBeenCalledWith('https://builds.example.com/install/14');
  await act(async () => {
    await expect(last().dismiss()).resolves.toEqual({ok: true});
  });
  expect(last().offer).toBeNull();
  await act(async () => {
    await expect(last().dismiss()).resolves.toMatchObject({
      ok: false,
      reason: 'no-offer',
    });
    await expect(last().install()).resolves.toMatchObject({
      ok: false,
      reason: 'no-offer',
    });
  });
  // The dismissed version stays quiet on the next check; a newer one shows.
  await act(async () => {
    await last().checkNow();
  });
  expect(last().offer).toBeNull();
  AstryxUpdates.registerProvider({
    id: 'next',
    check: async () => ({...OFFER, version: '15'}),
  });
  await act(async () => {
    await last().checkNow();
  });
  expect(last().offer).toMatchObject({version: '15'});
});

test('a second hook instance inside the hold shows the same offer without another check', async () => {
  const check = script([OFFER]);
  const first = render();
  await settle();
  const second = render();
  await settle();
  expect(check).toHaveBeenCalledTimes(1);
  expect(second.last().offer).toMatchObject({version: '14'});
  expect(first.last().offer).toMatchObject({version: '14'});
});

test('instances hear each other: Not now on one line clears the other; a direct check() or dismiss() reaches every mounted line', async () => {
  const check = script([OFFER]);
  const line = render();
  const about = render();
  await settle();
  expect(check).toHaveBeenCalledTimes(1);
  expect(line.last().offer).toMatchObject({version: '14'});
  expect(about.last().offer).toMatchObject({version: '14'});
  await act(async () => {
    await line.last().dismiss();
  });
  expect(about.last().offer).toBeNull();
  expect(line.last().offer).toBeNull();
  // A direct check from outside the hooks (a test knob) with a newer build reaches both.
  AstryxUpdates.registerProvider({
    id: 'knob',
    check: async () => ({...OFFER, version: '15'}),
  });
  await act(async () => {
    await AstryxUpdates.check();
  });
  expect(line.last().offer).toMatchObject({version: '15'});
  expect(about.last().offer).toMatchObject({version: '15'});
  expect(about.last().lastResult).toMatchObject({ok: true, version: '15'});
  await act(async () => {
    await AstryxUpdates.dismiss('15');
  });
  expect(line.last().offer).toBeNull();
  expect(about.last().offer).toBeNull();
  // An unmounted line stops listening.
  act(() => about.tree.unmount());
  AstryxUpdates.registerProvider({
    id: 'knob2',
    check: async () => ({...OFFER, version: '16'}),
  });
  await act(async () => {
    await AstryxUpdates.check();
  });
  expect(line.last().offer).toMatchObject({version: '16'});
});

test('unmounting cancels the retries', async () => {
  const check = script([NO_ANSWER]);
  const {tree} = render({retryMs: 100});
  await settle();
  act(() => tree.unmount());
  await advance(10_000);
  expect(check).toHaveBeenCalledTimes(1);
});

test("in a Preview project's runtime the hook never calls the provider and offers nothing", async () => {
  (globalThis as Record<string, unknown>)[MARKER] = {version: 1};
  const check = jest.fn(async () => OFFER);
  AstryxUpdates.registerProvider({id: 'scripted', check});
  const {last} = render();
  await settle();
  await foreground();
  expect(check).not.toHaveBeenCalled();
  expect(last().offer).toBeNull();
  await act(async () => {
    await expect(last().checkNow()).resolves.toMatchObject({
      ok: false,
      reason: 'not-allowed',
    });
  });
});
