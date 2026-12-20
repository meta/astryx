// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * VisuallyHidden. These tests check what the view sets (element, text, layout, hiding), not what VoiceOver or
 * TalkBack read; reading order on a device is an integrator wave gate.
 */
import React from 'react';
import {Platform, Pressable, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {accessibilityOf, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, textContent} from '../../test/tree';
import {GroupSample} from './internal/samples';
import {VisuallyHidden} from './VisuallyHidden';
import {VISUALLY_HIDDEN_CONTRACT} from './VisuallyHidden.contract';
import {examples} from './VisuallyHidden.examples';

const hiddenText = (root: ReactTestInstance) => findByTestID(root, 'vh');

describe('VisuallyHidden', () => {
  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children, plus the isHeading library addition; `as` is web-only', () => {
    expect(Object.keys(VISUALLY_HIDDEN_CONTRACT.core)).toEqual([
      'children',
      'isHeading',
    ]);
    expect(VISUALLY_HIDDEN_CONTRACT.divergesFromUpstream).toEqual([
      'isHeading',
    ]);
    expect(VISUALLY_HIDDEN_CONTRACT.webOnly).toEqual(['as']);
  });

  it('isHeading: the hidden Text itself carries the heading trait (no nested Heading, which iOS would drop)', () => {
    const tree = renderWithTheme(
      <VisuallyHidden id="vh" isHeading>
        Scan QR Code
      </VisuallyHidden>,
    );
    const node = hiddenText(tree.root);
    expect(node.type).toBe('Text');
    expect(node.props.accessibilityRole).toBe('header');
    expect(node.props.accessible).toBe(true);
    expect(textContent(node)).toBe('Scan QR Code');
    expect(focusableNodes(tree.root)).toEqual([node]);
    const plain = renderWithTheme(
      <VisuallyHidden id="vh">Filters</VisuallyHidden>,
    );
    expect(hiddenText(plain.root).props.accessibilityRole).toBeUndefined();
  });

  it('is one accessibility element whose name is its words, never hidden and never relabelled', () => {
    const tree = renderWithTheme(
      <VisuallyHidden id="vh">Filters</VisuallyHidden>,
    );
    const node = hiddenText(tree.root);
    expect(node.type).toBe('Text');
    expect(textContent(node)).toBe('Filters');
    const a11y = accessibilityOf(node);
    expect(a11y.accessible).toBe(true);
    expect(a11y.label).toBeUndefined();
    expect(node.props.accessibilityElementsHidden).toBeUndefined();
    expect(node.props.importantForAccessibility).toBeUndefined();
    expect(focusableNodes(tree.root)).toEqual([node]);
  });

  it('Android 9+: a TalkBack stop, never a keyboard stop (an `accessible` Text is focusable there, so Tab and the arrow keys would stop on the invisible words)', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(28);
    try {
      const tree = renderWithTheme(
        <VisuallyHidden id="vh">Carousel</VisuallyHidden>,
      );
      const node = hiddenText(tree.root);
      expect(node.props.accessible).toBe(false);
      expect(node.props.screenReaderFocusable).toBe(true);
      const hidden = renderWithTheme(
        <VisuallyHidden id="vh" isHidden>
          Carousel
        </VisuallyHidden>,
      );
      expect(hiddenText(hidden.root).props.accessible).toBe(false);
      expect(
        hiddenText(hidden.root).props.screenReaderFocusable,
      ).toBeUndefined();
    } finally {
      version.mockRestore();
      os.restore();
    }
  });

  it('preservation, Android 8.1 and older: the words stay `accessible` (there is no screenReaderFocusable there)', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(27);
    try {
      const node = hiddenText(
        renderWithTheme(<VisuallyHidden id="vh">Carousel</VisuallyHidden>).root,
      );
      expect(node.props.accessible).toBe(true);
      expect(node.props.screenReaderFocusable).toBeUndefined();
    } finally {
      version.mockRestore();
      os.restore();
    }
  });

  it('iOS: one accessibility element (`accessible`), with no Android-only prop', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'ios');
    try {
      const node = hiddenText(
        renderWithTheme(<VisuallyHidden id="vh">Carousel</VisuallyHidden>).root,
      );
      expect(node.props.accessible).toBe(true);
      expect(node.props.screenReaderFocusable).toBeUndefined();
    } finally {
      os.restore();
    }
  });

  it('takes no space and paints nothing: absolute 1 × 1 clip with transparent text, no negative margin (it would push the frame off screen at a corner)', () => {
    const tree = renderWithTheme(
      <VisuallyHidden id="vh">Filters</VisuallyHidden>,
    );
    expect(flattenedStyle(hiddenText(tree.root))).toEqual({
      position: 'absolute',
      width: 1,
      height: 1,
      overflow: 'hidden',
      color: 'transparent',
    });
  });

  it('inline Text children stay inside the one element', () => {
    const tree = renderWithTheme(
      <VisuallyHidden id="vh">
        Sorted by <Text>date</Text>, newest first
      </VisuallyHidden>,
    );
    expect(focusableNodes(tree.root)).toHaveLength(1);
    expect(textContent(hiddenText(tree.root))).toBe(
      'Sorted by date, newest first',
    );
  });

  describe('X5: naming a group', () => {
    function Group() {
      return (
        <View accessible={false} testID="group">
          <VisuallyHidden id="vh">Filters</VisuallyHidden>
          <Pressable
            accessible
            accessibilityRole="button"
            testID="open"
            onPress={() => undefined}>
            <Text>Open</Text>
          </Pressable>
          <Pressable
            accessible
            accessibilityRole="button"
            testID="mine"
            onPress={() => undefined}>
            <Text>Mine</Text>
          </Pressable>
        </View>
      );
    }

    it('the group name is read first, as its own element, and the items stay separate elements', () => {
      const tree = renderWithTheme(<Group />);
      const order = focusableNodes(tree.root).map(
        node => node.props.testID as string,
      );
      expect(order).toEqual(['vh', 'open', 'mine']);
    });

    it('the container is not an element and carries no label (no half-merge)', () => {
      const tree = renderWithTheme(<Group />);
      const group = findByTestID(tree.root, 'group');
      expect(group.props.accessible).toBe(false);
      expect(accessibilityOf(group).label).toBeUndefined();
    });

    it('the doc-site sample follows the same pattern', () => {
      const tree = renderWithTheme(
        <GroupSample
          testID="sample"
          name={<VisuallyHidden id="vh">Filters</VisuallyHidden>}
          items={['A', 'B']}
        />,
      );
      const sample = findByTestID(tree.root, 'sample');
      expect(sample.props.accessible).toBe(false);
      expect(accessibilityOf(sample).label).toBeUndefined();
      expect(focusableNodes(tree.root).map(node => textContent(node))).toEqual([
        'Filters',
        'A',
        'B',
      ]);
    });
  });

  it('id → testID + nativeID; isHidden removes it from layout and from the accessibility tree', () => {
    const tree = renderWithTheme(
      <VisuallyHidden id="vh" isHidden>
        Filters
      </VisuallyHidden>,
    );
    const node = hiddenText(tree.root);
    expect(node.props.nativeID).toBe('vh');
    expect(flattenedStyle(node).display).toBe('none');
    expect(node.props.accessibilityElementsHidden).toBe(true);
    expect(node.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(focusableNodes(tree.root)).toHaveLength(0);
    act(() =>
      tree.update(
        themedElement(<VisuallyHidden id="vh">Filters</VisuallyHidden>),
      ),
    );
    expect(focusableNodes(tree.root)).toHaveLength(1);
  });

  it('announces nothing at mount or when its words change (not a live region; useAnnounceOnChange does that)', () => {
    const tree = renderWithTheme(<VisuallyHidden>3 results</VisuallyHidden>);
    act(() =>
      tree.update(themedElement(<VisuallyHidden>4 results</VisuallyHidden>)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('two themes: the hidden element is theme-independent by design; the sample around it reads the theme; renders with no provider', () => {
    const neutral = renderWithTheme(
      <VisuallyHidden id="vh">x</VisuallyHidden>,
      {theme: 'neutral'},
    );
    const y2k = renderWithTheme(<VisuallyHidden id="vh">x</VisuallyHidden>, {
      theme: 'y2k',
      mode: 'dark',
    });
    expect(flattenedStyle(hiddenText(neutral.root))).toEqual(
      flattenedStyle(hiddenText(y2k.root)),
    );
    expectTwoThemes(
      <GroupSample
        name={<VisuallyHidden>Filters</VisuallyHidden>}
        items={['A']}
      />,
      root => [findByTestID(root, 'group-item-A')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<VisuallyHidden id="vh">bare</VisuallyHidden>);
    });
    expect(textContent(hiddenText(tree!.root))).toBe('bare');
  });
});
