// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file dictationMicrophoneRelease.test.tsx
 * @input Uses vitest, Testing Library, useSpeechRecognition and useChatDictation
 * @output Tests that a microphone stream that opens after listening ended,
 *   or after the hook unmounted, is closed at once
 * @position Testing; validates useSpeechRecognition.ts and useChatDictation.ts
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {act, renderHook} from '@testing-library/react';
import {useSpeechRecognition} from './useSpeechRecognition';
import {useChatDictation} from './useChatDictation';

class MockSpeechRecognition {
  lang = '';
  continuous = false;
  interimResults = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onresult: ((event: unknown) => void) | null = null;
  onspeechstart: (() => void) | null = null;
  onspeechend: (() => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onnomatch: (() => void) | null = null;
  start = vi.fn(() => this.onstart?.());
  stop = vi.fn(() => this.onend?.());
  abort = vi.fn(() => this.onend?.());
}

// Each getUserMedia call waits until the test opens it, as a permission
// prompt or a slow device does.
let pendingStreams: {
  open: () => void;
  track: {stop: ReturnType<typeof vi.fn>};
}[];

const audioContext = {
  createMediaStreamSource: () => ({connect: vi.fn(), disconnect: vi.fn()}),
  createAnalyser: () => ({
    fftSize: 0,
    smoothingTimeConstant: 0,
    frequencyBinCount: 128,
    getByteFrequencyData: vi.fn(),
  }),
} as unknown as AudioContext;

beforeEach(() => {
  pendingStreams = [];
  // useChatDictation's inner speech hook takes the default context.
  vi.stubGlobal(
    'AudioContext',
    vi.fn(function AudioContext() {
      return audioContext;
    }),
  );
  (window as unknown as Record<string, unknown>).SpeechRecognition =
    MockSpeechRecognition;
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: async () =>
        new Promise<MediaStream>(resolve => {
          const track = {stop: vi.fn()};
          pendingStreams.push({
            track,
            open: () =>
              resolve({getTracks: () => [track]} as unknown as MediaStream),
          });
        }),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as unknown as Record<string, unknown>).SpeechRecognition;
  delete (navigator as unknown as {mediaDevices?: unknown}).mediaDevices;
});

async function openPendingStreams() {
  await act(async () => {
    for (const stream of pendingStreams) {
      stream.open();
    }
  });
}

const hooks = {
  useSpeechRecognition: () => useSpeechRecognition({audioContext}),
  useChatDictation: () => useChatDictation({audioContext}),
};

describe.each(Object.entries(hooks))('%s', (_, useHook) => {
  it.each(['stop', 'abort'] as const)(
    'closes a microphone that opens after %s',
    async end => {
      const {result} = renderHook(useHook);
      act(() => result.current.start());
      act(() => result.current[end]());
      expect(pendingStreams.length).toBeGreaterThan(0);
      await openPendingStreams();
      for (const {track} of pendingStreams) {
        expect(track.stop).toHaveBeenCalled();
      }
    },
  );

  it('closes a microphone that opens after unmount', async () => {
    const {result, unmount} = renderHook(useHook);
    act(() => result.current.start());
    unmount();
    await openPendingStreams();
    for (const {track} of pendingStreams) {
      expect(track.stop).toHaveBeenCalled();
    }
  });

  it('closes a microphone whose volume meter cannot start', async () => {
    const brokenContext = {
      createMediaStreamSource: () => {
        throw new Error('no audio graph');
      },
    } as unknown as AudioContext;
    const {result} = renderHook(() =>
      useHook === hooks.useSpeechRecognition
        ? useSpeechRecognition({audioContext: brokenContext})
        : useChatDictation({audioContext: brokenContext}),
    );
    act(() => result.current.start());
    await openPendingStreams();
    // useChatDictation opens its own meter first; its inner speech hook's
    // meter takes the default context and keeps listening.
    const meters =
      useHook === hooks.useSpeechRecognition
        ? pendingStreams
        : pendingStreams.slice(0, 1);
    for (const {track} of meters) {
      expect(track.stop).toHaveBeenCalled();
    }
  });

  it('keeps a microphone that opens while listening, and closes it on stop', async () => {
    const {result} = renderHook(useHook);
    act(() => result.current.start());
    await openPendingStreams();
    for (const {track} of pendingStreams) {
      expect(track.stop).not.toHaveBeenCalled();
    }
    act(() => result.current.stop());
    for (const {track} of pendingStreams) {
      expect(track.stop).toHaveBeenCalled();
    }
  });
});
