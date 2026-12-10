// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The audio engine over the AstryxAudio TurboModule: requests it sends, how one onState subscription is
 * routed to each player by id, the state mapping, failures as state (never a throw) and the engine set's media probes.
 */
import type {
  AudioLevelsEvent,
  AudioStateEvent,
  AudioTracksEvent,
  Spec,
} from '../specs/media/NativeAstryxAudio';
import {
  AstryxAudio,
  audioLevels,
  clearMediaCache,
  mediaCacheSize,
  preloadMedia,
  setMediaCacheLimit,
  audioStateOf,
  encodeBase64Slice,
  hasBytesLevels,
  hasLevels,
  isRemoteUri,
  LEVELS_BYTES_SLICE,
  hasMediaControls,
  isAudioAvailable,
  isBackgroundAudioAvailable,
  openAudio,
  openPlayerForId,
  playerOptionsOf,
  setAudioModuleForTesting,
} from './audio';

/** The state a version-3 host reports with nothing asked: full volume, unmuted, playing once. */
const PLAIN = {volume: 1, isMuted: false, isLooping: false};

function fakeModule(overrides: Partial<Spec> = {}) {
  const calls: Array<[string, unknown]> = [];
  let handler: ((event: AudioStateEvent) => void) | null = null;
  let subscriptions = 0;
  const module = {
    getConstants: () => ({version: 3}),
    isBackgroundAvailable: () => true,
    open: jest.fn(async (request: unknown) => {
      calls.push(['open', request]);
      return {ok: true, reason: '', message: ''};
    }),
    play: (request: unknown) => calls.push(['play', request]),
    pause: (request: unknown) => calls.push(['pause', request]),
    seek: (request: unknown) => calls.push(['seek', request]),
    setRate: (request: unknown) => calls.push(['setRate', request]),
    setVolume: (request: unknown) => calls.push(['setVolume', request]),
    setMuted: (request: unknown) => calls.push(['setMuted', request]),
    setLooping: (request: unknown) => calls.push(['setLooping', request]),
    close: (request: unknown) => calls.push(['close', request]),
    onState: (next: (event: AudioStateEvent) => void) => {
      subscriptions += 1;
      handler = next;
      return {remove: () => undefined};
    },
    ...overrides,
  } as unknown as Spec;
  const emit = (event: Partial<AudioStateEvent> & {playerId: string}) =>
    handler?.({
      status: 'playing',
      position: 0,
      duration: 0,
      buffered: 0,
      rate: 1,
      reason: '',
      message: '',
      ...event,
    });
  return {module, calls, emit, subscriptions: () => subscriptions};
}

afterEach(() => setAudioModuleForTesting(undefined));

describe('audio engine', () => {
  it('opens with every request key (Now Playing words, background, rate, skip interval) under a fresh player id', async () => {
    const {module, calls} = fakeModule();
    const result = openAudio(
      {uri: 'file:///a.m4a', title: 'A', artist: 'B'},
      {background: false, rate: 1.5},
      () => undefined,
      module,
    );
    expect(result.ok).toBe(true);
    await Promise.resolve();
    const [method, request] = calls[0]!;
    expect(method).toBe('open');
    expect(request).toEqual({
      playerId: expect.stringMatching(/^audio-[a-z0-9]+-\d+$/),
      uri: 'file:///a.m4a',
      title: 'A',
      artist: 'B',
      album: '',
      artworkUri: '',
      background: false,
      nowPlaying: true,
      rate: 1.5,
      skipInterval: 15,
      ...PLAIN,
    });
  });

  it("open(source) is the hello world: every option defaults (background, Now Playing, rate 1, 15 s skips, no video); the D8 names win over the first release's", async () => {
    const {module, calls} = fakeModule();
    expect(
      openAudio({uri: 'file:///a.m4a'}, undefined, undefined, module).ok,
    ).toBe(true);
    openAudio(
      {uri: 'file:///b.m4a'},
      {
        allowsBackground: false,
        showsNowPlaying: false,
        skipIntervalSeconds: 30,
        hasVideo: true,
        rate: 2,
      },
      undefined,
      module,
    );
    // Both spellings given: the new name wins.
    openAudio(
      {uri: 'file:///c.m4a'},
      {
        allowsBackground: true,
        background: false,
        skipIntervalSeconds: 5,
        skipInterval: 45,
      },
      undefined,
      module,
    );
    await Promise.resolve();
    expect(calls[0]![1]).toMatchObject({
      background: true,
      nowPlaying: true,
      rate: 1,
      skipInterval: 15,
      ...PLAIN,
    });
    expect(calls[0]![1]).not.toHaveProperty('video');
    expect(calls[1]![1]).toMatchObject({
      background: false,
      nowPlaying: false,
      rate: 2,
      skipInterval: 30,
      video: true,
    });
    expect(calls[2]![1]).toMatchObject({background: true, skipInterval: 5});
    expect(playerOptionsOf()).toEqual({
      allowsBackground: true,
      showsNowPlaying: true,
      rate: 1,
      skipIntervalSeconds: 15,
      hasVideo: false,
      ...PLAIN,
    });
    expect(playerOptionsOf({nowPlaying: false, video: true})).toMatchObject({
      showsNowPlaying: false,
      hasVideo: true,
    });
  });

  it('volume, mute and loop open with the player (round 3, H4): the request carries them, the opening state shows them, and the volume is held inside 0–1', async () => {
    const {module, calls} = fakeModule();
    const result = openAudio(
      {uri: 'file:///a.m4a'},
      {volume: 0.4, isMuted: true, isLooping: true},
      undefined,
      module,
    );
    if (!result.ok) throw new Error('no player');
    expect(result.player.state).toEqual({
      status: 'loading',
      position: 0,
      duration: 0,
      buffered: 0,
      rate: 1,
      volume: 0.4,
      isMuted: true,
      isLooping: true,
    });
    openAudio({uri: 'file:///b.m4a'}, {volume: 7}, undefined, module);
    openAudio({uri: 'file:///c.m4a'}, {volume: -1}, undefined, module);
    openAudio({uri: 'file:///d.m4a'}, {volume: Number.NaN}, undefined, module);
    await Promise.resolve();
    expect(calls[0]![1]).toMatchObject({
      volume: 0.4,
      isMuted: true,
      isLooping: true,
    });
    expect(calls[1]![1]).toMatchObject({volume: 1});
    expect(calls[2]![1]).toMatchObject({volume: 0});
    expect(calls[3]![1]).toMatchObject({volume: 1});
    expect(playerOptionsOf({volume: 0.25, isMuted: true})).toMatchObject({
      volume: 0.25,
      isMuted: true,
      isLooping: false,
    });
  });

  it('setVolume, setMuted and setLooping name the player and answer ok at once; the volume is held inside 0–1 and a non-number is an error', () => {
    const {module, calls} = fakeModule();
    const result = openAudio({uri: 'file:///a.m4a'}, {}, undefined, module);
    if (!result.ok) throw new Error('no player');
    const {player} = result;
    const id = (
      (module.open as jest.Mock).mock.calls[0][0] as {playerId: string}
    ).playerId;
    expect(player.setVolume({volume: 0.5})).toEqual({ok: true});
    expect(player.setVolume({volume: 1.5})).toEqual({ok: true});
    expect(player.setVolume({volume: -3})).toEqual({ok: true});
    expect(player.setVolume({volume: Number.NaN})).toEqual({
      ok: false,
      reason: 'error',
      message: expect.stringContaining('0 to 1'),
    });
    expect(player.setMuted({isMuted: true})).toEqual({ok: true});
    expect(player.setLooping({isLooping: true})).toEqual({ok: true});
    expect(player.setLooping({isLooping: false})).toEqual({ok: true});
    expect(calls.slice(1)).toEqual([
      ['setVolume', {playerId: id, volume: 0.5}],
      ['setVolume', {playerId: id, volume: 1}],
      ['setVolume', {playerId: id, volume: 0}],
      ['setMuted', {playerId: id, isMuted: true}],
      ['setLooping', {playerId: id, isLooping: true}],
      ['setLooping', {playerId: id, isLooping: false}],
    ]);
    // The new values arrive through the state, like a rate change: nothing is assumed before the native side says so.
    expect(player.state).toMatchObject(PLAIN);
    expect(openPlayerForId(id)).toBe(player);
    player.release();
    expect(openPlayerForId(id)).toBeNull();
    expect(player.setVolume({volume: 0.5})).toEqual({
      ok: false,
      reason: 'error',
      message: expect.stringContaining('released'),
    });
    expect(calls.filter(([method]) => method === 'setVolume')).toHaveLength(3);
  });

  it('a version-2 binary (no setVolume/setMuted/setLooping): the controls answer unsupported, the open options are sent but the state reads what such a host plays (1, unmuted, once)', async () => {
    const {module, calls} = fakeModule();
    for (const method of ['setVolume', 'setMuted', 'setLooping'])
      delete (module as unknown as Record<string, unknown>)[method];
    expect(hasMediaControls(module)).toBe(false);
    const result = openAudio(
      {uri: 'file:///a.m4a'},
      {volume: 0.2, isMuted: true, isLooping: true},
      undefined,
      module,
    );
    if (!result.ok) throw new Error('no player');
    await Promise.resolve();
    expect(calls[0]![1]).toMatchObject({
      volume: 0.2,
      isMuted: true,
      isLooping: true,
    });
    expect(result.player.state).toEqual({
      status: 'loading',
      position: 0,
      duration: 0,
      buffered: 0,
      rate: 1,
      ...PLAIN,
    });
    expect(result.player.setVolume({volume: 0.5})).toEqual({
      ok: false,
      reason: 'unsupported',
      message: expect.stringContaining('version 3'),
    });
    expect(result.player.setMuted({isMuted: true})).toEqual({
      ok: false,
      reason: 'unsupported',
      message: expect.stringContaining('version 3'),
    });
    expect(result.player.setLooping({isLooping: true})).toEqual({
      ok: false,
      reason: 'unsupported',
      message: expect.stringContaining('version 3'),
    });
    expect(calls).toHaveLength(1);
  });

  it('a native control that throws is an error result, never a throw', () => {
    const {module} = fakeModule({
      setMuted: () => {
        throw new Error('mid-teardown');
      },
    });
    const result = openAudio({uri: 'file:///a.m4a'}, {}, undefined, module);
    if (!result.ok) throw new Error('no player');
    expect(result.player.setMuted({isMuted: true})).toEqual({
      ok: false,
      reason: 'error',
      message: 'mid-teardown',
    });
    expect(result.player.setVolume({volume: 1})).toEqual({ok: true});
  });

  it('a player keeps its last state and delivers each change to its subscribers until they unsubscribe or it is released; the deprecated onState is one more subscriber', () => {
    const {module, emit} = fakeModule();
    const legacy = jest.fn();
    const result = openAudio(
      {uri: 'file:///a.m4a'},
      {rate: 1.5},
      legacy,
      module,
    );
    if (!result.ok) throw new Error('no player');
    const {player} = result;
    expect(player.state).toEqual({
      status: 'loading',
      position: 0,
      duration: 0,
      buffered: 0,
      rate: 1.5,
      ...PLAIN,
    });
    const first = jest.fn();
    const second = jest.fn();
    const stopFirst = player.subscribe(first);
    player.subscribe(second);
    expect(first).not.toHaveBeenCalled(); // never called with the current state: read `player.state`
    const id = (
      (module.open as jest.Mock).mock.calls[0][0] as {playerId: string}
    ).playerId;
    emit({
      playerId: id,
      status: 'playing',
      position: 3,
      duration: 60,
      rate: 1.5,
    });
    const playing = {
      status: 'playing',
      position: 3,
      duration: 60,
      buffered: 0,
      rate: 1.5,
      ...PLAIN,
    };
    expect(player.state).toEqual(playing);
    expect(first).toHaveBeenCalledWith(playing);
    expect(second).toHaveBeenCalledWith(playing);
    expect(legacy).toHaveBeenCalledWith(playing);
    stopFirst();
    emit({
      playerId: id,
      status: 'paused',
      position: 4,
      duration: 60,
      rate: 1.5,
    });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
    expect(player.state.status).toBe('paused');
    player.release();
    emit({
      playerId: id,
      status: 'playing',
      position: 5,
      duration: 60,
      rate: 1.5,
    });
    expect(second).toHaveBeenCalledTimes(2);
    expect(player.state.status).toBe('paused');
    const late = jest.fn();
    player.subscribe(late)();
    expect(late).not.toHaveBeenCalled();
  });

  it('AstryxAudio.open takes the source alone, the source with options, or the deprecated three arguments', () => {
    const {module} = fakeModule();
    setAudioModuleForTesting(module);
    expect(AstryxAudio.open({uri: 'file:///a.m4a'}).ok).toBe(true);
    expect(
      AstryxAudio.open({uri: 'file:///a.m4a'}, {showsNowPlaying: false}).ok,
    ).toBe(true);
    const onState = jest.fn();
    const legacy = AstryxAudio.open({uri: 'file:///a.m4a'}, {}, onState);
    expect(legacy.ok).toBe(true);
    expect((module.open as jest.Mock).mock.calls).toHaveLength(3);
  });

  it('routes one onState subscription to each player by id and maps the event to state', () => {
    const {module, emit, subscriptions} = fakeModule();
    const a = jest.fn();
    const b = jest.fn();
    openAudio({uri: 'file:///a.m4a'}, {}, a, module);
    openAudio({uri: 'file:///b.m4a'}, {}, b, module);
    expect(subscriptions()).toBe(1);
    const idOf = (call: number) =>
      ((module.open as jest.Mock).mock.calls[call][0] as {playerId: string})
        .playerId;
    emit({
      playerId: idOf(1),
      status: 'paused',
      position: 12.5,
      duration: 60,
      reason: 'interruption',
    });
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledWith({
      status: 'paused',
      position: 12.5,
      duration: 60,
      buffered: 0,
      rate: 1,
      ...PLAIN,
      reason: 'interruption',
    });
  });

  it('player calls name the player; release closes it once and stops its state', () => {
    const {module, calls, emit} = fakeModule();
    const onState = jest.fn();
    const result = openAudio({uri: 'file:///a.m4a'}, {}, onState, module);
    if (!result.ok) throw new Error('no player');
    const id = (
      (module.open as jest.Mock).mock.calls[0][0] as {playerId: string}
    ).playerId;
    result.player.play();
    result.player.seekTo(-4);
    result.player.setRate(2);
    result.player.pause();
    result.player.release();
    result.player.release();
    expect(calls.slice(1)).toEqual([
      ['play', {playerId: id}],
      ['seek', {playerId: id, position: 0}],
      ['setRate', {playerId: id, rate: 2}],
      ['pause', {playerId: id}],
      ['close', {playerId: id}],
    ]);
    emit({playerId: id});
    expect(onState).not.toHaveBeenCalled();
  });

  it('a failed open is an error state, never a throw', async () => {
    const {module} = fakeModule({
      open: async () => ({
        ok: false,
        reason: 'bad-source',
        message: 'Not a URL: x',
      }),
    });
    const onState = jest.fn();
    openAudio({uri: 'x'}, {}, onState, module);
    await Promise.resolve();
    await Promise.resolve();
    expect(onState).toHaveBeenCalledWith(
      expect.objectContaining({status: 'error', message: 'Not a URL: x'}),
    );
  });

  it('without the module (or a host built before media): no-module, and AstryxAudio reports unavailable', () => {
    expect(
      openAudio({uri: 'file:///a.m4a'}, {}, () => undefined, null),
    ).toEqual({ok: false, reason: 'no-module'});
    const older = {getConstants: () => ({version: 1})} as unknown as Spec;
    expect(isAudioAvailable(older)).toBe(false);
    expect(hasMediaControls(older)).toBe(false);
    expect(hasMediaControls(null)).toBe(false);
    setAudioModuleForTesting(null);
    expect(AstryxAudio.isAvailable()).toBe(false);
    expect(
      AstryxAudio.open({uri: 'file:///a.m4a'}, {}, () => undefined),
    ).toEqual({ok: false, reason: 'no-module'});
    setAudioModuleForTesting(older);
    expect(AstryxAudio.isAvailable()).toBe(false);
    expect(AstryxAudio.version()).toBe(1);
  });

  it('audioStateOf: unknown statuses read idle, unknown reasons drop, bad numbers read 0 (rate 1); volume, mute and loop read from a version-3 event and default (1, unmuted, once) from a version-2 one', () => {
    expect(
      audioStateOf({
        playerId: 'x',
        status: 'warp',
        position: Number.NaN,
        duration: -1,
        buffered: 3,
        rate: 0,
        reason: 'cosmic',
        message: '',
      }),
    ).toEqual({
      status: 'idle',
      position: 0,
      duration: 0,
      buffered: 3,
      rate: 1,
      ...PLAIN,
    });
    expect(
      audioStateOf({
        playerId: 'x',
        status: 'playing',
        position: 1,
        duration: 2,
        buffered: 2,
        rate: 1,
        reason: '',
        message: '',
        volume: 0.3,
        isMuted: true,
        isLooping: true,
      }),
    ).toMatchObject({volume: 0.3, isMuted: true, isLooping: true});
    expect(
      audioStateOf({
        playerId: 'x',
        status: 'playing',
        position: 1,
        duration: 2,
        buffered: 2,
        rate: 1,
        reason: '',
        message: '',
        volume: 4,
        isMuted: 'yes' as unknown as boolean,
      }),
    ).toMatchObject({volume: 1, isMuted: false, isLooping: false});
  });

  it('stream type and bitrate cap open with the player; onTracks rides the state; tracks and the cap are selected by id and answer at once', async () => {
    let tracks: ((event: AudioTracksEvent) => void) | null = null;
    const {module, calls, emit} = fakeModule({
      selectTrack: ((request: unknown) =>
        calls.push(['selectTrack', request])) as NonNullable<
        Spec['selectTrack']
      >,
      setMaxBitrate: ((request: unknown) =>
        calls.push(['setMaxBitrate', request])) as NonNullable<
        Spec['setMaxBitrate']
      >,
      onTracks: ((next: (event: AudioTracksEvent) => void) => {
        tracks = next;
        return {remove: () => undefined};
      }) as unknown as NonNullable<Spec['onTracks']>,
    });
    const result = openAudio(
      {uri: 'https://example.com/live', contentType: 'hls'},
      {maxBitrate: 800000},
      undefined,
      module,
    );
    if (!result.ok) throw new Error('no player');
    const {player} = result;
    await Promise.resolve();
    expect(calls[0]![1]).toMatchObject({
      contentType: 'hls',
      maxBitrate: 800000,
    });
    const en = {trackId: '0', label: 'English', language: 'en', selected: true};
    const fr = {trackId: '1', label: 'French', language: 'fr', selected: false};
    tracks!({playerId: player.id, text: [fr], audio: [en]});
    expect(player.state.textTracks).toEqual([
      {id: '1', label: 'French', language: 'fr', isSelected: false},
    ]);
    emit({playerId: player.id, position: 3});
    expect(player.state.position).toBe(3);
    expect(player.state.audioTracks).toEqual([
      {id: '0', label: 'English', language: 'en', isSelected: true},
    ]);
    expect(player.selectTextTrack('1')).toEqual({ok: true});
    expect(player.selectTextTrack(null)).toEqual({ok: true});
    expect(player.selectTextTrack('7').ok).toBe(false);
    expect(player.selectAudioTrack('0')).toEqual({ok: true});
    expect(player.setMaxBitrate(0)).toEqual({ok: true});
    expect(calls.slice(1)).toEqual([
      ['selectTrack', {playerId: player.id, kind: 'text', trackId: '1'}],
      ['selectTrack', {playerId: player.id, kind: 'text', trackId: ''}],
      ['selectTrack', {playerId: player.id, kind: 'audio', trackId: '0'}],
      ['setMaxBitrate', {playerId: player.id, bitrate: 0}],
    ]);
    player.release();
    expect(player.selectTextTrack('1').ok).toBe(false);
  });

  it('a binary without the tracks and max-bitrate features: the calls answer unsupported; auto sends no contentType', async () => {
    const {module, calls} = fakeModule();
    const result = openAudio(
      {uri: 'https://example.com/a.m3u8', contentType: 'auto'},
      {},
      undefined,
      module,
    );
    if (!result.ok) throw new Error('no player');
    await Promise.resolve();
    expect(calls[0]![1]).not.toHaveProperty('contentType');
    expect(calls[0]![1]).not.toHaveProperty('maxBitrate');
    expect(result.player.selectTextTrack(null)).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    expect(result.player.setMaxBitrate(1)).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
  });

  it('drm, cache and forward buffer open with the player as the native request keys (headers as name/value pairs)', async () => {
    const {module, calls} = fakeModule();
    const result = openAudio(
      {
        uri: 'https://example.com/a.m3u8',
        cache: true,
        drm: {
          type: 'widevine',
          licenseUri: 'https://license.example.com/',
          headers: {Authorization: 'Bearer t'},
        },
      },
      {forwardBuffer: 30},
      undefined,
      module,
    );
    if (!result.ok) throw new Error('no player');
    await Promise.resolve();
    expect(calls[0]![1]).toMatchObject({
      cache: true,
      forwardBuffer: 30,
      drmType: 'widevine',
      drmLicenseUri: 'https://license.example.com/',
      drmCertificateUri: '',
      drmContentId: '',
      drmHeaders: [{name: 'Authorization', value: 'Bearer t'}],
    });
    const plain = openAudio({uri: 'file:///a.m4a'}, {}, undefined, module);
    if (!plain.ok) throw new Error('no player');
    await Promise.resolve();
    expect(calls[1]![1]).not.toHaveProperty('drmType');
    expect(calls[1]![1]).not.toHaveProperty('cache');
  });

  it('the media cache: preload by URI, size, clear and limit reach the module; without the feature each answers unsupported', async () => {
    const seen: Array<[string, unknown]> = [];
    const {module} = fakeModule({
      preload: (async (request: unknown) => {
        seen.push(['preload', request]);
        return {
          status: 'error',
          reason: 'bad-source',
          message: 'preload takes an http(s) URL',
        };
      }) as NonNullable<Spec['preload']>,
      cacheInfo: (async () => ({
        status: 'ok',
        reason: '',
        message: '',
        bytes: 42,
      })) as NonNullable<Spec['cacheInfo']>,
      clearCache: (async () => ({
        status: 'ok',
        reason: '',
        message: '',
      })) as NonNullable<Spec['clearCache']>,
      setCacheLimit: ((request: unknown) =>
        seen.push(['limit', request])) as NonNullable<Spec['setCacheLimit']>,
    });
    expect(await preloadMedia({uri: 'ftp://x'}, module)).toEqual({
      ok: false,
      reason: 'bad-source',
      message: 'preload takes an http(s) URL',
    });
    expect(await mediaCacheSize(module)).toEqual({ok: true, bytes: 42});
    expect(await clearMediaCache(module)).toEqual({ok: true});
    expect(setMediaCacheLimit(1024, module)).toEqual({ok: true});
    expect(setMediaCacheLimit(-1, module).ok).toBe(false);
    expect(seen).toEqual([
      ['preload', {uri: 'ftp://x'}],
      ['limit', {bytes: 1024}],
    ]);
    const bare = fakeModule().module;
    expect(await preloadMedia('https://x/a.mp4', bare)).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    expect(await mediaCacheSize(bare)).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
  });

  it('AstryxAudio: available with the module, background by its answer, open hands out a player', () => {
    const {module} = fakeModule();
    setAudioModuleForTesting(module);
    expect(AstryxAudio.isAvailable()).toBe(true);
    expect(AstryxAudio.supports('background')).toBe(true);
    expect(AstryxAudio.supportsBackground()).toBe(true); // deprecated alias (until 0.2.0)
    expect(AstryxAudio.version()).toBe(3);
    expect(hasMediaControls()).toBe(true);
    expect(isBackgroundAudioAvailable(module)).toBe(true);
    const opened = AstryxAudio.open(
      {uri: 'file:///a.m4a'},
      {},
      () => undefined,
    );
    expect(opened.ok).toBe(true);
    if (opened.ok) opened.player.release();
  });
});

describe('audio levels (version 4)', () => {
  function levelsModule(
    answer: (
      request: {
        requestId: string;
        uri: string;
        perSamples: number;
        progress: boolean;
      },
      emit: (event: AudioLevelsEvent) => void,
    ) => Promise<unknown>,
  ) {
    let handler: ((event: AudioLevelsEvent) => void) | null = null;
    const requests: unknown[] = [];
    const cancels: unknown[] = [];
    const {module} = fakeModule({
      levels: jest.fn(
        async (request: {
          requestId: string;
          uri: string;
          perSamples: number;
          progress: boolean;
        }) => {
          requests.push(request);
          return answer(request, event => handler?.(event));
        },
      ) as unknown as Spec['levels'],
      cancelLevels: ((request: unknown) =>
        cancels.push(request)) as Spec['cancelLevels'],
      onLevels: ((next: (event: AudioLevelsEvent) => void) => {
        handler = next;
        return {remove: () => undefined};
      }) as unknown as Spec['onLevels'],
    } as Partial<Spec>);
    return {module, requests, cancels};
  }

  it('refuses remote URLs and bad options before reaching native; bare asset names, file and content URIs pass', async () => {
    const {module, requests} = levelsModule(async () => ({
      status: 'ok',
      reason: '',
      message: '',
      levels: [],
      sampleRate: 0,
    }));
    expect(
      await audioLevels('https://example.com/a.m4a', {}, module),
    ).toMatchObject({ok: false, reason: 'bad-source'});
    expect(
      await audioLevels(
        {uri: 'http://localhost:8081/assets/a.wav'},
        {},
        module,
      ),
    ).toMatchObject({ok: false, reason: 'bad-source'});
    expect(await audioLevels('', {}, module)).toMatchObject({
      ok: false,
      reason: 'bad-source',
    });
    expect(
      await audioLevels('file:///a.wav', {perSamples: 0}, module),
    ).toMatchObject({ok: false, reason: 'invalid-option'});
    expect(
      await audioLevels('file:///a.wav', {perSamples: 1.5}, module),
    ).toMatchObject({ok: false, reason: 'invalid-option'});
    expect(requests).toHaveLength(0);
    expect(isRemoteUri('file:///a.wav')).toBe(false);
    expect(isRemoteUri('content://media/1')).toBe(false);
    expect(isRemoteUri('tone')).toBe(false);
    expect(isRemoteUri('ftp://x/a.wav')).toBe(true);
  });

  it('sends one request (default perSamples 1024, no progress) and answers a Float32Array of clamped levels', async () => {
    const {module, requests} = levelsModule(async () => ({
      status: 'ok',
      reason: '',
      message: '',
      levels: [0.5, 1.2, -1, Number.NaN],
      sampleRate: 44100,
    }));
    const result = await audioLevels({uri: 'file:///tone.wav'}, {}, module);
    expect(requests).toEqual([
      expect.objectContaining({
        uri: 'file:///tone.wav',
        perSamples: 1024,
        progress: false,
      }),
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.levels).toBeInstanceOf(Float32Array);
    expect(Array.from(result.levels)).toEqual([0.5, 1, 0, 0]);
    expect(result).toMatchObject({perSamples: 1024, sampleRate: 44100});
  });

  it('streams chunks to onProgress in order and answers every level (chunks + the tail) in the result', async () => {
    const {module} = levelsModule(async ({requestId}, emit) => {
      emit({requestId, levels: [0.1, 0.2], fraction: 0.4});
      emit({requestId: 'someone-else', levels: [0.9], fraction: 0.1});
      emit({requestId, levels: [0.3], fraction: 0.8});
      return {
        status: 'ok',
        reason: '',
        message: '',
        levels: [0.4],
        sampleRate: 8000,
      };
    });
    const seen: Array<{
      chunk: number[];
      count: number;
      fraction: number | null;
    }> = [];
    const result = await audioLevels(
      'file:///tone.wav',
      {
        perSamples: 256,
        onProgress: p =>
          seen.push({
            chunk: Array.from(p.chunk),
            count: p.count,
            fraction: p.fraction,
          }),
      },
      module,
    );
    expect(seen.map(p => p.count)).toEqual([2, 3, 4]);
    expect(seen[0]).toEqual({
      chunk: [expect.closeTo(0.1, 5), expect.closeTo(0.2, 5)],
      count: 2,
      fraction: 0.4,
    });
    expect(seen[2]!.fraction).toBe(1);
    expect(
      result.ok && Array.from(result.levels).map(v => Math.round(v * 10) / 10),
    ).toEqual([0.1, 0.2, 0.3, 0.4]);
  });

  it('waits for a chunk that lands after the answer (count says how many) and fails error when it never comes', async () => {
    let late: (() => void) | null = null;
    const {module} = levelsModule(async ({requestId}, emit) => {
      emit({requestId, levels: [0.1], fraction: 0.3});
      late = () => emit({requestId, levels: [0.2], fraction: 0.6});
      return {
        status: 'ok',
        reason: '',
        message: '',
        levels: [0.3],
        sampleRate: 8000,
        count: 3,
      };
    });
    const pending = audioLevels(
      'file:///tone.wav',
      {onProgress: () => undefined},
      module,
    );
    await new Promise(resolve => setTimeout(resolve, 10));
    late!();
    const result = await pending;
    expect(
      result.ok && Array.from(result.levels).map(v => Math.round(v * 10) / 10),
    ).toEqual([0.1, 0.2, 0.3]);
    jest.useFakeTimers();
    try {
      const lost = levelsModule(async ({requestId}, emit) => {
        emit({requestId, levels: [0.1], fraction: 0.3});
        return {
          status: 'ok',
          reason: '',
          message: '',
          levels: [0.3],
          sampleRate: 8000,
          count: 3,
        };
      });
      const missing = audioLevels(
        'file:///tone.wav',
        {onProgress: () => undefined},
        lost.module,
      );
      await jest.advanceTimersByTimeAsync(2500);
      expect(await missing).toMatchObject({ok: false, reason: 'error'});
    } finally {
      jest.useRealTimers();
    }
  });

  it('an abort cancels the native read and answers cancelled at once; an aborted signal never starts one', async () => {
    let finish: (value: unknown) => void = () => undefined;
    const {module, cancels, requests} = levelsModule(
      () => new Promise(resolve => (finish = resolve)),
    );
    const controller = new AbortController();
    const pending = audioLevels(
      'file:///long.wav',
      {signal: controller.signal},
      module,
    );
    await Promise.resolve();
    controller.abort();
    expect(await pending).toEqual({ok: false, reason: 'cancelled'});
    expect(cancels).toHaveLength(1);
    finish({
      status: 'cancelled',
      reason: '',
      message: '',
      levels: [],
      sampleRate: 0,
    });
    const before = requests.length;
    expect(
      await audioLevels(
        'file:///long.wav',
        {signal: controller.signal},
        module,
      ),
    ).toEqual({ok: false, reason: 'cancelled'});
    expect(requests).toHaveLength(before);
  });

  it('maps native failures to the closed set, a throw to error, and an older binary to unsupported', async () => {
    const decode = levelsModule(async () => ({
      status: 'error',
      reason: 'decode',
      message: 'bad frame',
      levels: [],
      sampleRate: 0,
    }));
    expect(await audioLevels('file:///a.wav', {}, decode.module)).toEqual({
      ok: false,
      reason: 'decode',
      message: 'bad frame',
    });
    const odd = levelsModule(async () => ({
      status: 'error',
      reason: 'cosmic',
      message: '',
      levels: [],
      sampleRate: 0,
    }));
    expect(await audioLevels('file:///a.wav', {}, odd.module)).toEqual({
      ok: false,
      reason: 'error',
    });
    const thrown = levelsModule(async () => {
      throw new Error('boom');
    });
    expect(await audioLevels('file:///a.wav', {}, thrown.module)).toMatchObject(
      {ok: false, reason: 'error'},
    );
    const {module: older} = fakeModule();
    expect(hasLevels(older)).toBe(false);
    expect(await audioLevels('file:///a.wav', {}, older)).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    expect(await audioLevels('file:///a.wav', {}, null)).toMatchObject({
      ok: false,
      reason: 'no-module',
    });
    setAudioModuleForTesting(older);
    expect(AstryxAudio.supports('levels')).toBe(false);
    setAudioModuleForTesting(decode.module);
    expect(AstryxAudio.supports('levels')).toBe(true);
  });

  it('keeps memory in proportion to the output: 200,000 levels in 2,000 chunks land in one Float32Array', async () => {
    const {module} = levelsModule(async ({requestId}, emit) => {
      const chunk = new Array(100).fill(0.25);
      for (let i = 0; i < 2000; i += 1)
        emit({requestId, levels: chunk, fraction: i / 2000});
      return {
        status: 'ok',
        reason: '',
        message: '',
        levels: [],
        sampleRate: 48000,
      };
    });
    let calls = 0;
    const result = await audioLevels(
      'file:///hour.wav',
      {onProgress: () => (calls += 1)},
      module,
    );
    expect(calls).toBe(2000);
    expect(result.ok && result.levels.length).toBe(200000);
    expect(
      result.ok &&
        result.levels instanceof Float32Array &&
        result.levels.byteLength,
    ).toBe(800000);
  });
});

describe('audio levels from in-memory bytes (version 5)', () => {
  function bytesModule(
    options: {failAppendAt?: number; answer?: () => Promise<unknown>} = {},
  ) {
    const appends: {requestId: string; base64: string}[] = [];
    const requests: Record<string, unknown>[] = [];
    const cancels: unknown[] = [];
    const {module} = fakeModule({
      appendLevelsBytes: jest.fn(
        async (request: {requestId: string; base64: string}) => {
          appends.push(request);
          if (options.failAppendAt === appends.length)
            return {status: 'error', reason: 'bad-source', message: 'nope'};
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          return {status: 'ok', reason: '', message: ''};
        },
      ) as unknown as Spec['appendLevelsBytes'],
      levels: jest.fn(async (request: Record<string, unknown>) => {
        requests.push(request);
        return options.answer
          ? options.answer()
          : {
              status: 'ok',
              reason: '',
              message: '',
              levels: [0.25, 0.5],
              sampleRate: 44100,
              count: 2,
            };
      }) as unknown as Spec['levels'],
      cancelLevels: ((request: unknown) =>
        cancels.push(request)) as Spec['cancelLevels'],
      onLevels: (() => ({
        remove: () => undefined,
      })) as unknown as Spec['onLevels'],
    } as Partial<Spec>);
    return {module, appends, requests, cancels};
  }

  const joined = (appends: {base64: string}[]) =>
    Buffer.concat(appends.map(a => Buffer.from(a.base64, 'base64')));

  it('encodes base64 exactly, for every tail length and offset', () => {
    const bytes = new Uint8Array(
      Array.from({length: 70000}, (_, i) => (i * 131 + 7) % 256),
    );
    for (const [start, end] of [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [5, 70000],
      [1, 69998],
      [0, 70000],
    ] as const) {
      expect(encodeBase64Slice(bytes, start, end)).toBe(
        Buffer.from(bytes.subarray(start, end)).toString('base64'),
      );
    }
  });

  it('stages any size in whole slices, then reads with bytes: true and the content type (no uri)', async () => {
    const {module, appends, requests, cancels} = bytesModule();
    const size = LEVELS_BYTES_SLICE * 2 + 5;
    const bytes = new Uint8Array(size).map((_, i) => i % 251);
    const result = await audioLevels(
      {bytes: bytes.buffer, contentType: 'audio/mp4'},
      {perSamples: 512},
      module,
    );
    expect(result).toMatchObject({
      ok: true,
      perSamples: 512,
      sampleRate: 44100,
    });
    expect(result.ok && Array.from(result.levels)).toEqual([0.25, 0.5]);
    expect(appends).toHaveLength(3);
    expect(new Set(appends.map(a => a.requestId)).size).toBe(1);
    expect(appends.slice(0, 2).every(a => !a.base64.includes('='))).toBe(true);
    expect(joined(appends).equals(Buffer.from(bytes))).toBe(true);
    expect(requests).toEqual([
      {
        requestId: appends[0]!.requestId,
        uri: '',
        perSamples: 512,
        progress: false,
        bytes: true,
        contentType: 'audio/mp4',
      },
    ]);
    expect(cancels).toHaveLength(0);
  });

  it('takes a Uint8Array view without copying the rest of its buffer, and sniffs when no content type is given', async () => {
    const {module, appends, requests} = bytesModule();
    const backing = new Uint8Array([9, 9, 1, 2, 3, 9]);
    expect(
      await audioLevels({bytes: backing.subarray(2, 5)}, {}, module),
    ).toMatchObject({ok: true});
    expect([...joined(appends)]).toEqual([1, 2, 3]);
    expect(requests[0]).toMatchObject({bytes: true, contentType: ''});
  });

  it('refuses empty or non-binary bytes before native, and answers unsupported on a version-4 host', async () => {
    const {module, appends} = bytesModule();
    expect(
      await audioLevels({bytes: new Uint8Array(0)}, {}, module),
    ).toMatchObject({ok: false, reason: 'bad-source'});
    expect(
      await audioLevels({bytes: 'abc' as unknown as Uint8Array}, {}, module),
    ).toMatchObject({ok: false, reason: 'bad-source'});
    expect(appends).toHaveLength(0);
    const {module: v4} = fakeModule({
      levels: jest.fn() as unknown as Spec['levels'],
    } as Partial<Spec>);
    expect(hasLevels(v4)).toBe(true);
    expect(hasBytesLevels(v4)).toBe(false);
    expect(
      await audioLevels({bytes: new Uint8Array([1])}, {}, v4),
    ).toMatchObject({ok: false, reason: 'unsupported'});
  });

  it('an abort while staging stops the slices, frees what was staged and never starts the read', async () => {
    const {module, appends, requests, cancels} = bytesModule();
    const controller = new AbortController();
    const pending = audioLevels(
      {bytes: new Uint8Array(LEVELS_BYTES_SLICE * 4)},
      {signal: controller.signal},
      module,
    );
    await Promise.resolve();
    controller.abort();
    expect(await pending).toMatchObject({ok: false, reason: 'cancelled'});
    expect(appends.length).toBeLessThan(4);
    expect(requests).toHaveLength(0);
    // Once at the abort, once more after the in-flight slice landed (it must not stay staged).
    expect(cancels).toEqual([
      {requestId: appends[0]!.requestId},
      {requestId: appends[0]!.requestId},
    ]);
  });

  it('a refused slice frees the staged bytes and answers its reason', async () => {
    const {module, appends, requests, cancels} = bytesModule({failAppendAt: 2});
    expect(
      await audioLevels(
        {bytes: new Uint8Array(LEVELS_BYTES_SLICE * 3)},
        {},
        module,
      ),
    ).toMatchObject({ok: false, reason: 'bad-source', message: 'nope'});
    expect(appends).toHaveLength(2);
    expect(requests).toHaveLength(0);
    expect(cancels).toEqual([{requestId: appends[0]!.requestId}]);
  });

  it('a progress read of bytes waits for a late chunk (answer count) and holds no hole', async () => {
    let handler: ((event: AudioLevelsEvent) => void) | null = null;
    let late: (() => void) | null = null;
    const {module} = fakeModule({
      appendLevelsBytes: (async () => ({
        status: 'ok',
        reason: '',
        message: '',
      })) as unknown as Spec['appendLevelsBytes'],
      levels: (async ({
        requestId,
        bytes,
      }: {
        requestId: string;
        bytes?: boolean;
      }) => {
        expect(bytes).toBe(true);
        handler?.({requestId, levels: [0.1], fraction: 0.3});
        late = () => handler?.({requestId, levels: [0.2], fraction: 0.6});
        return {
          status: 'ok',
          reason: '',
          message: '',
          levels: [0.3],
          sampleRate: 8000,
          count: 3,
        };
      }) as unknown as Spec['levels'],
      cancelLevels: (() => undefined) as Spec['cancelLevels'],
      onLevels: ((next: (event: AudioLevelsEvent) => void) => {
        handler = next;
        return {remove: () => undefined};
      }) as unknown as Spec['onLevels'],
    } as Partial<Spec>);
    const pending = audioLevels(
      {bytes: new Uint8Array([1, 2, 3])},
      {onProgress: () => undefined},
      module,
    );
    await new Promise(resolve => setTimeout(resolve, 10));
    late!();
    const result = await pending;
    expect(
      result.ok && Array.from(result.levels).map(v => Math.round(v * 10) / 10),
    ).toEqual([0.1, 0.2, 0.3]);
  });

  it('a throw between staging and the read still frees the staged bytes', async () => {
    const {module, appends, cancels} = bytesModule();
    (module as {levels: unknown}).levels = () => {
      throw new Error('boom');
    };
    expect(
      await audioLevels({bytes: new Uint8Array([1, 2, 3])}, {}, module),
    ).toMatchObject({ok: false, reason: 'error'});
    expect(appends).toHaveLength(1);
    expect(cancels).toEqual([{requestId: appends[0]!.requestId}]);
  });

  it('native reasons pass through as for a file (no-audio, decode)', async () => {
    const {module} = bytesModule({
      answer: async () => ({
        status: 'error',
        reason: 'no-audio',
        message: 'none',
        levels: [],
        sampleRate: 0,
        count: 0,
      }),
    });
    expect(
      await audioLevels({bytes: new Uint8Array([1, 2])}, {}, module),
    ).toMatchObject({ok: false, reason: 'no-audio'});
  });
});
