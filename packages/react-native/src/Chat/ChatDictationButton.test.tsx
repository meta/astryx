// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatDictationButton. These tests check what the view tree sets (unsupported form, name, hint, disabled), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {ChatDictationButton} from './ChatDictationButton';
import {CHAT_DICTATION_BUTTON_CONTRACT} from './ChatDictationButton.contract';
import {examples} from './ChatDictationButton.examples';

describe('ChatDictationButton', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: dictation is web-only (no speech runtime); isHiddenWhenUnsupported defaults to true', () => {
    expect(Object.keys(CHAT_DICTATION_BUTTON_CONTRACT.core)).toEqual([
      'size',
      'isHiddenWhenUnsupported',
      'label',
    ]);
    expect(CHAT_DICTATION_BUTTON_CONTRACT.webOnly).toEqual([
      'dictation',
      'xstyle',
    ]);
    expect(
      CHAT_DICTATION_BUTTON_CONTRACT.core.isHiddenWhenUnsupported?.default,
    ).toBe(true);
  });

  it('renders nothing by default (core hides itself when unsupported)', () => {
    expect(renderWithTheme(<ChatDictationButton id="d" />).toJSON()).toBeNull();
  });

  it('kept visible: a disabled microphone named "Start dictation" with the unavailable hint; presses do nothing', () => {
    const tree = renderWithTheme(
      <ChatDictationButton id="d" isHiddenWhenUnsupported={false} />,
    );
    const button = findByTestID(tree.root, 'd');
    expectAccessible(button, {
      role: 'button',
      label: 'Start dictation',
      hint: 'Dictation is not available',
      state: {disabled: true},
    });
    expect(tree.root.findByType(Icon).props.icon).toBe('microphone');
    expect(button.props.onPress).toBeUndefined();
    expect(flattenedStyle(button).opacity).toBeUndefined();
  });

  it('label overrides the name; strings are localized; nothing announced', () => {
    const tree = renderWithTheme(
      <ChatDictationButton
        id="d"
        isHiddenWhenUnsupported={false}
        label="Dictate"
      />,
      {strings: {chatDictationUnavailable: 'Indisponible'}},
    );
    expectAccessible(findByTestID(tree.root, 'd'), {
      label: 'Dictate',
      hint: 'Indisponible',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('size sm is smaller than md', () => {
    const sm = renderWithTheme(
      <ChatDictationButton id="d" size="sm" isHiddenWhenUnsupported={false} />,
    );
    const md = renderWithTheme(
      <ChatDictationButton id="d" isHiddenWhenUnsupported={false} />,
    );
    expect(
      Number(flattenedStyle(findByTestID(sm.root, 'd')).width),
    ).toBeLessThan(Number(flattenedStyle(findByTestID(md.root, 'd')).width));
  });

  it('base props: id → testID + nativeID on the button; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <ChatDictationButton id="d" isHiddenWhenUnsupported={false} />,
        ).root,
        'd',
      ).props.nativeID,
    ).toBe('d');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatDictationButton id="d" isHidden isHiddenWhenUnsupported={false} />,
      ).root,
      'd',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatDictationButton id="d" isHiddenWhenUnsupported={false} />,
      root => [findByTestID(root, 'd')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ChatDictationButton id="d" isHiddenWhenUnsupported={false} />,
      );
    });
    expect(findByTestID(tree!.root, 'd')).toBeTruthy();
  });
});
