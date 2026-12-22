// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tests of the assertive announcement path (src/Layer/internal/context.ts through src/internal/a11y.ts). On
 * Android an `assertive` announcement changes the accessibility label of an assertive live region that the nearest
 * mounted LayerProvider owns; `polite` stays on React Native's queued announcement. They check what the code asks
 * React Native for (the region's props, the fake AccessibilityInfo's calls), not what TalkBack reads.
 */
import React from 'react';
import {AccessibilityInfo, Platform, Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {selectingPlatform} from '../../test/platform';
import {
  renderWithTheme as renderThemed,
  themedElement,
} from '../../test/render';
import {queryByTestID} from '../../test/tree';
import {useAnnounce} from '../helpers/internal/announce';
import {AppShell} from '../AppShell/AppShell';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {PresentedLayerContext} from './internal/context';
import {LayerProvider} from './LayerProvider';
import {Lightbox} from '../Lightbox/Lightbox';
import {announce, useAnnounceOnChange} from '../internal/a11y';
import {ModalWindow} from '../internal/modalWindow';

const REGION = 'astryx-announce-assertive';
const SLOT = 'astryx-announce-assertive-slot';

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

function slots(region: ReactTestInstance): ReactTestInstance[] {
  return region.findAll(
    node => typeof node.type === 'string' && node.props.testID === SLOT,
  );
}

/** The region's words: the label of the slot that holds them. */
function label(region: ReactTestInstance): string {
  return slots(region)
    .map(slot => slot.props.accessibilityLabel as string)
    .filter(text => text !== '')
    .join(' ');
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
      expect(region?.props.pointerEvents).toBe('none');
      const pair = region ? slots(region) : [];
      expect(pair).toHaveLength(2);
      for (const slot of pair) {
        expect(slot.props.accessibilityLiveRegion).toBe('assertive');
        // TalkBack reads the slot's own label: a child (a clipped text) is not visible to it.
        expect(slot.children).toHaveLength(0);
        // An empty label, never undefined: a removed label stays on the native view.
        expect(slot.props.accessibilityLabel).toBe('');
      }
      expect(words(tree)).toBe('');
      act(() => announce('Connection lost', 'assertive'));
      nextFrame();
      expect(words(tree)).toBe('Connection lost');
      expect(calls()).toEqual([]);
    });
  });

  it('change a slot for every message, so the same words announced twice are spoken twice, then empty both', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
      const region = queryByTestID(tree.root, REGION);
      if (!region) {
        throw new Error('no assertive region');
      }
      const labels = () =>
        slots(region).map(slot => slot.props.accessibilityLabel as string);
      // Each label a slot takes, in order: a change is a new entry.
      const seen: string[][] = [[], []];
      const record = () =>
        labels().forEach((text, index) => {
          const history = seen[index];
          if (!history) {
            return;
          }
          if (history.length === 0 || history[history.length - 1] !== text) {
            history.push(text);
          }
        });
      record();
      act(() => announce('Your post is shared', 'assertive'));
      record();
      nextFrame();
      record();
      act(() => announce('Your post is shared', 'assertive'));
      record();
      nextFrame();
      record();
      // Each message turned an empty slot into the words: two changes, one per message.
      const spoken = seen.flatMap(history =>
        history.filter(
          (text, index) => text !== '' && history[index - 1] === '',
        ),
      );
      expect(spoken).toEqual(['Your post is shared', 'Your post is shared']);
      expect(words(tree)).toBe('Your post is shared');
      act(() => {
        jest.advanceTimersByTime(2000);
      });
      expect(labels()).toEqual(['', '']);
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

  it('go to the root region, never to a LayerProvider nested in the page', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(
        <LayerProvider>
          <LayerProvider>{null}</LayerProvider>
          <LayerProvider>{null}</LayerProvider>
        </LayerProvider>,
      );
      expect(regions(tree)).toHaveLength(1);
      act(() => announce('Draft saved', 'assertive'));
      nextFrame();
      expect(words(tree)).toBe('Draft saved');
    });
  });

  it('go to a presented surface above the page (a modal route or sheet), then back when it closes', () => {
    selectingPlatform('android', () => {
      const page = (isPresented: boolean) =>
        themedElement(
          <LayerProvider>
            {isPresented ? (
              <PresentedLayerContext.Provider value>
                <LayerProvider>
                  <LayerProvider>{null}</LayerProvider>
                </LayerProvider>
              </PresentedLayerContext.Provider>
            ) : null}
          </LayerProvider>,
        );
      const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
      act(() => tree.update(page(true)));
      expect(regions(tree)).toHaveLength(2);
      act(() => announce('Draft saved', 'assertive'));
      nextFrame();
      // In tree order the presented provider's region comes first: it is inside the page provider's children.
      const [inner, outer] = regions(tree).map(label);
      expect(outer).toBe('');
      expect(inner).toBe('Draft saved');
      act(() => tree.update(page(false)));
      act(() => announce('Draft deleted', 'assertive'));
      nextFrame();
      expect(words(tree)).toBe('Draft deleted');
    });
  });

  it("keep a closing surface's content mounted when its provider stops being a window", () => {
    for (const os of ['android', 'ios'] as const) {
      selectingPlatform(os, () => {
        const instances: object[] = [];
        function Probe() {
          const [instance] = React.useState(() => ({}));
          instances.push(instance);
          return null;
        }
        const page = (isPresented: boolean) =>
          themedElement(
            <LayerProvider>
              <PresentedLayerContext.Provider value={isPresented}>
                <LayerProvider>
                  <Probe />
                </LayerProvider>
              </PresentedLayerContext.Provider>
            </LayerProvider>,
          );
        const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
        act(() => tree.update(page(true)));
        act(() => tree.update(page(false)));
        expect(new Set(instances).size).toBe(1);
      });
    }
  });

  it("keep a closing BottomSheet's content mounted through its exit", () => {
    for (const os of ['android', 'ios'] as const) {
      selectingPlatform(os, () => {
        let mounts = 0;
        function Probe() {
          React.useEffect(() => {
            mounts += 1;
          }, []);
          return <Text>Body</Text>;
        }
        const sheet = (isOpen: boolean) =>
          themedElement(
            <LayerProvider>
              <BottomSheet
                label="Filters"
                isOpen={isOpen}
                onOpenChange={() => {}}>
                <Probe />
              </BottomSheet>
            </LayerProvider>,
          );
        const tree = renderWithTheme(<LayerProvider>{null}</LayerProvider>);
        act(() => tree.update(sheet(true)));
        act(() => {
          jest.runAllTimers();
        });
        expect(mounts).toBe(1);
        act(() => tree.update(sheet(false)));
        expect(
          tree.root.findAll(node => (node.type as unknown) === 'Modal'),
        ).toHaveLength(1);
        expect(mounts).toBe(1);
      });
    }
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

describe('assertive announcements in an Android modal window', () => {
  // ModalWindow, Lightbox and the AppShell drawer open React Native's own Modal on Android (`Platform.OS`).
  const original = Platform.OS;
  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
  });
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  });

  function modalRegion(tree: ReactTestRenderer): string {
    const modal = tree.root.find(node => (node.type as unknown) === 'Modal');
    const inside = modal.find(
      node => typeof node.type === 'string' && node.props.testID === REGION,
    );
    return label(inside);
  }

  it('an open ModalWindow (a Dialog, a modal Drawer) takes the words in its own window, not the page beneath', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(
        <LayerProvider>
          <ModalWindow isPresented animation="fade" onRequestClose={() => {}}>
            <Text>Dialog</Text>
          </ModalWindow>
        </LayerProvider>,
      );
      expect(regions(tree)).toHaveLength(2);
      act(() => announce('Draft saved', 'assertive'));
      nextFrame();
      expect(modalRegion(tree)).toBe('Draft saved');
    });
  });

  it('an open Lightbox takes the words in its own window, not the page beneath', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(
        <LayerProvider>
          <Lightbox
            isOpen
            onOpenChange={() => {}}
            media={[{src: 'one.png', alt: 'First'}]}
          />
        </LayerProvider>,
      );
      expect(regions(tree)).toHaveLength(2);
      act(() => announce('Photo saved', 'assertive'));
      nextFrame();
      expect(modalRegion(tree)).toBe('Photo saved');
      const page = regions(tree).filter(
        region => label(region) !== 'Photo saved',
      );
      expect(page.map(label)).toEqual(['']);
    });
  });

  it('an open AppShell drawer takes the words in its own window, not the page beneath', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(
        <LayerProvider>
          <AppShell
            mobileNav={{isOpen: true, onOpenChange: () => {}}}
            sideNav={<Text>Side</Text>}>
            <Text>Page</Text>
          </AppShell>
        </LayerProvider>,
      );
      expect(regions(tree)).toHaveLength(2);
      act(() => announce('Signed out', 'assertive'));
      nextFrame();
      expect(modalRegion(tree)).toBe('Signed out');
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
