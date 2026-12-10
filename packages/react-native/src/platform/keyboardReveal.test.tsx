// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Scroll-to-reveal above the software keyboard (platform/keyboardReveal) and its use by the anchored pickers
 * (Selector/internal/picker): a scroll owner scrolls by the computed shift (jumping under Reduce Motion) only while a
 * docked keyboard is up; an open Typeahead panel asks its scroll owner to reveal the field plus the panel's natural
 * height, and measures its field again after the scroll. Render-model facts with host stubs; what UIKit and Android do
 * with the offset is the simulator's.
 */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {changeText, findByTestID} from '../../test/tree';
import {LayerProvider} from '../Layer/LayerProvider';
import {peopleSource} from '../Typeahead/internal/samples';
import {Typeahead} from '../Typeahead/Typeahead';
import {
  NO_KEYBOARD,
  setKeyboardFrameForTesting,
  useKeyboardFrame,
} from './keyboard';
import {
  RevealScrollerProvider,
  useRevealScroller,
  type RevealScroller,
  type RevealScrollerOwner,
} from './keyboardReveal';

jest.useFakeTimers();

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
});

const scrollTo = jest.fn();
/** Every host view measures as a full 400 × 800 window and can scroll. */
const createNodeMock = () => ({
  measureInWindow: (
    callback: (x: number, y: number, w: number, h: number) => void,
  ) => callback(0, 0, 400, 800),
  scrollTo,
});

function mount(node: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(themedElement(node), {createNodeMock});
  });
  mounted.push(tree);
  return tree;
}

describe('useRevealScroller', () => {
  let owner!: RevealScrollerOwner;
  function Owner({topInset = 0}: {topInset?: number}) {
    owner = useRevealScroller({topInset});
    useKeyboardFrame();
    // A bare host element stands in for the scroll view: the node stub measures and scrolls.
    return React.createElement('RCTFakeScrollView', owner.scrollProps);
  }
  beforeEach(() => scrollTo.mockClear());

  it('scrolls by the shift past the current offset while the keyboard is up, and resolves after it settles', async () => {
    mount(<Owner topInset={100} />);
    act(() =>
      owner.scrollProps.onScroll({
        nativeEvent: {contentOffset: {x: 0, y: 50}},
      } as never),
    );
    act(() =>
      setKeyboardFrameForTesting({top: 500, height: 300, duration: 250}),
    );
    const result = owner.scroller.reveal(
      {x: 0, y: 600, width: 400, height: 40},
      200,
    );
    expect(scrollTo).toHaveBeenCalledWith({y: 50 + 348, animated: true});
    jest.runAllTimers();
    await expect(result).resolves.toBe(true);
  });

  it('scrolls a list (FlatList, SectionList) through the ScrollView under it', async () => {
    const inner = {
      measureInWindow: (
        callback: (x: number, y: number, w: number, h: number) => void,
      ) => callback(0, 0, 400, 800),
      scrollTo: jest.fn(),
    };
    class FakeList extends React.Component<object> {
      getNativeScrollRef() {
        return inner;
      }
      override render() {
        return null;
      }
    }
    let listOwner!: RevealScrollerOwner;
    function ListOwner() {
      listOwner = useRevealScroller();
      useKeyboardFrame();
      return React.createElement(FakeList, listOwner.scrollProps as object);
    }
    mount(<ListOwner />);
    act(() =>
      setKeyboardFrameForTesting({top: 500, height: 300, duration: 250}),
    );
    const result = listOwner.scroller.reveal(
      {x: 0, y: 600, width: 400, height: 40},
      100,
    );
    expect(inner.scrollTo).toHaveBeenCalledWith({y: 248, animated: true});
    jest.runAllTimers();
    await expect(result).resolves.toBe(true);
  });

  it('does nothing without a keyboard when the field already fits the scroll view', async () => {
    mount(<Owner />);
    const result = owner.scroller.reveal(
      {x: 0, y: 100, width: 400, height: 40},
      200,
    );
    jest.runAllTimers();
    await expect(result).resolves.toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('anchored picker with the keyboard up', () => {
  it('an open Typeahead panel asks its scroll owner to reveal the field plus the panel height', () => {
    const reveal = jest.fn<
      Promise<boolean>,
      Parameters<RevealScroller['reveal']>
    >(() => Promise.resolve(false));
    const scroller: RevealScroller = {reveal};
    function Keyboard() {
      useKeyboardFrame();
      return null;
    }
    const tree = mount(
      <LayerProvider>
        <Keyboard />
        <RevealScrollerProvider value={scroller}>
          <View>
            <Typeahead
              id="t"
              label="Owner"
              searchSource={peopleSource}
              value={null}
              onChange={() => undefined}
              debounceMs={0}
            />
          </View>
        </RevealScrollerProvider>
      </LayerProvider>,
    );
    act(() =>
      setKeyboardFrameForTesting({top: 500, height: 300, duration: 250}),
    );
    // The field's wrapper (the picker's anchor) measures 16, 600 in the window.
    const anchor = tree.root.find(
      node =>
        node.props.collapsable === false &&
        typeof node.props.onLayout === 'function' &&
        typeof node.props.onTouchStart === 'function',
    );
    (
      anchor.instance as {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      }
    ).measureInWindow = cb => cb(16, 600, 368, 40);
    const input = findByTestID(tree.root, 't');
    act(() => input.props.onFocus({nativeEvent: {}}));
    changeText(input, 'a');
    act(() => {
      jest.runAllTimers();
    });
    act(() =>
      anchor.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 368, height: 40}},
      }),
    );
    const panel = tree.root.findAll(
      node =>
        (node.props.accessibilityRole ?? node.props.role) === 'list' &&
        typeof node.props.onLayout === 'function',
    )[0]!;
    act(() =>
      panel.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 368, height: 240}},
      }),
    );
    expect(reveal).toHaveBeenCalled();
    const [rect, below] = reveal.mock.calls[reveal.mock.calls.length - 1]!;
    expect(rect).toEqual({x: 16, y: 600, width: 368, height: 40});
    expect(below).toBeGreaterThan(240);
  });
});
