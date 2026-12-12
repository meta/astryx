// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposerTokenElement. These tests check what the view tree sets (chip words, colour, base props), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {Badge} from '../Badge/Badge';
import {ChatComposerTokenElement} from './ChatComposerTokenElement';
import {CHAT_COMPOSER_TOKEN_ELEMENT_CONTRACT} from './ChatComposerTokenElement.contract';
import {examples} from './ChatComposerTokenElement.examples';

describe('ChatComposerTokenElement', () => {
  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: one required token (the portable badge config); nothing web-only', () => {
    expect(Object.keys(CHAT_COMPOSER_TOKEN_ELEMENT_CONTRACT.core)).toEqual([
      'token',
    ]);
    expect(CHAT_COMPOSER_TOKEN_ELEMENT_CONTRACT.core.token?.required).toBe(
      true,
    );
    expect(CHAT_COMPOSER_TOKEN_ELEMENT_CONTRACT.webOnly).toEqual([]);
  });

  it('draws a Badge with the label, variant and icon; an omitted variant is neutral', () => {
    const tree = renderWithTheme(
      <ChatComposerTokenElement
        token={{value: '@a', label: '@astryx', variant: 'blue', icon: 'search'}}
      />,
    );
    const badge = tree.root.findByType(Badge);
    expect(badge.props).toMatchObject({
      label: '@astryx',
      variant: 'blue',
      icon: 'search',
    });
    expect(findByText(tree.root, '@astryx')).toBeTruthy();
    const plain = renderWithTheme(
      <ChatComposerTokenElement token={{value: '#t', label: '#t'}} />,
    );
    expect(plain.root.findByType(Badge).props.variant).toBe('neutral');
  });

  it('the same variant paints the same fill as a Badge (one look for tokens everywhere)', () => {
    const chip = renderWithTheme(
      <ChatComposerTokenElement
        id="c"
        token={{value: '@a', label: '@a', variant: 'green'}}
      />,
    );
    const badge = renderWithTheme(<Badge id="b" label="@a" variant="green" />);
    expect(flattenedStyle(findByTestID(chip.root, 'c')).backgroundColor).toBe(
      flattenedStyle(findByTestID(badge.root, 'b')).backgroundColor,
    );
  });

  it('accessibility: one text element named by the label; nothing announced', () => {
    const tree = renderWithTheme(
      <ChatComposerTokenElement
        id="c"
        token={{value: '@a', label: '@astryx'}}
      />,
    );
    expectAccessible(findByTestID(tree.root, 'c'), {
      role: 'text',
      label: '@astryx',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('base props: id → testID + nativeID on the chip; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <ChatComposerTokenElement id="c" token={{value: 'a', label: 'a'}} />,
        ).root,
        'c',
      ).props.nativeID,
    ).toBe('c');
    const hidden = findByTestID(
      renderWithTheme(
        <ChatComposerTokenElement
          id="c"
          isHidden
          token={{value: 'a', label: 'a'}}
        />,
      ).root,
      'c',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // The chip is a Badge: its `radius.full` pill is the same large number in every theme.
    expectTwoThemes(
      <ChatComposerTokenElement
        id="c"
        token={{value: 'a', label: 'a', variant: 'blue'}}
      />,
      root => [findByTestID(root, 'c')],
      {allowEqual: ['borderRadius']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ChatComposerTokenElement id="c" token={{value: 'a', label: 'a'}} />,
      );
    });
    expect(findByTestID(tree!.root, 'c')).toBeTruthy();
  });
});
