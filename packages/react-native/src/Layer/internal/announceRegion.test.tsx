// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tests of the assertive announcement path (src/Layer/internal/announceRegion.tsx through src/internal/a11y.ts). On
 * Android an `assertive` announcement changes the accessibility label of an assertive live region that the nearest
 * mounted LayerProvider owns; `polite` stays on React Native's queued announcement. They check what the code asks
 * React Native for (the region's props, the fake AccessibilityInfo's calls), not what TalkBack reads.
 */
import React from 'react';
import {AccessibilityInfo} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../../test/fakeAccessibilityInfo';
import {selectingPlatform} from '../../../test/platform';
import {
  renderWithTheme as renderThemed,
  themedElement,
} from '../../../test/render';
import {queryByTestID} from '../../../test/tree';
import {useAnnounce} from '../../helpers/internal/announce';
import {LayerProvider} from '../LayerProvider';
import {announce, useAnnounceOnChange} from '../../internal/a11y';

const REGION = 'astryx-announce-assertive';

const mounted: ReactTestRenderer[] = [];

function renderWithTheme(node: React.ReactElement): ReactTestRenderer {
  const tree = renderThemed(node);
  mounted.push(tree);
  return tree;
}

function calls(): unknown[][] {
  return (AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock)
    .mock.calls;
}

function regions(tree: ReactTestRenderer) {
  return tree.root.findAll(
    node => typeof node.type === 'string' && node.props.testID === REGION,
  );
}

function label(region: ReactTestInstance): string {
  return (region.props.accessibilityLabel as string | undefined) ?? '';
}

function words(tree: ReactTestRenderer): string {
  const found = queryByTestID(tree.root, REGION);
  if (!found) {
    throw new Error('no assertive region');
  }
  return label(found);
}

function nextFrame(): void {
  act(() => {
    jest.advanceTimersByTime(20);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  act(() => {
    for (const tree of mounted.splice(0)) {
      tree.unmount();
    }
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
});

describe('assertive announcements on Android', () => {
  it('change the words of an assertive live region the LayerProvider owns, not a queued announcement', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
      const region = queryByTestID(tree.root, REGION);
      expect(region?.props.accessibilityLiveRegion).toBe('assertive');
      expect(region?.props.pointerEvents).toBe('none');
      // TalkBack reads the region's own label: a child (a clipped text) is not visible to it.
      expect(region?.children).toHaveLength(0);
      expect(words(tree)).toBe('');
      act(() => announce('Connection lost', 'assertive'));
      nextFrame();
      expect(words(tree)).toBe('Connection lost');
      expect(calls()).toEqual([]);
    });
  });

  it('keep polite announcements on the queued announcement, with the region untouched', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
      act(() => announce('Saved', 'polite'));
      nextFrame();
      expect(calls()).toEqual([['Saved', {queue: true}]]);
      expect(words(tree)).toBe('');
    });
  });

  it('clear the region before each message, so the same words are a change again, and join messages of one frame', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
      act(() => announce('Your post is shared', 'assertive'));
      nextFrame();
      expect(words(tree)).toBe('Your post is shared');
      act(() => announce('Your post is shared', 'assertive'));
      expect(words(tree)).toBe('');
      nextFrame();
      expect(words(tree)).toBe('Your post is shared');
      act(() => {
        announce('Upload failed', 'assertive');
        announce('Retry', 'assertive');
        announce('Retry', 'assertive');
      });
      nextFrame();
      expect(words(tree)).toBe('Upload failed Retry');
    });
  });

  it('empty the region a while after the last message, so stale words leave the accessibility tree', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
      act(() => announce('Connection lost', 'assertive'));
      nextFrame();
      act(() => {
        jest.advanceTimersByTime(1500);
      });
      expect(words(tree)).toBe('Connection lost');
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(words(tree)).toBe('');
    });
  });

  it('go to the most recently mounted provider (a modal window above the page), then back when it closes', () => {
    selectingPlatform('android', () => {
      const page = (isModalOpen: boolean) =>
        themedElement(
          <LayerProvider>
            {isModalOpen ? <LayerProvider>{null}</LayerProvider> : null}
          </LayerProvider>,
        );
      const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
      act(() => tree.update(page(true)));
      expect(regions(tree)).toHaveLength(2);
      act(() => announce('Draft saved', 'assertive'));
      nextFrame();
      // In tree order the inner provider's region comes first: it is inside the outer provider's children.
      const [inner, outer] = regions(tree).map(label);
      expect(outer).toBe('');
      expect(inner).toBe('Draft saved');
      act(() => tree.update(page(false)));
      act(() => announce('Draft deleted', 'assertive'));
      nextFrame();
      expect(words(tree)).toBe('Draft deleted');
    });
  });

  it('fall back to the announcement React Native sends when no LayerProvider is mounted', () => {
    selectingPlatform('android', () => {
      act(() => announce('Connection lost', 'assertive'));
      expect(calls()).toEqual([['Connection lost', {queue: false}]]);
    });
  });

  it('take the same path from useAnnounceOnChange and useAnnounce', () => {
    selectingPlatform('android', () => {
      let speak: ReturnType<typeof useAnnounce> = () => {};
      function Caller({status}: {status?: string}) {
        useAnnounceOnChange(status, {priority: 'assertive'});
        speak = useAnnounce();
        return null;
      }
      const tree = renderWithTheme(
        <LayerProvider>
          <Caller />
        </LayerProvider>,
      );
      act(() =>
        tree.update(
          themedElement(
            <LayerProvider>
              <Caller status="Posting failed" />
            </LayerProvider>,
          ),
        ),
      );
      nextFrame();
      expect(words(tree)).toBe('Posting failed');
      act(() => speak('Back online', 'assertive'));
      nextFrame();
      expect(words(tree)).toBe('Back online');
      act(() => speak('Synced'));
      expect(calls()).toEqual([['Synced', {queue: true}]]);
    });
  });
});

describe('assertive announcements on iOS', () => {
  it('stay on the announcement React Native sends, unqueued, with no region mounted', () => {
    selectingPlatform('ios', () => {
      const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
      expect(regions(tree)).toHaveLength(0);
      act(() => announce('Connection lost', 'assertive'));
      act(() => announce('Saved'));
      expect(calls()).toEqual([
        ['Connection lost', {queue: false}],
        ['Saved', {queue: true}],
      ]);
      expect(fakeAccessibilityInfo.announcements).toEqual([
        'Connection lost',
        'Saved',
      ]);
    });
  });
});
