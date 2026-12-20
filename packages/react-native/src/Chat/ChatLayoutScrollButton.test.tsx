// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatLayoutScrollButton. These tests check what the view tree sets (button kind, name, visibility), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, press} from '../../test/tree';
import {Button} from '../Button/Button';
import {IconButton} from '../IconButton/IconButton';
import {ChatLayoutScrollButton} from './ChatLayoutScrollButton';
import {CHAT_LAYOUT_SCROLL_BUTTON_CONTRACT} from './ChatLayoutScrollButton.contract';
import {examples} from './ChatLayoutScrollButton.examples';

describe('ChatLayoutScrollButton', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: isVisible and onClick required, label optional', () => {
    expect(CHAT_LAYOUT_SCROLL_BUTTON_CONTRACT.core).toMatchObject({
      isVisible: {required: true},
      onClick: {required: true, kind: 'fn'},
      label: {required: false},
    });
  });

  it('without a label: an arrow IconButton named by the catalog; a press calls onClick with no arguments', () => {
    const calls: unknown[][] = [];
    const tree = renderWithTheme(
      <ChatLayoutScrollButton
        isVisible
        onClick={(...args: unknown[]) => calls.push(args)}
      />,
      {strings: {chatScrollToLatest: 'Aller en bas'}},
    );
    expect(tree.root.findByType(IconButton).props).toMatchObject({
      icon: 'chevronDown',
      label: 'Aller en bas',
      variant: 'ghost',
      size: 'md',
    });
    const button = findAllByRole(tree.root, 'button')[0]!;
    expectAccessible(button, {role: 'button', label: 'Aller en bas'});
    press(button);
    expect(calls).toEqual([[]]);
  });

  it('not visible: the button stays mounted for the fade but takes no keyboard focus; visible, it does', () => {
    // A host the Android keyboard stops on: a press target that is focusable (a Pressable is unless told otherwise) or
    // accessible (Android makes an accessible view focusable).
    const keyboardStops = (tree: renderer.ReactTestRenderer) =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onResponderRelease === 'function' &&
          (node.props.focusable !== false || node.props.accessible === true),
      );
    for (const label of [undefined, 'New messages']) {
      const tree = renderWithTheme(
        <ChatLayoutScrollButton
          isVisible={false}
          {...(label !== undefined ? {label} : null)}
          onClick={() => undefined}
        />,
      );
      expect(findAllByRole(tree.root, 'button')).toHaveLength(1);
      expect(keyboardStops(tree)).toHaveLength(0);
      act(() =>
        tree.update(
          themedElement(
            <ChatLayoutScrollButton
              isVisible
              {...(label !== undefined ? {label} : null)}
              onClick={() => undefined}
            />,
          ),
        ),
      );
      expect(keyboardStops(tree)).toHaveLength(1);
    }
  });

  it('with a label: a Button showing it', () => {
    const tree = renderWithTheme(
      <ChatLayoutScrollButton
        isVisible
        label="New messages"
        onClick={() => undefined}
      />,
    );
    expect(tree.root.findByType(Button).props).toMatchObject({
      label: 'New messages',
      icon: 'chevronDown',
      variant: 'ghost',
      size: 'md',
    });
    expect(tree.root.findAllByType(IconButton)).toHaveLength(0);
  });

  it('not visible: takes no touches and leaves the accessibility tree', () => {
    const tree = renderWithTheme(
      <ChatLayoutScrollButton
        id="s"
        isVisible={false}
        onClick={() => undefined}
      />,
    );
    const frame = findByTestID(tree.root, 's');
    expect(frame.props.pointerEvents).toBe('none');
    expect(frame.props.accessibilityElementsHidden).toBe(true);
    expect(frame.props.importantForAccessibility).toBe('no-hide-descendants');
    const shown = findByTestID(
      renderWithTheme(
        <ChatLayoutScrollButton id="s" isVisible onClick={() => undefined} />,
      ).root,
      's',
    );
    expect(shown.props.accessibilityElementsHidden).toBe(false);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('base props: id → testID + nativeID on the frame; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <ChatLayoutScrollButton id="s" isVisible onClick={() => undefined} />,
        ).root,
        's',
      ).props.nativeID,
    ).toBe('s');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatLayoutScrollButton
          id="s"
          isHidden
          isVisible
          onClick={() => undefined}
        />,
      ).root,
      's',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatLayoutScrollButton isVisible onClick={() => undefined} />,
      root => [findAllByRole(root, 'button')[0]!],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ChatLayoutScrollButton id="s" isVisible onClick={() => undefined} />,
      );
    });
    expect(findByTestID(tree!.root, 's')).toBeTruthy();
  });
});
