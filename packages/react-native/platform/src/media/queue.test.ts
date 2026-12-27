// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The queue (contract feature `AstryxAudio.queue`): `open({items})` sends the queue with the start item in the usual
 * keys, the player's queue methods reach the module (or answer `unsupported` without the feature), and the state carries
 * the index, the length and the repeat mode.
 */
import type {AudioStateEvent, Spec} from '../specs/media/NativeAstryxAudio';
import {audioStateOf, openAudio, setAudioModuleForTesting} from './audio';

let mockQueueFeature = true;
jest.mock('../revisionEpoch', () => ({
  ...jest.requireActual('../revisionEpoch'),
  hasContractFeature: (contract: string, feature: string) =>
    mockQueueFeature && contract === 'AstryxAudio' && feature === 'queue',
}));

function fakeModule() {
  const calls: Array<[string, Record<string, unknown>]> = [];
  const record = (name: string) => (request: Record<string, unknown>) =>
    calls.push([name, request]);
  const module = {
    getConstants: () => ({version: 1}),
    open: async (request: Record<string, unknown>) => {
      calls.push(['open', request]);
      return {ok: true, reason: '', message: ''};
    },
    play: record('play'),
    onState: (_next: (event: AudioStateEvent) => void) => ({
      remove: () => undefined,
    }),
    setQueue: async (request: Record<string, unknown>) => {
      calls.push(['setQueue', request]);
      return {status: 'ok', reason: '', message: ''};
    },
    skipTo: record('skipTo'),
    next: record('next'),
    previous: record('previous'),
    setRepeatMode: record('setRepeatMode'),
    setNowPlaying: record('setNowPlaying'),
  } as unknown as Spec;
  return {module, calls};
}

const ITEMS = [
  {uri: 'file:///a.m4a', title: 'A'},
  {uri: 'file:///b.m4a', title: 'B', artist: 'X'},
  {uri: 'file:///c.m4a'},
];

beforeEach(() => {
  mockQueueFeature = true;
});
afterEach(() => setAudioModuleForTesting(undefined));

describe('queue', () => {
  it('opens a queue with the start item in the usual keys and the items, start, repeat and remote controls beside them', async () => {
    const {module, calls} = fakeModule();
    expect(
      openAudio(
        {items: ITEMS, startIndex: 1},
        {repeatMode: 'all', remoteControls: 'track'},
        undefined,
        module,
      ).ok,
    ).toBe(true);
    await Promise.resolve();
    expect(calls[0]![1]).toMatchObject({
      uri: 'file:///b.m4a',
      title: 'B',
      artist: 'X',
      startIndex: 1,
      repeatMode: 'all',
      remoteControls: 'track',
      queue: [
        {
          uri: 'file:///a.m4a',
          title: 'A',
          artist: '',
          album: '',
          artworkUri: '',
        },
        {
          uri: 'file:///b.m4a',
          title: 'B',
          artist: 'X',
          album: '',
          artworkUri: '',
        },
        {
          uri: 'file:///c.m4a',
          title: '',
          artist: '',
          album: '',
          artworkUri: '',
        },
      ],
    });
  });

  it('refuses an empty queue, an item without a uri and a start outside the items', () => {
    const {module} = fakeModule();
    expect(openAudio({items: []}, {}, undefined, module)).toMatchObject({
      ok: false,
      reason: 'error',
    });
    expect(
      openAudio({items: [{uri: ''}]}, {}, undefined, module),
    ).toMatchObject({ok: false, reason: 'error'});
    expect(
      openAudio({items: ITEMS, startIndex: 3}, {}, undefined, module),
    ).toMatchObject({ok: false, reason: 'error'});
  });

  it('a binary without the feature plays a one-item queue as a source and answers unsupported for more, and for the methods', async () => {
    mockQueueFeature = false;
    const {module, calls} = fakeModule();
    expect(openAudio({items: ITEMS}, {}, undefined, module)).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    const opened = openAudio(
      {items: [ITEMS[0]!]},
      {repeatMode: 'all'},
      undefined,
      module,
    );
    if (!opened.ok) {
      throw new Error('no player');
    }
    await Promise.resolve();
    expect(calls[0]![1]).not.toHaveProperty('queue');
    expect(calls[0]![1]).not.toHaveProperty('repeatMode');
    expect(opened.player.next()).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    expect(await opened.player.setQueue({items: ITEMS})).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
  });

  it('the player methods reach the module with the player id', async () => {
    const {module, calls} = fakeModule();
    const opened = openAudio({items: ITEMS}, {}, undefined, module);
    if (!opened.ok) {
      throw new Error('no player');
    }
    const {player} = opened;
    expect(
      await player.setQueue({
        items: ITEMS.slice(1),
        startIndex: 1,
        startPosition: 12,
      }),
    ).toEqual({ok: true});
    expect(player.next()).toEqual({ok: true});
    expect(player.previous()).toEqual({ok: true});
    expect(player.skipTo(0)).toEqual({ok: true});
    expect(player.setRepeatMode({repeatMode: 'one'})).toEqual({ok: true});
    expect(
      player.setNowPlaying({
        title: 'Live',
        artworkUri: 'https://example.com/a.png',
      }),
    ).toEqual({ok: true});
    expect(
      calls
        .slice(1)
        .map(([name, request]) => [
          name,
          {...request, playerId: request.playerId === player.id},
        ]),
    ).toEqual([
      [
        'setQueue',
        {
          playerId: true,
          items: [
            expect.objectContaining({uri: 'file:///b.m4a'}),
            expect.objectContaining({uri: 'file:///c.m4a'}),
          ],
          startIndex: 1,
          startPosition: 12,
        },
      ],
      ['next', {playerId: true}],
      ['previous', {playerId: true}],
      ['skipTo', {playerId: true, index: 0}],
      ['setRepeatMode', {playerId: true, repeatMode: 'one'}],
      [
        'setNowPlaying',
        {
          playerId: true,
          title: 'Live',
          artist: '',
          album: '',
          artworkUri: 'https://example.com/a.png',
        },
      ],
    ]);
    expect(await player.setQueue({items: []})).toMatchObject({
      ok: false,
      reason: 'invalid-option',
    });
    expect(
      player.setRepeatMode({repeatMode: 'sometimes' as 'off'}),
    ).toMatchObject({ok: false, reason: 'error'});
    player.release();
    expect(player.next()).toMatchObject({ok: false, reason: 'error'});
  });

  it('the state carries the index, the length and the repeat mode when the host sends them', () => {
    const base = {
      playerId: 'p',
      status: 'playing',
      position: 1,
      duration: 10,
      buffered: 0,
      rate: 1,
      reason: '',
      message: '',
    };
    expect(
      audioStateOf({...base, index: 2, queueLength: 3, repeatMode: 'all'}),
    ).toMatchObject({index: 2, queueLength: 3, repeatMode: 'all'});
    const plain = audioStateOf(base);
    expect(plain).not.toHaveProperty('index');
    expect(plain).not.toHaveProperty('repeatMode');
  });
});
