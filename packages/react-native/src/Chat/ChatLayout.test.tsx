// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatLayout. These tests check what the view tree sets (slots, scroll-button wiring, keyboard and inset padding),
 * not what VoiceOver or TalkBack read or what a device's keyboard or scroll view does.
 */
import React from 'react';
import {
  FlatList,
  LayoutAnimation,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {NO_KEYBOARD, setKeyboardFrameForTesting} from '../platform/keyboard';
import {
  InsetsProvider,
  resetMeasuredWindowInsetsForTesting,
} from '../platform/insets';
import {
  KEYBOARD_DOCK_NAME,
  mockPlatform,
  resetPlatformRegistryForTesting,
} from '../../platform/src/testing';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {ChatComposer} from './ChatComposer';
import {ChatComposerCapsule} from './ChatComposerCapsule';
import {ChatLayout} from './ChatLayout';
import {ChatSendButton} from './ChatSendButton';
import {CHAT_LAYOUT_CONTRACT} from './ChatLayout.contract';
import {examples} from './ChatLayout.examples';
import {ChatLayoutScrollButton} from './ChatLayoutScrollButton';
import {ChatMessageList} from './ChatMessageList';
import {useChatLayout} from './internal/context';
import {chatDockSides} from './internal/dockSides';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}
const rows = (n: number) =>
  Array.from({length: n}, (_, i) => <Text key={i}>{`row ${i}`}</Text>);
/** The `n`th host ancestor of `node` (composite wrappers skipped). */
function hostAncestor(
  node: renderer.ReactTestInstance,
  n: number,
): renderer.ReactTestInstance {
  let current: renderer.ReactTestInstance | null = node;
  let left = n;
  while (current && left > 0) {
    current = current.parent;
    if (current && typeof current.type === 'string') {
      left -= 1;
    }
  }
  if (!current) {
    throw new Error(`no host ancestor ${n} levels up`);
  }
  return current;
}
/** The dock's content (the density padding): the composer's first host ancestor. */
const dockPadOf = (root: renderer.ReactTestInstance) =>
  hostAncestor(findByTestID(root, 'composer'), 1);
/** The dock's keyboard accessory frame (the view carrying the keyboard or inset padding): padding → content → frame. */
const dockOf = (root: renderer.ReactTestInstance) =>
  hostAncestor(findByTestID(root, 'composer'), 3);
/** The painted dock (the theme's body fill) around the accessory frame. */
const paintedDockOf = (root: renderer.ReactTestInstance) =>
  hostAncestor(findByTestID(root, 'composer'), 4);

/**
 * Registers the platform's keyboard dock for a test. The preset's `UIManager.hasViewManagerConfig` is already a
 * `jest.fn`, so a `jest.spyOn` on it mutates that mock and `restoreAllMocks` never puts the implementation back — the
 * dock would stay registered for every later test in the file. The returned function restores the previous one.
 */
function registerNativeDock(): () => void {
  const mock = UIManager.hasViewManagerConfig as unknown as jest.Mock<
    boolean,
    [string]
  >;
  const previous = mock.getMockImplementation();
  mock.mockImplementation((name: string) => name === KEYBOARD_DOCK_NAME);
  resetPlatformRegistryForTesting();
  return () => {
    if (previous) {
      mock.mockImplementation(previous);
    } else {
      mock.mockReset();
    }
    resetPlatformRegistryForTesting();
  };
}

describe('ChatLayout', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('dockChrome: the accessory paints the dock (glass or solid), and the dock drops its body fill; none (default) keeps the body colour', () => {
    const tree = renderWithTheme(
      <ChatLayout
        id="frame"
        composer={<Text testID="composer">c</Text>}
        dockChrome="glass">
        {null}
      </ChatLayout>,
    );
    expect(flattenedStyle(paintedDockOf(tree.root)).backgroundColor).toBe(
      'transparent',
    );
    // The accessory's chrome layer (hidden from accessibility, no touches) sits inside its frame.
    const chromeLayers = (root: renderer.ReactTestInstance) =>
      dockOf(root).findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.pointerEvents === 'none' &&
          node.props.accessibilityElementsHidden === true,
      );
    expect(chromeLayers(tree.root).length).toBeGreaterThan(0);
    act(() => tree.unmount());
    const plain = renderWithTheme(
      <ChatLayout id="frame" composer={<Text testID="composer">c</Text>}>
        {null}
      </ChatLayout>,
    );
    expect(flattenedStyle(paintedDockOf(plain.root)).backgroundColor).not.toBe(
      'transparent',
    );
    expect(chromeLayers(plain.root)).toHaveLength(0);
    act(() => plain.unmount());
    // Spacious: the dock (its fill or bar) spans the frame; the composer inside keeps the message column's max width.
    const wide = renderWithTheme(
      <ChatLayout
        id="frame"
        composer={<Text testID="composer">c</Text>}
        density="spacious"
        dockChrome="glass">
        {null}
      </ChatLayout>,
    );
    expect(flattenedStyle(paintedDockOf(wide.root)).maxWidth).toBeUndefined();
    expect(flattenedStyle(dockPadOf(wide.root)).maxWidth).toBeGreaterThan(0);
    // The accessory measures its content wrapper and ChatLayout measures the composer column inside it for the same
    // number (the dock's resting strip): the wrapper takes no padding or margin of its own, chrome bar or not, so the
    // two heights stay equal by construction.
    const glassWrapper = (flattenedStyle(
      hostAncestor(dockPadOf(wide.root), 1),
    ) ?? {}) as Record<string, unknown>;
    expect(
      Object.keys(glassWrapper).filter(key => /^(padding|margin)/.test(key)),
    ).toEqual([]);
    act(() => wide.unmount());
  });

  it('with the platform keyboard dock and dockChrome glass: the dock overlays the list, drops its fill, and still tells the native dock the transcript it owns the inset of', () => {
    const unregisterDock = registerNativeDock();
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      act(() => {
        tree = renderer.create(
          <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
            <ChatLayout
              id="frame"
              composer={<Text testID="composer">c</Text>}
              dockChrome="glass">
              <ChatMessageList id="list">
                <Text key="m1">hello</Text>
              </ChatMessageList>
            </ChatLayout>
          </InsetsProvider>,
        );
      });
      const root = tree!.root;
      expect(flattenedStyle(paintedDockOf(root))).toMatchObject({
        position: 'absolute',
        bottom: 0,
        backgroundColor: 'transparent',
      });
      const native = root.findAll(
        node => String(node.type) === KEYBOARD_DOCK_NAME,
      )[0]!;
      expect(native.props.transcriptNativeID).toMatch(
        /^astryx-chat-transcript-/,
      );
      expect(
        dockOf(root).findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.pointerEvents === 'none' &&
            node.props.accessibilityElementsHidden === true,
        ).length,
      ).toBeGreaterThan(0);
      const list = root.findByType(FlatList);
      expect(list.props.contentInset).toBeUndefined();
    } finally {
      act(() => tree?.unmount());
      unregisterDock();
    }
  });

  it('with the platform keyboard dock and no chrome bar: the body fill rides inside the native dock (behind the composer, down through the padding), and the dock view over the transcript stays clear', () => {
    // The transcript band: a dock view that paints the body colour over its whole padded frame stands
    // still at the keyboard-up place while the native dock carries the composer down an interactive dismissal, hiding up
    // to ~110 pt of transcript above the composer. The fill is the accessory's, inside the content the dock moves.
    const unregisterDock = registerNativeDock();
    let tree: renderer.ReactTestRenderer | undefined;
    let theme: Astryx | undefined;
    try {
      act(() => {
        tree = renderer.create(
          themedElement(
            <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
              <Probe onValue={a => (theme = a)} />
              <ChatLayout
                id="frame"
                composer={<Text testID="composer">c</Text>}>
                <ChatMessageList id="list">
                  <Text key="m1">hello</Text>
                </ChatMessageList>
              </ChatLayout>
            </InsetsProvider>,
          ),
        );
      });
      const root = tree!.root;
      expect(flattenedStyle(paintedDockOf(root))).toMatchObject({
        position: 'absolute',
        bottom: 0,
        backgroundColor: 'transparent',
      });
      const frame = dockOf(root);
      const wrapper = hostAncestor(dockPadOf(root), 1);
      const fills = wrapper.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.pointerEvents === 'none' &&
          node.props.accessibilityElementsHidden === true,
      );
      expect(fills).toHaveLength(1);
      // The wrapper stays a real view on Fabric (never flattened into the dock): the fill is the dock's grandchild.
      expect(wrapper.props.collapsable).toBe(false);
      const fill = flattenedStyle(fills[0]!) as Record<string, unknown>;
      expect(fill.backgroundColor).toBe(theme!.tokens.color.backgroundBody);
      expect(fill).toMatchObject({position: 'absolute', top: 0});
      // Down through the frame's padding (the inset at rest, the keyboard's overlap while it shows) to its bottom edge.
      const padding = (flattenedStyle(frame) as Record<string, unknown>)
        .paddingBottom as number;
      expect(padding).toBeGreaterThan(0);
      expect(fill.bottom).toBe(-padding);
      expect(fills[0]!.props.accessibilityElementsHidden).toBe(true);
      // Never a direct child of the native dock: the dock reads its direct children's edges as the composer's (on device
      // a flattened wrapper put the fill there and the native ride took the fill's bottom for the composer's).
      const native = root.findAll(
        node => String(node.type) === KEYBOARD_DOCK_NAME,
      )[0]!;
      // (its host children: the content wrapper, and a chrome layer only with a chrome bar)
      const direct = native.findAll(
        node =>
          typeof node.type === 'string' &&
          node !== native &&
          hostAncestor(node, 1) === native,
      );
      expect(direct.length).toBeGreaterThan(0);
      expect(
        direct.some(
          child =>
            (flattenedStyle(child) as Record<string, unknown> | undefined)
              ?.backgroundColor === theme!.tokens.color.backgroundBody,
        ),
      ).toBe(false);
    } finally {
      act(() => tree?.unmount());
      unregisterDock();
    }
  });

  it('without the platform keyboard dock: the dock keeps its body fill and the accessory paints none', () => {
    const plain = renderWithTheme(
      <ChatLayout id="frame" composer={<Text testID="composer">c</Text>}>
        {null}
      </ChatLayout>,
    );
    expect(flattenedStyle(paintedDockOf(plain.root)).backgroundColor).not.toBe(
      'transparent',
    );
    const wrapper = hostAncestor(dockPadOf(plain.root), 1);
    expect(
      wrapper.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.pointerEvents === 'none' &&
          node.props.accessibilityElementsHidden === true,
      ),
    ).toHaveLength(0);
    act(() => plain.unmount());
  });

  it('contract: children and composer required, density default balanced, scrollRef web-only', () => {
    expect(CHAT_LAYOUT_CONTRACT.core).toMatchObject({
      children: {required: true},
      composer: {required: true},
      density: {default: 'balanced'},
    });
    expect(CHAT_LAYOUT_CONTRACT.webOnly).toEqual(['scrollRef']);
  });

  it('message area above a dock holding the composer; emptyState when children is empty', () => {
    const tree = renderWithTheme(
      <ChatLayout
        composer={<Text testID="composer">c</Text>}
        emptyState={<Text testID="empty">e</Text>}>
        {null}
      </ChatLayout>,
    );
    expect(findByTestID(tree.root, 'composer')).toBeTruthy();
    expect(findByTestID(tree.root, 'empty')).toBeTruthy();
    const full = renderWithTheme(
      <ChatLayout
        composer={<Text testID="composer">c</Text>}
        emptyState={<Text testID="empty">e</Text>}>
        <Text testID="list">l</Text>
      </ChatLayout>,
    );
    expect(queryByTestID(full.root, 'empty')).toBeNull();
    expect(findByTestID(full.root, 'list')).toBeTruthy();
  });

  it('the default scroll button follows the list: hidden at the latest, shown when scrolled up, "New messages" on arrivals, press scrolls back', () => {
    const view = (n: number) => (
      <ChatLayout composer={<Text testID="composer">c</Text>}>
        <ChatMessageList>{rows(n)}</ChatMessageList>
      </ChatLayout>
    );
    const tree = renderWithTheme(view(3));
    const button = () => tree.root.findByType(ChatLayoutScrollButton);
    expect(button().props.isVisible).toBe(false);
    const list = tree.root.findByType(FlatList);
    const scrollToEnd = jest
      .spyOn(
        list.instance as {scrollToEnd: (o?: {animated?: boolean}) => void},
        'scrollToEnd',
      )
      .mockImplementation(() => undefined);
    // The list is in document order: the reader drags away from the end (a 1,000 pt content in a 500 pt
    // frame: the end is y = 500); only the reader's own drag moves the "at the latest" state.
    const at = (y: number) => ({
      nativeEvent: {
        contentOffset: {x: 0, y},
        contentSize: {width: 300, height: 1000},
        layoutMeasurement: {width: 300, height: 500},
      },
    });
    const drag = (y: number) => {
      act(() => list.props.onScrollBeginDrag(at(y)));
      act(() => list.props.onScroll(at(y)));
      act(() => list.props.onScrollEndDrag(at(y)));
      act(() => jest.runOnlyPendingTimers());
    };
    drag(0);
    expect(button().props).toMatchObject({isVisible: true});
    expect(button().props.label).toBeUndefined();
    act(() => tree.update(themedElement(view(4))));
    expect(button().props.label).toBe('New messages');
    press(
      tree.root.findAll(
        n =>
          n.props.accessibilityRole === 'button' && typeof n.type === 'string',
      )[0]!,
    );
    expect(scrollToEnd).toHaveBeenCalledWith({animated: true});
    expect(button().props.label).toBeUndefined();
    expect(button().props.isVisible).toBe(false);
    drag(100);
    expect(button().props.isVisible).toBe(true);
    drag(500);
    expect(button().props.isVisible).toBe(false);
  });

  it('scrollButton: null hides it; a custom element replaces it', () => {
    const none = renderWithTheme(
      <ChatLayout composer={null} scrollButton={null}>
        {rows(1)}
      </ChatLayout>,
    );
    expect(none.root.findAllByType(ChatLayoutScrollButton)).toHaveLength(0);
    const custom = renderWithTheme(
      <ChatLayout
        composer={null}
        scrollButton={<Text testID="mine">down</Text>}>
        {rows(1)}
      </ChatLayout>,
    );
    expect(findByTestID(custom.root, 'mine')).toBeTruthy();
  });

  it('provides density to the layout context; message area max width and padding by density', () => {
    let density: string | undefined;
    function Read() {
      density = useChatLayout()?.density;
      return null;
    }
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <ChatLayout
          composer={<Text testID="composer">c</Text>}
          density="compact">
          <Read />
        </ChatLayout>
        <Probe onValue={v => (a = v)} />
      </>,
    );
    expect(density).toBe('compact');
    // Core ChatLayout `dockCompact`: inline and bottom s2, no top padding (web parity fix, was s3 inline, s2 top), on
    // the dock's content; the keyboard accessory frame around it pads by the keyboard or the inset.
    const dock = flattenedStyle(dockPadOf(tree.root));
    expect(dock).toMatchObject({
      paddingHorizontal: a!.tokens.space.s2,
      paddingBottom: a!.tokens.space.s2,
    });
    expect(dock.paddingTop).toBeUndefined();
  });

  it('accessibility: in the docked composer (ChatComposer and ChatComposerCapsule) Send stays its own focusable element, named, never folded into or hidden by an ancestor', () => {
    for (const composer of [
      <ChatComposer
        key="stacked"
        onSubmit={() => undefined}
        placeholder="Message the assistant"
      />,
      <ChatComposerCapsule
        key="capsule"
        onSubmit={() => undefined}
        placeholder="Message the assistant"
        sendButton={
          <ChatSendButton size="sm" accessibilityHint="Sends your message" />
        }
      />,
    ]) {
      const tree = renderWithTheme(
        <ChatLayout composer={composer}>{rows(2)}</ChatLayout>,
      );
      const sends = tree.root.findAll(
        n =>
          typeof n.type === 'string' && n.props.accessibilityLabel === 'Send',
      );
      expect(sends).toHaveLength(1);
      const send = sends[0]!;
      expect(send.props).toMatchObject({
        accessible: true,
        accessibilityRole: 'button',
        focusable: true,
      });
      if (composer.key === 'capsule') {
        expect(send.props.accessibilityHint).toBe('Sends your message');
      }
      for (let node = send.parent; node; node = node.parent) {
        if (typeof node.type !== 'string') {
          continue;
        }
        expect(node.props.accessible).not.toBe(true);
        expect(node.props.importantForAccessibility).not.toBe(
          'no-hide-descendants',
        );
        expect(node.props.accessibilityElementsHidden).not.toBe(true);
      }
      // The input keeps its own name and comes before Send in reading order.
      const input = tree.root.findByType(TextInput);
      expect(input.props.accessibilityLabel).toBe('Message input');
      const hosts = tree.root.findAll(n => typeof n.type === 'string');
      expect(hosts.indexOf(input)).toBeLessThan(hosts.indexOf(send));
    }
  });

  it('dockInset (library addition): the side inset replaces the density inline padding; the default is unchanged', () => {
    let a: Astryx | undefined;
    const pad = (props: {
      density?: 'compact' | 'balanced' | 'spacious';
      dockInset?: number;
    }) =>
      flattenedStyle(
        dockPadOf(
          renderWithTheme(
            <>
              <ChatLayout
                composer={<Text testID="composer">c</Text>}
                {...props}>
                {rows(1)}
              </ChatLayout>
              <Probe onValue={v => (a = v)} />
            </>,
          ).root,
        ),
      );
    expect(pad({density: 'compact'}).paddingHorizontal).toBe(
      a?.tokens.space.s2 ?? 8,
    );
    expect(pad({}).paddingHorizontal).toBe(a!.tokens.space.s3);
    expect(pad({density: 'spacious'}).paddingHorizontal).toBe(
      a!.tokens.space.s4,
    );
    expect(pad({density: 'compact', dockInset: 16})).toMatchObject({
      paddingHorizontal: 16,
      paddingBottom: a!.tokens.space.s2,
    });
    expect(pad({dockInset: 0}).paddingHorizontal).toBe(0);
    expect(CHAT_LAYOUT_CONTRACT.core.dockInset).toMatchObject({
      kind: 'number',
      required: false,
    });
  });

  it("dock bottom padding (the keyboard accessory): the app-fed bottom inset at rest, the keyboard overlap (the shared keyboard frame and the dock's window position) while it shows; the density padding stays on the content", () => {
    let a: Astryx | undefined;
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
          <ChatLayout id="frame" composer={<Text testID="composer">c</Text>}>
            {null}
          </ChatLayout>
          <Probe onValue={v => (a = v)} />
        </InsetsProvider>,
      );
    });
    // The accessory frame's window position: it ends at the window's bottom, 800 dp down (Jest's mocked View instance does
    // not lay out); the measured instance is the composite View around the host node.
    const frame = dockOf(tree!.root).parent!;
    expect(
      typeof (frame.instance as {measureInWindow?: unknown}).measureInWindow,
    ).toBe('function');
    jest
      .spyOn(
        frame.instance as {
          measureInWindow: (
            cb: (x: number, y: number, w: number, h: number) => void,
          ) => void;
        },
        'measureInWindow',
      )
      .mockImplementation(cb => cb(0, 710, 390, 90));
    const pad = a!.tokens.space.s3;
    expect(flattenedStyle(dockPadOf(tree!.root)).paddingBottom).toBe(pad);
    expect(flattenedStyle(dockOf(tree!.root)).paddingBottom).toBe(34);
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    expect(flattenedStyle(dockOf(tree!.root)).paddingBottom).toBe(300);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(flattenedStyle(dockOf(tree!.root)).paddingBottom).toBe(34);
    // A window that already resized (the dock ends above the keyboard) adds nothing.
    act(() => setKeyboardFrameForTesting({top: 900, height: 300, duration: 0}));
    expect(flattenedStyle(dockOf(tree!.root)).paddingBottom).toBe(34);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    act(() => tree!.unmount());
  });

  it("keyboardGap (library addition): passed to the keyboard accessory — added to the dock's keyboard padding while the keyboard shows, the rest and the content's density padding unchanged", () => {
    let a: Astryx | undefined;
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
          <ChatLayout
            id="frame"
            density="compact"
            keyboardGap={8}
            composer={<Text testID="composer">c</Text>}>
            {null}
          </ChatLayout>
          <Probe onValue={v => (a = v)} />
        </InsetsProvider>,
      );
    });
    const frame = dockOf(tree!.root).parent!;
    jest
      .spyOn(
        frame.instance as {
          measureInWindow: (
            cb: (x: number, y: number, w: number, h: number) => void,
          ) => void;
        },
        'measureInWindow',
      )
      .mockImplementation(cb => cb(0, 710, 390, 90));
    const content = () => flattenedStyle(dockPadOf(tree!.root));
    expect(content().paddingBottom).toBe(a!.tokens.space.s2);
    expect(flattenedStyle(dockOf(tree!.root)).paddingBottom).toBe(34);
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    expect(flattenedStyle(dockOf(tree!.root)).paddingBottom).toBe(308);
    expect(content().paddingBottom).toBe(a!.tokens.space.s2);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(flattenedStyle(dockOf(tree!.root)).paddingBottom).toBe(34);
    expect(CHAT_LAYOUT_CONTRACT.core.keyboardGap).toMatchObject({
      kind: 'number',
      required: false,
    });
    act(() => tree!.unmount());
  });

  it('restingDockInset (library addition): unset or equal to dockInset changes nothing — the column pads dockInset, the accessory frame no side padding, in both keyboard states', () => {
    expect(CHAT_LAYOUT_CONTRACT.core.restingDockInset).toMatchObject({
      kind: 'number',
      required: false,
    });
    expect(chatDockSides(16, undefined)).toEqual({column: 16, accessory: null});
    expect(chatDockSides(16, 16)).toEqual({column: 16, accessory: null});
    for (const props of [
      {dockInset: 16},
      {dockInset: 16, restingDockInset: 16},
    ]) {
      let tree: renderer.ReactTestRenderer | undefined;
      act(() => {
        tree = renderer.create(
          <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
            <ChatLayout
              id="frame"
              density="compact"
              {...props}
              composer={<Text testID="composer">c</Text>}>
              {null}
            </ChatLayout>
          </InsetsProvider>,
        );
      });
      const frame = dockOf(tree!.root).parent!;
      jest
        .spyOn(
          frame.instance as {
            measureInWindow: (
              cb: (x: number, y: number, w: number, h: number) => void,
            ) => void;
          },
          'measureInWindow',
        )
        .mockImplementation(cb => cb(0, 710, 390, 90));
      expect(flattenedStyle(dockPadOf(tree!.root)).paddingHorizontal).toBe(16);
      expect(
        flattenedStyle(dockOf(tree!.root)).paddingHorizontal,
      ).toBeUndefined();
      act(() =>
        setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}),
      );
      expect(flattenedStyle(dockPadOf(tree!.root)).paddingHorizontal).toBe(16);
      expect(
        flattenedStyle(dockOf(tree!.root)).paddingHorizontal,
      ).toBeUndefined();
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      act(() => tree!.unmount());
    }
  });

  it("restingDockInset (iOS, native dock): the dock frame pads its sides by the resting inset beyond the column's while the keyboard does not cover it and by dockInset's while it does — switched in the dock's own padding commit (the bottom padding's branch), un-animated, the transcript's frame untouched", () => {
    const unregisterDock = registerNativeDock();
    const configure = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      act(() => {
        tree = renderer.create(
          <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
            <ChatLayout
              id="frame"
              density="compact"
              dockInset={16}
              restingDockInset={28}
              keyboardGap={8}
              composer={<Text testID="composer">c</Text>}>
              <ChatMessageList id="list">
                <Text key="m1">hello</Text>
              </ChatMessageList>
            </ChatLayout>
          </InsetsProvider>,
        );
      });
      const root = tree!.root;
      const native = () =>
        root.findAll(node => String(node.type) === KEYBOARD_DOCK_NAME)[0]!;
      const side = () => flattenedStyle(native()).paddingHorizontal;
      const column = () => flattenedStyle(dockPadOf(root)).paddingHorizontal;
      const transcriptId = native().props.transcriptNativeID as string;
      const transcript = () =>
        flattenedStyle(
          root.findAll(
            node =>
              node.props.nativeID === transcriptId &&
              typeof node.type === 'string',
          )[0]!,
        );
      const transcriptBefore = transcript();
      const fill = () =>
        root.findAll(
          node =>
            node.props.pointerEvents === 'none' &&
            typeof node.type === 'string' &&
            flattenedStyle(node).bottom !== undefined &&
            flattenedStyle(node).backgroundColor !== undefined &&
            flattenedStyle(node).top === 0,
        )[0]!;
      // The width switch below is animated by the native dock (revision 4, library-internal prop): JavaScript only says so.
      expect(native().props.animatesSideInsets).toBe(true);
      // Rest: the composer sits 28 from each edge (column 16 + frame 12); the body fill reaches the frame's edges.
      expect(column()).toBe(16);
      expect(side()).toBe(12);
      expect(flattenedStyle(fill())).toMatchObject({start: -12, end: -12});
      expect(flattenedStyle(native()).paddingBottom).toBe(34);
      // A show's start report: bottom padding and side padding change in the same commit; nothing animates.
      act(() =>
        setKeyboardFrameForTesting({top: 538, height: 336, duration: 383}),
      );
      configure.mockClear();
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 336, overlap: 302, settled: false},
        }),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(310);
      expect(side()).toBe(0);
      expect(native().props.animatesSideInsets).toBe(true);
      expect(column()).toBe(16);
      expect(flattenedStyle(fill())).toMatchObject({start: 0, end: 0});
      expect(configure).not.toHaveBeenCalled();
      // A settled report equal to the start one changes nothing.
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 336, overlap: 302, settled: true},
        }),
      );
      expect(side()).toBe(0);
      // A hide's start report (an interactive drag's release, or a plain hide): the rest's padding and side inset return together.
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 0, overlap: 0, settled: false},
        }),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(34);
      expect(side()).toBe(12);
      expect(column()).toBe(16);
      expect(configure).not.toHaveBeenCalled();
      // The transcript's frame never changed for it.
      expect(transcript()).toEqual(transcriptBefore);
    } finally {
      act(() => tree?.unmount());
      configure.mockRestore();
      unregisterDock();
    }
  });

  it('restingDockInset unset or equal with the iOS native dock: the dock is not asked to animate side insets (apps without it unchanged)', () => {
    const unregisterDock = registerNativeDock();
    try {
      for (const props of [
        {dockInset: 16},
        {dockInset: 16, restingDockInset: 16},
        {},
      ]) {
        let tree: renderer.ReactTestRenderer | undefined;
        act(() => {
          tree = renderer.create(
            <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
              <ChatLayout
                id="frame"
                density="compact"
                {...props}
                composer={<Text testID="composer">c</Text>}>
                {null}
              </ChatLayout>
            </InsetsProvider>,
          );
        });
        const native = tree!.root.findAll(
          node => String(node.type) === KEYBOARD_DOCK_NAME,
        )[0]!;
        expect(native.props.animatesSideInsets).toBeUndefined();
        act(() => tree!.unmount());
      }
    } finally {
      unregisterDock();
    }
  });

  it('restingDockInset smaller than dockInset: the column pads the resting inset, the frame adds the rest under the keyboard', () => {
    expect(chatDockSides(16, 8)).toEqual({
      column: 8,
      accessory: {resting: 0, keyboard: 8},
    });
    expect(chatDockSides(16, 28)).toEqual({
      column: 16,
      accessory: {resting: 12, keyboard: 0},
    });
    expect(chatDockSides(16, -4)).toEqual({
      column: 0,
      accessory: {resting: 0, keyboard: 16},
    });
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
          <ChatLayout
            id="frame"
            density="compact"
            dockInset={16}
            restingDockInset={8}
            composer={<Text testID="composer">c</Text>}>
            {null}
          </ChatLayout>
        </InsetsProvider>,
      );
    });
    const frame = dockOf(tree!.root).parent!;
    jest
      .spyOn(
        frame.instance as {
          measureInWindow: (
            cb: (x: number, y: number, w: number, h: number) => void,
          ) => void;
        },
        'measureInWindow',
      )
      .mockImplementation(cb => cb(0, 710, 390, 90));
    expect(flattenedStyle(dockPadOf(tree!.root)).paddingHorizontal).toBe(8);
    expect(flattenedStyle(dockOf(tree!.root)).paddingHorizontal).toBe(0);
    // Without the native dock (the measured fallback) the same branch: the keyboard's overlap switches it.
    act(() => setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}));
    expect(flattenedStyle(dockOf(tree!.root)).paddingHorizontal).toBe(8);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(flattenedStyle(dockOf(tree!.root)).paddingHorizontal).toBe(0);
    act(() => tree!.unmount());
  });

  it("restingDockInset unset falls back to the density's side inset as the keyboard-up value", () => {
    let a: Astryx | undefined;
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
          <ChatLayout
            id="frame"
            density="balanced"
            restingDockInset={28}
            composer={<Text testID="composer">c</Text>}>
            {null}
          </ChatLayout>
          <Probe onValue={v => (a = v)} />
        </InsetsProvider>,
      );
    });
    const pad = a!.tokens.space.s3;
    expect(flattenedStyle(dockPadOf(tree!.root)).paddingHorizontal).toBe(pad);
    expect(flattenedStyle(dockOf(tree!.root)).paddingHorizontal).toBe(28 - pad);
    act(() => tree!.unmount());
  });

  it("restingDockInset is not applied with Android's native dock: dockInset in both states (its padding lands after the IME has moved)", () => {
    const unregisterDock = registerNativeDock();
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      act(() => {
        tree = renderer.create(
          <InsetsProvider insets={{top: 24, right: 0, bottom: 48, left: 0}}>
            <ChatLayout
              id="frame"
              density="compact"
              dockInset={16}
              restingDockInset={28}
              composer={<Text testID="composer">c</Text>}>
              {null}
            </ChatLayout>
          </InsetsProvider>,
        );
      });
      const native = () =>
        tree!.root.findAll(
          node => String(node.type) === KEYBOARD_DOCK_NAME,
        )[0]!;
      expect(flattenedStyle(dockPadOf(tree!.root)).paddingHorizontal).toBe(16);
      expect(flattenedStyle(native()).paddingHorizontal).toBe(0);
      // Android unchanged: no side switch, so nothing to animate (the prop is iOS-only).
      expect(native().props.animatesSideInsets).toBeUndefined();
      act(() =>
        setKeyboardFrameForTesting({top: 600, height: 314, duration: 0}),
      );
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 314, overlap: 314, settled: true},
        }),
      );
      expect(flattenedStyle(native()).paddingBottom).toBe(314);
      expect(flattenedStyle(native()).paddingHorizontal).toBe(0);
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      act(() =>
        native().props.onKeyboardDockChange({
          nativeEvent: {height: 0, overlap: 0, settled: false},
        }),
      );
      expect(flattenedStyle(native()).paddingHorizontal).toBe(0);
    } finally {
      act(() => tree?.unmount());
      os.restore();
      unregisterDock();
    }
  });

  it('Android: a list with keyboardDismissMode="interactive" names its transcript to the native dock (the dock hides the IME on a downward drag, focus kept); on-drag, none and no list name nothing; iOS unchanged', () => {
    const unregisterDock = registerNativeDock();
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    let tree: renderer.ReactTestRenderer | undefined;
    const layoutWith = (mode: 'interactive' | 'on-drag' | 'none' | null) => (
      <ChatLayout id="frame" composer={<Text testID="composer">c</Text>}>
        {mode === null ? null : (
          <ChatMessageList id="list" keyboardDismissMode={mode}>
            <Text key="m1">hello</Text>
          </ChatMessageList>
        )}
      </ChatLayout>
    );
    try {
      act(() => {
        tree = renderer.create(layoutWith('interactive'));
      });
      const native = () =>
        tree!.root.findAll(
          node => String(node.type) === KEYBOARD_DOCK_NAME,
        )[0]!;
      const transcriptId = native().props.transcriptNativeID as string;
      expect(transcriptId).toMatch(/^astryx-chat-transcript-/);
      // The id names the transcript's container, the list's scroll view inside it (the dock's lookup).
      const container = tree!.root.findAll(
        node =>
          node.props.nativeID === transcriptId && typeof node.type === 'string',
      );
      expect(container).toHaveLength(1);
      expect(
        container[0]!.findAll(node => node.props.id === 'list').length,
      ).toBeGreaterThan(0);
      for (const mode of ['on-drag', 'none', null] as const) {
        act(() => tree!.update(layoutWith(mode)));
        expect(native().props.transcriptNativeID).toBeUndefined();
      }
      act(() => tree!.update(layoutWith('interactive')));
      expect(native().props.transcriptNativeID).toBe(transcriptId);
    } finally {
      act(() => tree?.unmount());
      os.restore();
      unregisterDock();
    }
  });

  it("with the platform keyboard dock the dock lays over the list: the list keeps its frame, pads its content by the gap above the dock (the dock's native inset covers the composer), carries the nativeID the dock is told, and the accessory passes it to the native dock", () => {
    const unregisterDock = registerNativeDock();
    let a: Astryx | undefined;
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      act(() => {
        tree = renderer.create(
          <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
            <ChatLayout id="frame" composer={<Text testID="composer">c</Text>}>
              <ChatMessageList id="list">
                <Text key="m1">hello</Text>
              </ChatMessageList>
            </ChatLayout>
            <Probe onValue={v => (a = v)} />
          </InsetsProvider>,
        );
      });
      const root = tree!.root;
      const painted = paintedDockOf(root);
      expect(flattenedStyle(painted)).toMatchObject({
        position: 'absolute',
        bottom: 0,
        start: 0,
        end: 0,
      });
      // The native dock gets the transcript's id; the messages container carries it as its nativeID.
      const native = root.findAll(
        node => String(node.type) === KEYBOARD_DOCK_NAME,
      )[0]!;
      const id = native.props.transcriptNativeID as string;
      expect(id).toMatch(/^astryx-chat-transcript-/);
      const container = root.findAll(
        node => node.props.nativeID === id && typeof node.type === 'string',
      )[0]!;
      expect(container).toBeTruthy();
      expect(flattenedStyle(container).paddingBottom).toBe(0);
      // The list's frame ends at the window's safe bottom (the dock's resting padding covers that strip): UIKit then
      // adds no automatic bottom inset of its own, so a flick to the end and the dock's follow rest the same place.
      expect(flattenedStyle(container).marginBottom).toBe(34);
      // The list's content pads its rows' bottom (balanced: s4) + the s6 gap — a constant from the first render; the
      // composer, the inset it rests on and the keyboard are the native dock's content inset.
      const list = root.findByType(FlatList);
      const {space} = a!.tokens;
      const contentPadding = () =>
        (
          StyleSheet.flatten(list.props.contentContainerStyle) as {
            paddingBottom?: number;
          }
        ).paddingBottom;
      expect(contentPadding()).toBe(space.s4 + space.s6);
      // The keyboard changes nothing in the layout the list gets (the native dock moves its content): the frame's padding is the accessory's own.
      act(() =>
        setKeyboardFrameForTesting({top: 500, height: 300, duration: 0}),
      );
      expect(contentPadding()).toBe(space.s4 + space.s6);
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      // The native dock owns the list's bottom insets: the list passes none of its own (React Native would write them
      // over the dock's on its next prop change), nor React Native's keyboard inset adjustment.
      expect(list.props.contentInset).toBeUndefined();
      expect(list.props.scrollIndicatorInsets).toBeUndefined();
      expect(list.props.automaticallyAdjustKeyboardInsets).toBeUndefined();
      // The end-follow goes through the scroll view's own scrollToEnd (native: the padded content plus the dock's content
      // inset), never FlatList's JavaScript arithmetic, which counts neither and would park the last row under the composer.
      const nativeEnd = jest.fn();
      const flatEnd = jest.fn();
      const instance = list.instance as unknown as {
        getScrollResponder: () => unknown;
        scrollToEnd: (o: unknown) => void;
      };
      instance.getScrollResponder = () => ({scrollToEnd: nativeEnd});
      instance.scrollToEnd = flatEnd;
      const scrollToOffset = jest.fn();
      (instance as unknown as {scrollToOffset: unknown}).scrollToOffset =
        scrollToOffset;
      act(() =>
        list.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 700}},
        }),
      );
      act(() => list.props.onContentSizeChange(390, 2000));
      expect(nativeEnd).toHaveBeenCalledWith({animated: false});
      expect(flatEnd).not.toHaveBeenCalled();
      expect(scrollToOffset).not.toHaveBeenCalled();
    } finally {
      act(() => tree?.unmount());
      unregisterDock();
    }
  });

  it("with the platform keyboard dock the list's frame ends where the dock rests: above the window inset and the chrome beyond it (a router screen folds the window strip into chrome; the dock's own report is taken back out), nothing on a padded edge", () => {
    const unregisterDock = registerNativeDock();
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      const mount = (bottom: number, chromeBottom: number) =>
        act(() => {
          tree = renderer.create(
            <InsetsProvider
              insets={{top: 0, right: 0, bottom, left: 0}}
              chrome={{top: 0, right: 0, bottom: chromeBottom, left: 0}}>
              <ChatLayout
                id="frame"
                composer={<Text testID="composer">c</Text>}>
                <ChatMessageList id="list">
                  <Text key="m1">hello</Text>
                </ChatMessageList>
              </ChatLayout>
            </InsetsProvider>,
          );
        });
      const container = () =>
        tree!.root.findAll(
          node =>
            typeof node.props.nativeID === 'string' &&
            node.props.nativeID.startsWith('astryx-chat-transcript-') &&
            typeof node.type === 'string',
        )[0]!;
      // A router screen: the window's bottom reads 0 and the chrome carries the strip plus the dock's own report (100).
      mount(0, 34 + 100);
      act(() =>
        dockPadOf(tree!.root).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 100}},
        }),
      );
      expect(flattenedStyle(container()).marginBottom).toBe(34);
      act(() => tree!.unmount());
      // A screen padding its bottom edge (or no strip at all): the dock rests flush, the list reaches no strip.
      mount(0, 100);
      act(() =>
        dockPadOf(tree!.root).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 100}},
        }),
      );
      expect(flattenedStyle(container()).marginBottom).toBe(0);
    } finally {
      act(() => tree?.unmount());
      unregisterDock();
    }
  });

  it("with the platform keyboard dock the list's frame never ends inside the window's real bottom safe area: an app feeding a smaller bottom inset (a composer resting nearer the edge) keeps the dock's rest, the list ends at the measured window inset (UIKit would add the rest as its automatic inset: a scroll resting on its own at the bottom sat that much past the end the list pins)", () => {
    const unregisterDock = registerNativeDock();
    resetMeasuredWindowInsetsForTesting();
    // The platform's measured window safe area: bottom 34 (an iPhone with a home indicator).
    const platform = mockPlatform({safeArea: 'current'});
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      const mount = (bottom: number) =>
        act(() => {
          tree = renderer.create(
            <InsetsProvider insets={{top: 0, right: 0, bottom, left: 0}}>
              <ChatLayout
                id="frame"
                composer={<Text testID="composer">c</Text>}>
                <ChatMessageList id="list">
                  <Text key="m1">hello</Text>
                </ChatMessageList>
              </ChatLayout>
            </InsetsProvider>,
          );
        });
      const container = () =>
        tree!.root.findAll(
          node =>
            typeof node.props.nativeID === 'string' &&
            node.props.nativeID.startsWith('astryx-chat-transcript-') &&
            typeof node.type === 'string',
        )[0]!;
      // The Showcase thread's Messages rest: the app feeds 20 for the window's 34. The dock still rests on 20 (its padding);
      // the list's frame ends at 34, where UIKit's safe area ends, so UIKit adds no automatic bottom inset of its own.
      mount(20);
      expect(flattenedStyle(dockOf(tree!.root)).paddingBottom).toBe(20);
      expect(flattenedStyle(container()).marginBottom).toBe(34);
      act(() => tree!.unmount());
      // The window's own inset: unchanged.
      mount(34);
      expect(flattenedStyle(container()).marginBottom).toBe(34);
      act(() => tree!.unmount());
      // A zero bottom (an edge this frame does not reach): no floor.
      mount(0);
      expect(flattenedStyle(container()).marginBottom).toBe(0);
    } finally {
      act(() => tree?.unmount());
      platform.restore();
      resetMeasuredWindowInsetsForTesting();
      unregisterDock();
    }
  });

  it("with the platform keyboard dock the empty state pads itself by the dock's measured height + the gap (the dock's native inset reaches only the transcript)", () => {
    const unregisterDock = registerNativeDock();
    let a: Astryx | undefined;
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      act(() => {
        tree = renderer.create(
          <InsetsProvider insets={{top: 0, right: 0, bottom: 34, left: 0}}>
            <ChatLayout
              id="frame"
              composer={<Text testID="composer">c</Text>}
              emptyState={<Text testID="empty">start</Text>}>
              {null}
            </ChatLayout>
            <Probe onValue={v => (a = v)} />
          </InsetsProvider>,
        );
      });
      const root = tree!.root;
      const emptyContainer = hostAncestor(findByTestID(root, 'empty'), 1);
      const {space} = a!.tokens;
      expect(flattenedStyle(emptyContainer).paddingBottom).toBe(space.s6);
      // The dock measures 130 high (composer + the 34 resting inset); the messages View already ends above that inset
      // (its margin is the window's safe bottom), so the empty content clears the dock's remaining 96, plus the gap.
      act(() =>
        paintedDockOf(root).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 130}},
        }),
      );
      expect(
        flattenedStyle(hostAncestor(findByTestID(root, 'empty'), 1))
          .paddingBottom,
      ).toBe(130 - 34 + space.s6);
    } finally {
      act(() => tree?.unmount());
      unregisterDock();
    }
  });

  it('nothing announced', () => {
    renderWithTheme(<ChatLayout composer={null}>{rows(2)}</ChatLayout>);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('base props: id → testID + nativeID on the frame; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <ChatLayout id="l" composer={null}>
            {null}
          </ChatLayout>,
        ).root,
        'l',
      ).props.nativeID,
    ).toBe('l');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatLayout id="l" isHidden composer={null}>
          {null}
        </ChatLayout>,
      ).root,
      'l',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // The painted dock (the theme's body fill) is the accessory frame's parent.
    expectTwoThemes(
      <ChatLayout id="l" composer={<Text testID="composer">c</Text>}>
        {null}
      </ChatLayout>,
      root => [findByTestID(root, 'l'), paintedDockOf(root)],
      {
        // The message area's and dock's max width is a chosen layout measure per density (ChatLayout.styles.ts), not a token.
        allowEqual: ['maxWidth'],
      },
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ChatLayout id="l" composer={null}>
          {rows(1)}
        </ChatLayout>,
      );
    });
    expect(findByTestID(tree!.root, 'l')).toBeTruthy();
  });
});
