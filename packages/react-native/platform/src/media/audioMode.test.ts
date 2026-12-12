// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The audio mode (contract feature `AstryxAudio.audio-mode`): `setAudioMode`'s validation and request, `getOutput`,
 * the typed session events fanned out from one native subscription, `resumesAfterInterruption` on the open request, and
 * `unsupported` / silence on a binary without the feature.
 */
import type {
  AudioSessionEvent as NativeSessionEvent,
  AudioStateEvent,
  Spec,
} from '../specs/media/NativeAstryxAudio';
import {
  getAudioOutput,
  hasAudioMode,
  openAudio,
  sessionEventOf,
  setAudioMode,
  setAudioModuleForTesting,
  subscribeAudioSession,
} from './audio';

let mockFeatureOn = true;
jest.mock('../revisionEpoch', () => ({
  ...jest.requireActual('../revisionEpoch'),
  hasContractFeature: (contract: string, feature: string) =>
    mockFeatureOn && contract === 'AstryxAudio' && feature === 'audio-mode',
}));

function fakeModule(overrides: Partial<Spec> = {}) {
  const calls: Array<[string, unknown]> = [];
  let session: ((event: NativeSessionEvent) => void) | null = null;
  let sessionSubscriptions = 0;
  const module = {
    getConstants: () => ({version: 1}),
    open: async (request: unknown) => {
      calls.push(['open', request]);
      return {ok: true, reason: '', message: ''};
    },
    play: () => undefined,
    onState: (_next: (event: AudioStateEvent) => void) => ({
      remove: () => undefined,
    }),
    setAudioMode: async (request: unknown) => {
      calls.push(['setAudioMode', request]);
      return {status: 'ok', reason: '', message: ''};
    },
    getOutput: async () => ({
      status: 'ok',
      reason: '',
      message: '',
      kind: 'bluetooth',
      name: 'Buds',
    }),
    onSession: (next: (event: NativeSessionEvent) => void) => {
      sessionSubscriptions += 1;
      session = next;
      return {remove: () => undefined};
    },
    ...overrides,
  } as unknown as Spec;
  const emit = (event: Partial<NativeSessionEvent> & {type: string}) =>
    session?.({
      phase: '',
      shouldResume: false,
      reason: '',
      outputKind: '',
      outputName: '',
      ...event,
    });
  return {
    module,
    calls,
    emit,
    sessionSubscriptions: () => sessionSubscriptions,
  };
}

beforeEach(() => {
  mockFeatureOn = true;
});
afterEach(() => setAudioModuleForTesting(undefined));

describe('audio mode', () => {
  it('sends the mode with its defaults (doNotMix, plays in silent mode, no recording, the speaker) and answers ok', async () => {
    const {module, calls} = fakeModule();
    expect(await setAudioMode({}, module)).toEqual({ok: true});
    expect(
      await setAudioMode(
        {
          interruptionMode: 'duckOthers',
          playsInSilentMode: false,
          allowsRecording: true,
          routesThroughEarpiece: true,
        },
        module,
      ),
    ).toEqual({ok: true});
    expect(calls).toEqual([
      [
        'setAudioMode',
        {
          interruptionMode: 'doNotMix',
          playsInSilentMode: true,
          allowsRecording: false,
          routesThroughEarpiece: false,
        },
      ],
      [
        'setAudioMode',
        {
          interruptionMode: 'duckOthers',
          playsInSilentMode: false,
          allowsRecording: true,
          routesThroughEarpiece: true,
        },
      ],
    ]);
  });

  it('refuses an unknown interruption mode before the native side and passes the native refusals through', async () => {
    const {module, calls} = fakeModule({
      setAudioMode: async () => ({
        status: 'error',
        reason: 'error',
        message: 'refused',
      }),
    } as Partial<Spec>);
    expect(
      await setAudioMode({interruptionMode: 'loud' as never}, module),
    ).toMatchObject({ok: false, reason: 'invalid-option'});
    expect(calls).toEqual([]);
    expect(
      await setAudioMode({interruptionMode: 'mixWithOthers'}, module),
    ).toEqual({ok: false, reason: 'error', message: 'refused'});
  });

  it('answers unsupported on a binary without the feature, and no-module without the module', async () => {
    mockFeatureOn = false;
    const {module} = fakeModule();
    expect(hasAudioMode(module)).toBe(false);
    expect(await setAudioMode({}, module)).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    expect(await getAudioOutput(module)).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    expect(await setAudioMode({}, null)).toMatchObject({ok: false});
  });

  it('getOutput answers the output, an unknown kind read as other', async () => {
    expect(await getAudioOutput(fakeModule().module)).toEqual({
      ok: true,
      output: {kind: 'bluetooth', name: 'Buds'},
    });
    const odd = fakeModule({
      getOutput: async () => ({
        status: 'ok',
        reason: '',
        message: '',
        kind: 'satellite',
        name: '',
      }),
    } as Partial<Spec>);
    expect(await getAudioOutput(odd.module)).toEqual({
      ok: true,
      output: {kind: 'other', name: ''},
    });
  });

  it('types the session events and drops the ones it does not know', () => {
    expect(
      sessionEventOf({
        type: 'interruption',
        phase: 'began',
        shouldResume: true,
        reason: '',
        outputKind: '',
        outputName: '',
      }),
    ).toEqual({type: 'interruption', phase: 'began', shouldResume: false});
    expect(
      sessionEventOf({
        type: 'interruption',
        phase: 'ended',
        shouldResume: true,
        reason: '',
        outputKind: '',
        outputName: '',
      }),
    ).toEqual({type: 'interruption', phase: 'ended', shouldResume: true});
    expect(
      sessionEventOf({
        type: 'route',
        phase: '',
        shouldResume: false,
        reason: 'device-unavailable',
        outputKind: 'speaker',
        outputName: 'iPhone',
      }),
    ).toEqual({
      type: 'route',
      reason: 'device-unavailable',
      output: {kind: 'speaker', name: 'iPhone'},
    });
    expect(
      sessionEventOf({
        type: 'route',
        phase: '',
        shouldResume: false,
        reason: 'override',
        outputKind: 'x',
        outputName: '',
      }),
    ).toEqual({
      type: 'route',
      reason: 'other',
      output: {kind: 'other', name: ''},
    });
    expect(
      sessionEventOf({
        type: 'media-services-reset',
        phase: '',
        shouldResume: false,
        reason: '',
        outputKind: '',
        outputName: '',
      }),
    ).toEqual({type: 'media-services-reset'});
    expect(
      sessionEventOf({
        type: 'surprise',
        phase: '',
        shouldResume: false,
        reason: '',
        outputKind: '',
        outputName: '',
      }),
    ).toBeNull();
  });

  it('fans one native subscription out to every listener until each unsubscribes; a throwing listener stops no other', () => {
    const {module, emit, sessionSubscriptions} = fakeModule();
    const a: AudioSessionEventLike[] = [];
    const b: AudioSessionEventLike[] = [];
    const stopA = subscribeAudioSession(event => a.push(event), module);
    subscribeAudioSession(() => {
      throw new Error('listener');
    }, module);
    subscribeAudioSession(event => b.push(event), module);
    expect(sessionSubscriptions()).toBe(1);
    emit({type: 'interruption', phase: 'began'});
    stopA();
    emit({type: 'media-services-reset'});
    expect(a).toEqual([
      {type: 'interruption', phase: 'began', shouldResume: false},
    ]);
    expect(b).toEqual([
      {type: 'interruption', phase: 'began', shouldResume: false},
      {type: 'media-services-reset'},
    ]);
  });

  it('a binary without the feature delivers nothing and never subscribes', () => {
    mockFeatureOn = false;
    const {module, sessionSubscriptions} = fakeModule();
    const stop = subscribeAudioSession(() => undefined, module);
    expect(sessionSubscriptions()).toBe(0);
    stop();
  });

  it('sends resumesAfterInterruption only when false, so an older binary sees the request it always saw', async () => {
    const {module, calls} = fakeModule();
    openAudio({uri: 'file:///a.m4a'}, {}, undefined, module);
    openAudio(
      {uri: 'file:///b.m4a'},
      {resumesAfterInterruption: true},
      undefined,
      module,
    );
    openAudio(
      {uri: 'file:///c.m4a'},
      {resumesAfterInterruption: false},
      undefined,
      module,
    );
    await Promise.resolve();
    expect(calls[0]![1]).not.toHaveProperty('resumesAfterInterruption');
    expect(calls[1]![1]).not.toHaveProperty('resumesAfterInterruption');
    expect(calls[2]![1]).toMatchObject({resumesAfterInterruption: false});
  });
});

type AudioSessionEventLike = ReturnType<typeof sessionEventOf>;
