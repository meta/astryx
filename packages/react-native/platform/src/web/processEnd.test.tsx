// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A page's content process ending (web view revision 13): the host event's mapping onto `onContentProcessEnded`
 * (reasons, `willReload`, never `onError`), the `reloadsOnContentProcessEnd` opt-out crossing only when false, the
 * reload command after an end, and `/testing`'s scripted end. Render-model facts; the native views are the simulator's
 * and emulator's check.
 */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {NativeWebViewHandle, WebContentProcessEndedEvent} from '../index';
import {
  emitWebContentProcessEnded,
  resetPlatformForTesting,
} from '../testing/index';
import {createNativeWebView} from './NativeWebView';
import {
  processEndedEvent,
  processEndReason,
  processEndTargets,
} from './processEnd';

afterEach(() => resetPlatformForTesting());

function recordingHost() {
  const seen: Record<string, unknown>[] = [];
  const Host = ({
    ref,
    ...props
  }: Record<string, unknown> & {
    ref?: React.Ref<React.ComponentRef<typeof View>>;
  }) => {
    seen.push(props);
    return <View ref={ref} />;
  };
  const commands = {postMessage: jest.fn(), reload: jest.fn()};
  return {
    seen,
    commands,
    Rendered: createNativeWebView(Host as never, commands),
  };
}

describe('content process end', () => {
  it('names the native reasons it knows, else unknown; willReload defaults to true; url to ""', () => {
    expect(processEndReason('terminated')).toBe('terminated');
    expect(processEndReason('crashed')).toBe('crashed');
    expect(processEndReason('killed-for-memory')).toBe('killed-for-memory');
    expect(processEndReason('gpu-lost')).toBe('unknown');
    expect(processEndReason(undefined)).toBe('unknown');
    expect(processEndedEvent({reason: 'crashed'})).toEqual({
      reason: 'crashed',
      willReload: true,
      url: '',
    });
    expect(
      processEndedEvent({
        reason: 'terminated',
        willReload: false,
        url: 'https://a.example/',
      }),
    ).toEqual({
      reason: 'terminated',
      willReload: false,
      url: 'https://a.example/',
    });
    // An event without willReload falls back to the view's own setting.
    expect(processEndedEvent({reason: 'terminated'}, false)).toEqual({
      reason: 'terminated',
      willReload: false,
      url: '',
    });
  });

  it('the opt-out crosses only when false; the host event reaches onContentProcessEnded, never onError; reload sends the command', () => {
    const {seen, commands, Rendered} = recordingHost();
    const onContentProcessEnded = jest.fn();
    const onError = jest.fn();
    const handle = React.createRef<NativeWebViewHandle>();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Rendered source={{uri: 'https://a.example/'}} />);
    });
    expect(seen[seen.length - 1]!.reloadsOnContentProcessEnd).toBeUndefined();
    expect(seen[seen.length - 1]!.onWebContentProcessEnded).toBeUndefined();
    act(() =>
      tree.update(
        <Rendered
          source={{uri: 'https://a.example/'}}
          reloadsOnContentProcessEnd={false}
          onContentProcessEnded={onContentProcessEnded}
          onError={onError}
          ref={handle}
        />,
      ),
    );
    const host = seen[seen.length - 1]!;
    expect(host.reloadsOnContentProcessEnd).toBe(false);
    (host.onWebContentProcessEnded as (event: object) => void)({
      nativeEvent: {
        url: 'https://a.example/',
        reason: 'killed-for-memory',
        willReload: false,
      },
    });
    (host.onWebContentProcessEnded as (event: object) => void)({
      nativeEvent: {
        url: 'https://a.example/',
        reason: 'something-new',
        willReload: false,
      },
    });
    expect(onContentProcessEnded).toHaveBeenNthCalledWith(1, {
      reason: 'killed-for-memory',
      willReload: false,
      url: 'https://a.example/',
    });
    expect(onContentProcessEnded).toHaveBeenNthCalledWith(2, {
      reason: 'unknown',
      willReload: false,
      url: 'https://a.example/',
    });
    expect(onError).not.toHaveBeenCalled();
    // The app's card asks for the page again: the reload command (native: a fresh page; Android a fresh WebView).
    act(() => handle.current?.reload());
    expect(commands.reload).toHaveBeenCalledTimes(1);
    act(() =>
      tree.update(
        <Rendered
          source={{uri: 'https://a.example/'}}
          reloadsOnContentProcessEnd
        />,
      ),
    );
    expect(seen[seen.length - 1]!.reloadsOnContentProcessEnd).toBeUndefined();
    act(() => tree.unmount());
  });

  it('/testing scripts an end on mounted views (by testID), willReload following each view’s opt-out; unmounted views are gone', () => {
    const {Rendered} = recordingHost();
    const reloading: WebContentProcessEndedEvent[] = [];
    const cardShowing: WebContentProcessEndedEvent[] = [];
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <View>
          <Rendered
            source={{uri: 'https://a.example/'}}
            testID="a"
            onContentProcessEnded={event => reloading.push(event)}
          />
          <Rendered
            source={{uri: 'https://b.example/'}}
            testID="b"
            reloadsOnContentProcessEnd={false}
            onContentProcessEnded={event => cardShowing.push(event)}
          />
        </View>,
      );
    });
    expect(emitWebContentProcessEnded()).toBe(2);
    expect(reloading).toEqual([
      {reason: 'terminated', willReload: true, url: ''},
    ]);
    expect(cardShowing).toEqual([
      {reason: 'terminated', willReload: false, url: ''},
    ]);
    expect(
      emitWebContentProcessEnded(
        {reason: 'crashed', url: 'https://b.example/'},
        'b',
      ),
    ).toBe(1);
    expect(cardShowing[1]).toEqual({
      reason: 'crashed',
      willReload: false,
      url: 'https://b.example/',
    });
    expect(reloading).toHaveLength(1);
    act(() => tree.unmount());
    expect(processEndTargets()).toHaveLength(0);
    expect(emitWebContentProcessEnded()).toBe(0);
  });
});
