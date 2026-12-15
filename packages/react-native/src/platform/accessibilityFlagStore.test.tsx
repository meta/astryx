// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useScreenReaderEnabled / useAccessibilityServiceEnabled share one store per flag: one native read and one change
 * listener however many components read it (a long list of ContextMenu rows does not make one of each per row).
 */
import React from 'react';
import {AccessibilityInfo, Text} from 'react-native';
import {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme} from '../../test/render';
import {
  useAccessibilityServiceEnabled,
  useScreenReaderEnabled,
} from './useSystemSettings';

function Reader({index}: {index: number}) {
  const on = useScreenReaderEnabled();
  return <Text testID={`r${index}`}>{on ? 'on' : 'off'}</Text>;
}

const screenReaderListeners = () =>
  (AccessibilityInfo.addEventListener as jest.Mock).mock.calls.filter(
    call => call[0] === 'screenReaderChanged',
  ).length;

describe('accessibility flags: one shared subscription per flag', () => {
  it('fifty readers make one native read and one listener; a change reaches all of them; the last unmount removes the listener', async () => {
    const tree = renderWithTheme(
      <>
        {Array.from({length: 50}, (_, index) => (
          <Reader key={index} index={index} />
        ))}
      </>,
    );
    await act(async () => {});
    expect(
      AccessibilityInfo.isScreenReaderEnabled as jest.Mock,
    ).toHaveBeenCalledTimes(1);
    expect(screenReaderListeners()).toBe(1);
    fakeAccessibilityInfo.set('screenReader', true);
    for (const index of [0, 25, 49]) {
      expect(tree.root.findByProps({testID: `r${index}`}).props.children).toBe(
        'on',
      );
    }
    act(() => tree.unmount());
    // A later reader starts again: a fresh read (the listener was removed with the last reader).
    const again = renderWithTheme(<Reader index={0} />);
    await act(async () => {});
    expect(
      AccessibilityInfo.isScreenReaderEnabled as jest.Mock,
    ).toHaveBeenCalledTimes(2);
    expect(again.root.findByProps({testID: 'r0'}).props.children).toBe('on');
    act(() => again.unmount());
  });

  it('an initial read answers every reader; a reader mounted later gets the shared value at once', async () => {
    fakeAccessibilityInfo.set('screenReader', true);
    const first = renderWithTheme(<Reader index={0} />);
    await act(async () => {});
    expect(first.root.findByProps({testID: 'r0'}).props.children).toBe('on');
    const second = renderWithTheme(<Reader index={1} />);
    expect(second.root.findByProps({testID: 'r1'}).props.children).toBe('on');
    // A reader mounting later asks again (no read was in flight), so an answer never goes stale.
    await act(async () => {});
    expect(
      AccessibilityInfo.isScreenReaderEnabled as jest.Mock,
    ).toHaveBeenCalledTimes(2);
    act(() => {
      first.unmount();
      second.unmount();
    });
  });

  it('the Android service flag has its own store (iOS: unsupported, always false, no listener)', async () => {
    function Service() {
      return (
        <Text testID="s">
          {useAccessibilityServiceEnabled() ? 'on' : 'off'}
        </Text>
      );
    }
    const tree = renderWithTheme(<Service />);
    await act(async () => {});
    expect(tree.root.findByProps({testID: 's'}).props.children).toBe('off');
    expect(
      (AccessibilityInfo.addEventListener as jest.Mock).mock.calls.filter(
        call => call[0] === 'accessibilityServiceChanged',
      ),
    ).toHaveLength(0);
    act(() => tree.unmount());
  });
});

describe('accessibility flags: a later reader asks again', () => {
  it('a second tree mounted after the answer changed (without an event) gets the new answer, and so does the first', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isScreenReaderEnabled')
      .mockResolvedValue(false);
    const first = renderWithTheme(<Reader index={0} />);
    await act(async () => {});
    expect(first.root.findByProps({testID: 'r0'}).props.children).toBe('off');
    jest
      .spyOn(AccessibilityInfo, 'isScreenReaderEnabled')
      .mockResolvedValue(true);
    const second = renderWithTheme(<Reader index={1} />);
    await act(async () => {});
    expect(second.root.findByProps({testID: 'r1'}).props.children).toBe('on');
    expect(first.root.findByProps({testID: 'r0'}).props.children).toBe('on');
    act(() => {
      first.unmount();
      second.unmount();
    });
  });
});
