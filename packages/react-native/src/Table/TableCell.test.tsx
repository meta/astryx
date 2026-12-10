// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableCell. These tests check what the view tree sets (roles, section and position effects, styles), not what VoiceOver or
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
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableRow} from './TableRow';
import {TABLE_CELL_CONTRACT} from './TableCell.contract';
import {examples} from './TableCell.examples';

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

describe('TableCell', () => {
  it('a cell: words in the density’s body style; other content reads the words through SurroundingText', () => {
    const {tree, a} = render(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell id="p">Alice</TableCell>
            <TableCell>
              <Ink id="ink" />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expectAccessible(findByTestID(tree.root, 'p'), {role: 'cell'});
    expect(flattenedStyle(findByText(tree.root, 'Alice'))).toMatchObject({
      color: a.tokens.color.textPrimary,
      fontSize: a.tokens.font.body.size,
    });
    expect(findByTestID(tree.root, 'ink').props.children).toBe(
      String(a.tokens.color.textPrimary),
    );
  });

  it('padding follows density; children-mode cells share the row', () => {
    const {tree, a} = render(
      <Table density="spacious">
        <TableBody>
          <TableRow>
            <TableCell id="p">x</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'p'))).toMatchObject({
      paddingVertical: a.tokens.space.s3,
      paddingHorizontal: a.tokens.space.s4,
      flexGrow: 1,
    });
  });

  it('a number shows as words', () => {
    const {tree} = render(<TableCell>{42 as unknown as string}</TableCell>);
    expect(findByText(tree.root, '42')).toBeTruthy();
  });

  it('reads the theme: neutral and y2k differ', () => {
    expectTwoThemes(
      <TableCell id="p">Alice</TableCell>,
      root => [findByTestID(root, 'p'), findByText(root, 'Alice')],
      {allowEqual: ['minWidth']},
    );
  });

  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children is the core prop; align is the library addition', () => {
    expect(Object.keys(TABLE_CELL_CONTRACT.core)).toEqual([
      'children',
      'align',
    ]);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(render(<TableCell id="p">a</TableCell>).tree.root, 'p').props
        .nativeID,
    ).toBe('p');
    const hidden = findByTestID(
      render(
        <TableCell id="p" isHidden>
          a
        </TableCell>,
      ).tree.root,
      'p',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<TableCell id="p">a</TableCell>);
    act(() => tree.update(themedElement(<TableCell id="p">a</TableCell>)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('renders with no provider', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TableCell id="p">a</TableCell>);
    });
    expect(findByTestID(tree!.root, 'p')).toBeTruthy();
  });
});
