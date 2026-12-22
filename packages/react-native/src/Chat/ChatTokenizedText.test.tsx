// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatTokenizedText. These tests check what the view tree sets (segments, chips, label, colours), not what VoiceOver
 * or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID} from '../../test/tree';
import {Badge} from '../Badge/Badge';
import {SurroundingText} from '../internal/surroundingText';
import {ChatTokenizedText} from './ChatTokenizedText';
import {CHAT_TOKENIZED_TEXT_CONTRACT} from './ChatTokenizedText.contract';
import {examples} from './ChatTokenizedText.examples';
import {splitTokens} from './internal/tokens';

const at = {value: '@a', label: '@Alpha', variant: 'blue' as const};

describe('ChatTokenizedText', () => {
  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children (string) and tokens; xstyle web-only', () => {
    expect(Object.keys(CHAT_TOKENIZED_TEXT_CONTRACT.core)).toEqual([
      'children',
      'tokens',
    ]);
    expect(CHAT_TOKENIZED_TEXT_CONTRACT.core.children?.kind).toBe('string');
    expect(CHAT_TOKENIZED_TEXT_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('splitTokens: literal matches, longest value wins, empty values ignored, unmatched text kept exactly', () => {
    expect(
      splitTokens('hi @a and @ab!', [
        at,
        {value: '@ab', label: 'AB'},
        {value: '', label: 'none'},
      ]),
    ).toEqual([
      {kind: 'text', text: 'hi '},
      {kind: 'token', token: at},
      {kind: 'text', text: ' and '},
      {kind: 'token', token: {value: '@ab', label: 'AB'}},
      {kind: 'text', text: '!'},
    ]);
    expect(splitTokens('a.b*c', [{value: '.', label: 'dot'}])).toEqual([
      {kind: 'text', text: 'a'},
      {kind: 'token', token: {value: '.', label: 'dot'}},
      {kind: 'text', text: 'b*c'},
    ]);
    expect(splitTokens('plain', undefined)).toEqual([
      {kind: 'text', text: 'plain'},
    ]);
    expect(splitTokens('', [at])).toEqual([{kind: 'text', text: ''}]);
  });

  it('replaces each match with an inline Badge in its variant; one text run', () => {
    const tree = renderWithTheme(
      <ChatTokenizedText id="t" tokens={[at]}>
        {'ask @a now @a'}
      </ChatTokenizedText>,
    );
    const badges = tree.root.findAllByType(Badge);
    expect(badges.map(b => [b.props.label, b.props.variant])).toEqual([
      ['@Alpha', 'blue'],
      ['@Alpha', 'blue'],
    ]);
    expect(findByTestID(tree.root, 't').type).toBe('Text');
    expect(
      tree.root.findAllByType(Text).filter(n => n.props.testID === 't').length,
    ).toBe(1);
  });

  it('accessibility: the label reads the token labels in place of their values; no label without tokens', () => {
    const tree = renderWithTheme(
      <ChatTokenizedText id="t" tokens={[at]}>
        {'ask @a now'}
      </ChatTokenizedText>,
    );
    expect(findByTestID(tree.root, 't').props.accessibilityLabel).toBe(
      'ask @Alpha now',
    );
    const plain = renderWithTheme(
      <ChatTokenizedText id="t">{'just words'}</ChatTokenizedText>,
    );
    expect(
      findByTestID(plain.root, 't').props.accessibilityLabel,
    ).toBeUndefined();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('takes the surrounding owner colour (a bubble foreground)', () => {
    const tree = renderWithTheme(
      <SurroundingText color="#123456">
        <ChatTokenizedText id="t">words</ChatTokenizedText>
      </SurroundingText>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 't')).color).toBe('#123456');
  });

  it('base props: id → testID + nativeID on the text; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<ChatTokenizedText id="t">x</ChatTokenizedText>).root,
        't',
      ).props.nativeID,
    ).toBe('t');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatTokenizedText id="t" isHidden>
          x
        </ChatTokenizedText>,
      ).root,
      't',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatTokenizedText id="t">words</ChatTokenizedText>,
      root => [findByTestID(root, 't')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ChatTokenizedText id="t" tokens={[at]}>
          {'@a'}
        </ChatTokenizedText>,
      );
    });
    expect(findByTestID(tree!.root, 't')).toBeTruthy();
  });
});
