// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableHeaderCell. These tests check what the view tree sets (roles, section and position effects, styles), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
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
import {findByTestID, findByText} from '../../test/tree';
import {useSurroundingText} from '../internal/surroundingText';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Table} from './Table';
import {TableHeader} from './TableHeader';
import {TableHeaderCell} from './TableHeaderCell';
import {TableRow} from './TableRow';
import {TABLE_HEADER_CELL_CONTRACT} from './TableHeaderCell.contract';
import {examples} from './TableHeaderCell.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, a: a as Astryx};
}

function Ink({id}: {id: string}) {
  const {color} = useSurroundingText();
  return <RNText testID={id}>{String(color)}</RNText>;
}

describe('TableHeaderCell', () => {
  it('a column header: semibold words in textSecondary, always one line', () => {
    const {tree, a} = render(
      <Table textOverflow="wrap">
        <TableHeader>
          <TableRow>
            <TableHeaderCell id="p">Name</TableHeaderCell>
          </TableRow>
        </TableHeader>
      </Table>,
    );
    expectAccessible(findByTestID(tree.root, 'p'), {
      role: 'heading',
      label: 'Name',
      accessible: true,
    });
    const words = findByText(tree.root, 'Name');
    expect(flattenedStyle(words).color).toBe(a.tokens.color.textSecondary);
    expect(flattenedStyle(words).fontWeight).toBe(
      a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.semibold)
        .fontWeight,
    );
    expect(words.props.numberOfLines).toBe(1);
  });

  it('other content reads the header words through SurroundingText', () => {
    const {tree, a} = render(
      <TableHeaderCell>
        <Ink id="ink" />
      </TableHeaderCell>,
    );
    expect(findByTestID(tree.root, 'ink').props.children).toBe(
      String(a.tokens.color.textSecondary),
    );
  });

  it('header cells stay centred whatever the body verticalAlign', () => {
    const {tree} = render(
      <Table verticalAlign="top">
        <TableHeader>
          <TableRow>
            <TableHeaderCell id="p">Name</TableHeaderCell>
          </TableRow>
        </TableHeader>
      </Table>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'p')).justifyContent).toBe(
      'center',
    );
  });

  it('reads the theme: neutral and y2k differ', () => {
    expectTwoThemes(
      <TableHeaderCell id="p">Name</TableHeaderCell>,
      root => [findByTestID(root, 'p'), findByText(root, 'Name')],
      {allowEqual: ['minWidth']},
    );
  });

  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children is the core prop; width, align, sortKey and filter are library additions', () => {
    expect(Object.keys(TABLE_HEADER_CELL_CONTRACT.core)).toEqual([
      'children',
      'width',
      'align',
      'sortKey',
      'filter',
    ]);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        render(<TableHeaderCell id="p">a</TableHeaderCell>).tree.root,
        'p',
      ).props.nativeID,
    ).toBe('p');
    const hidden = findByTestID(
      render(
        <TableHeaderCell id="p" isHidden>
          a
        </TableHeaderCell>,
      ).tree.root,
      'p',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<TableHeaderCell id="p">a</TableHeaderCell>);
    act(() =>
      tree.update(themedElement(<TableHeaderCell id="p">a</TableHeaderCell>)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('renders with no provider', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TableHeaderCell id="p">a</TableHeaderCell>);
    });
    expect(findByTestID(tree!.root, 'p')).toBeTruthy();
  });
});
