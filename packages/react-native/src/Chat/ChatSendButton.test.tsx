// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatSendButton. These tests check what the view tree sets (glyph, fill, names, disabled, context), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, iconTint, isIconGlyph, press} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {ChatSendButton} from './ChatSendButton';
import {CHAT_SEND_BUTTON_CONTRACT} from './ChatSendButton.contract';
import {examples} from './ChatSendButton.examples';
import {
  ChatComposerContext,
  type ChatComposerContextValue,
} from './internal/context';
import {wireColor} from '../Vector/internal/encode';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function composer(
  over: Partial<ChatComposerContextValue>,
): ChatComposerContextValue {
  return {
    value: '',
    onChange: () => undefined,
    onSubmit: () => undefined,
    onStop: undefined,
    canSend: false,
    isDisabled: false,
    isStopShown: false,
    placeholder: undefined,
    density: 'balanced',
    inputControlRef: {current: null},
    ...over,
  };
}

describe('ChatSendButton', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: size default md; xstyle web-only; glyph slots are icon names', () => {
    expect(CHAT_SEND_BUTTON_CONTRACT.core.size).toMatchObject({
      values: ['sm', 'md'],
      default: 'md',
    });
    expect(CHAT_SEND_BUTTON_CONTRACT.core.sendIcon?.kind).toBe('icon');
    expect(CHAT_SEND_BUTTON_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('send: a primary circle with arrowUp named "Send"; press calls onSend with no arguments', () => {
    let a: Astryx | undefined;
    const calls: unknown[][] = [];
    const tree = renderWithTheme(
      <>
        <ChatSendButton
          id="b"
          onSend={(...args: unknown[]) => calls.push(args)}
        />
        <Probe onValue={v => (a = v)} />
      </>,
    );
    const button = findByTestID(tree.root, 'b');
    expectAccessible(button, {
      role: 'button',
      label: 'Send',
      state: {disabled: false},
    });
    expect(tree.root.findByType(Icon).props.icon).toBe('arrowUp');
    const style = flattenedStyle(button);
    expect(style.backgroundColor).toBe(a!.tokens.color.accent);
    expect(style.borderRadius).toBe(a!.tokens.radius.full);
    expect(style.width).toBe(style.height);
    press(button);
    expect(calls).toEqual([[]]);
    expectSingleFocusable(tree.root);
  });

  it('stop: secondary with the stop glyph named "Stop"; isDisabled never disables stop', () => {
    let a: Astryx | undefined;
    const stops: number[] = [];
    const tree = renderWithTheme(
      <>
        <ChatSendButton
          id="b"
          isStopShown
          isDisabled
          onStop={() => stops.push(1)}
        />
        <Probe onValue={v => (a = v)} />
      </>,
    );
    const button = findByTestID(tree.root, 'b');
    expectAccessible(button, {label: 'Stop', state: {disabled: false}});
    expect(tree.root.findByType(Icon).props.icon).toBe('stop');
    expect(flattenedStyle(button).backgroundColor).toBe(
      a!.tokens.color.neutral,
    );
    press(button);
    expect(stops).toEqual([1]);
    const orphan = renderWithTheme(<ChatSendButton id="b" isStopShown />);
    expect(findByTestID(orphan.root, 'b').props.accessibilityState).toEqual({
      disabled: true,
    });
  });

  it('disabled send: muted fill, disabled glyph, no press, no opacity', () => {
    let a: Astryx | undefined;
    const sends: number[] = [];
    const tree = renderWithTheme(
      <>
        <ChatSendButton id="b" isDisabled onSend={() => sends.push(1)} />
        <Probe onValue={v => (a = v)} />
      </>,
    );
    const button = findByTestID(tree.root, 'b');
    expect(button.props.accessibilityState).toEqual({disabled: true});
    expect(flattenedStyle(button).backgroundColor).toBe(
      a!.tokens.color.backgroundMuted,
    );
    expect(flattenedStyle(button).opacity).toBeUndefined();
    expect(iconTint(tree.root.findAll(n => isIconGlyph(n))[0]!)).toBe(
      wireColor(a!.tokens.color.iconDisabled),
    );
    expect(
      tree.root.findAll(n => typeof n.props.onPress === 'function'),
    ).toHaveLength(0);
    expect(sends).toEqual([]);
  });

  it('reads ChatComposer context when props are omitted; props override it', () => {
    const submits: number[] = [];
    const stops: number[] = [];
    const ctx = composer({
      canSend: true,
      onSubmit: () => submits.push(1),
      onStop: () => stops.push(1),
    });
    const tree = renderWithTheme(
      <ChatComposerContext.Provider value={ctx}>
        <ChatSendButton id="b" />
      </ChatComposerContext.Provider>,
    );
    press(findByTestID(tree.root, 'b'));
    expect(submits).toEqual([1]);
    const blocked = renderWithTheme(
      <ChatComposerContext.Provider value={{...ctx, canSend: false}}>
        <ChatSendButton id="b" />
      </ChatComposerContext.Provider>,
    );
    expect(findByTestID(blocked.root, 'b').props.accessibilityState).toEqual({
      disabled: true,
    });
    const streaming = renderWithTheme(
      <ChatComposerContext.Provider value={{...ctx, isStopShown: true}}>
        <ChatSendButton id="b" />
      </ChatComposerContext.Provider>,
    );
    press(findByTestID(streaming.root, 'b'));
    expect(stops).toEqual([1]);
    const override = renderWithTheme(
      <ChatComposerContext.Provider value={{...ctx, isStopShown: true}}>
        <ChatSendButton id="b" isStopShown={false} isDisabled={false} />
      </ChatComposerContext.Provider>,
    );
    expect(findByTestID(override.root, 'b').props.accessibilityLabel).toBe(
      'Send',
    );
  });

  it('size sm is smaller than md; localized names; nothing announced', () => {
    const sm = renderWithTheme(
      <ChatSendButton id="b" size="sm" onSend={() => undefined} />,
      {strings: {chatSend: 'Envoyer'}},
    );
    const md = renderWithTheme(
      <ChatSendButton id="b" onSend={() => undefined} />,
    );
    expect(
      Number(flattenedStyle(findByTestID(sm.root, 'b')).width),
    ).toBeLessThan(Number(flattenedStyle(findByTestID(md.root, 'b')).width));
    expect(findByTestID(sm.root, 'b').props.accessibilityLabel).toBe('Envoyer');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('base props: id → testID + nativeID on the button; isHidden hides it', () => {
    expect(
      findByTestID(renderWithTheme(<ChatSendButton id="b" />).root, 'b').props
        .nativeID,
    ).toBe('b');
    const hidden = findByTestID(
      renderWithTheme(<ChatSendButton id="b" isHidden />).root,
      'b',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatSendButton id="b" onSend={() => undefined} />,
      root => [findByTestID(root, 'b')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ChatSendButton id="b" />);
    });
    expect(findByTestID(tree!.root, 'b')).toBeTruthy();
  });
});
