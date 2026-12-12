// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableRow. These tests check what the view tree sets (roles, section and position effects, styles), not what VoiceOver or
 * TalkBack read or what a device draws.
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
import {findAllByRole, findByTestID} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableRow} from './TableRow';
import {TABLE_ROW_CONTRACT} from './TableRow.contract';
import {examples} from './TableRow.examples';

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

const row = (cells: readonly string[], id?: string) => (
  <TableRow {...(id !== undefined ? {id} : null)}>
    {cells.map(cell => (
      <TableCell key={cell}>{cell}</TableCell>
    ))}
  </TableRow>
);

describe('TableRow', () => {
  it('a row; its cells get column positions (column dividers between them, not after the last)', () => {
    const {tree, a} = render(
      <Table dividers="columns">
        <TableBody>{row(['a', 'b', 'c'], 'p')}</TableBody>
      </Table>,
    );
    expectAccessible(findByTestID(tree.root, 'p'), {role: 'row'});
    expect(
      findAllByRole(tree.root, 'cell').map(
        cell => flattenedStyle(cell).borderEndWidth,
      ),
    ).toEqual([
      a.tokens.size.borderWidth,
      a.tokens.size.borderWidth,
      undefined,
    ]);
  });

  it('hover: pointer enter and leave wash the row only when the Table has hasHover', () => {
    const {tree, a} = render(
      <Table hasHover>
        <TableBody>{row(['a'], 'p')}</TableBody>
      </Table>,
    );
    act(() => findByTestID(tree.root, 'p').props.onPointerEnter({}));
    expect(flattenedStyle(findByTestID(tree.root, 'p')).backgroundColor).toBe(
      a.tokens.color.overlayHover,
    );
    act(() => findByTestID(tree.root, 'p').props.onPointerLeave({}));
    expect(
      flattenedStyle(findByTestID(tree.root, 'p')).backgroundColor,
    ).toBeUndefined();
  });

  it('alone (outside a section) it is a body row with core defaults', () => {
    const {tree} = render(row(['a'], 'p'));
    expect(flattenedStyle(findByTestID(tree.root, 'p')).flexDirection).toBe(
      'row',
    );
  });

  it('reads the theme: neutral and y2k differ', () => {
    expectTwoThemes(
      <Table isStriped>
        <TableBody>
          {row(['a'])}
          {row(['b'], 'p')}
          {row(['c'])}
        </TableBody>
      </Table>,
      root => [findByTestID(root, 'p')],
    );
  });

  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children is the core prop; the press and selection props are library additions', () => {
    expect(Object.keys(TABLE_ROW_CONTRACT.core)).toEqual([
      'children',
      'onPress',
      'onClick',
      'isSelected',
      'isChecked',
      'onCheckedChange',
      'accessibilityLabel',
      'accessibilityValue',
      'accessibilityHint',
    ]);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        render(
          <TableRow id="p">
            <TableCell>a</TableCell>
          </TableRow>,
        ).tree.root,
        'p',
      ).props.nativeID,
    ).toBe('p');
    const hidden = findByTestID(
      render(
        <TableRow id="p" isHidden>
          <TableCell>a</TableCell>
        </TableRow>,
      ).tree.root,
      'p',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <TableRow id="p">
        <TableCell>a</TableCell>
      </TableRow>,
    );
    act(() =>
      tree.update(
        themedElement(
          <TableRow id="p">
            <TableCell>a</TableCell>
          </TableRow>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('renders with no provider', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <TableRow id="p">
          <TableCell>a</TableCell>
        </TableRow>,
      );
    });
    expect(findByTestID(tree!.root, 'p')).toBeTruthy();
  });
});
