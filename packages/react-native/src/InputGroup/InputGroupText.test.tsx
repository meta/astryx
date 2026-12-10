// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InputGroupText. These tests check what the view tree sets (fill, words, edge dividers), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, iconTint, isIconGlyph} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {TextInput} from '../TextInput/TextInput';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {InputGroup} from './InputGroup';
import {InputGroupText} from './InputGroupText';
import {INPUT_GROUP_TEXT_CONTRACT} from './InputGroupText.contract';
import {examples} from './InputGroupText.examples';
import {wireColor} from '../Vector/internal/encode';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

const input = <TextInput label="Amount" value="" onChange={() => undefined} />;

describe('InputGroupText', () => {
  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children only (a content slot); web styling props absent', () => {
    expect(Object.keys(INPUT_GROUP_TEXT_CONTRACT.core)).toEqual(['children']);
    expect(INPUT_GROUP_TEXT_CONTRACT.webOnly).toEqual([
      'xstyle',
      'className',
      'style',
      'ref',
    ]);
  });

  it('a muted box with secondary words; plain strings are wrapped in a themed Text', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <InputGroupText id="x">$</InputGroupText>
        <Probe onValue={value => (a = value)} />
      </>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'x')).backgroundColor).toBe(
      a!.tokens.color.backgroundMuted,
    );
    expect(flattenedStyle(findByText(tree.root, '$')).color).toBe(
      a!.tokens.color.textSecondary,
    );
  });

  it('inside a group: a divider on the side facing the input (logical edges); disabled words dim', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <InputGroup label="Price" isDisabled>
          <InputGroupText id="lead">$</InputGroupText>
          {input}
          <InputGroupText id="trail">USD</InputGroupText>
        </InputGroup>
        <Probe onValue={value => (a = value)} />
      </>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'lead')).borderEndWidth).toBe(
      a!.tokens.size.borderWidth,
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'trail')).borderStartWidth,
    ).toBe(a!.tokens.size.borderWidth);
    expect(
      flattenedStyle(findByTestID(tree.root, 'lead')).borderLeftWidth,
    ).toBeUndefined();
    expect(flattenedStyle(findByText(tree.root, 'USD')).color).toBe(
      a!.tokens.color.textDisabled,
    );
  });

  it('an Icon child takes the addon colour and stays decorative', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <InputGroupText>
          <Icon icon="search" />
        </InputGroupText>
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const image = tree.root.findAll(node => isIconGlyph(node))[0]!;
    expect(iconTint(image)).toBe(wireColor(a!.tokens.color.textSecondary));
    expect(image.props.accessibilityElementsHidden).toBe(true);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<InputGroupText id="x">$</InputGroupText>).root,
        'x',
      ).props.nativeID,
    ).toBe('x');
    const hidden = findByTestID(
      renderWithTheme(
        <InputGroupText id="x" isHidden>
          $
        </InputGroupText>,
      ).root,
      'x',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('the words are read as text; nothing is announced', () => {
    const tree = renderWithTheme(<InputGroupText>https://</InputGroupText>);
    expect(
      findByText(tree.root, 'https://').props.accessibilityElementsHidden,
    ).toBeUndefined();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<InputGroupText id="x">$</InputGroupText>, root => [
      findByTestID(root, 'x'),
      findByText(root, '$'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<InputGroupText id="x">$</InputGroupText>);
    });
    expect(findByTestID(tree!.root, 'x')).toBeTruthy();
  });
});
