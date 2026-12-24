// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableHeader. These tests check what the view tree sets (roles, section and position effects, styles), not what VoiceOver or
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
import {TableCell} from './TableCell';
import {TableHeader} from './TableHeader';
import {TableHeaderCell} from './TableHeaderCell';
import {TableRow} from './TableRow';
import {TABLE_HEADER_CONTRACT} from './TableHeader.contract';
import {examples} from './TableHeader.examples';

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

describe('TableHeader', () => {
  it('a row group with no fill of its own (core paints none); its row has a divider under it unless dividers is none', () => {
    const {tree, a} = render(
      <Table>
        <TableHeader id="p">
          <TableRow>
            <TableHeaderCell>Name</TableHeaderCell>
          </TableRow>
        </TableHeader>
      </Table>,
    );
    const section = findByTestID(tree.root, 'p');
    expectAccessible(section, {role: 'rowgroup'});
    expect(flattenedStyle(section).backgroundColor).toBeUndefined();
    expect(
      flattenedStyle(findAllByRole(tree.root, 'row')[0]!).borderBottomWidth,
    ).toBe(a.tokens.size.borderWidth);
    const none = render(
      <Table dividers="none">
        <TableHeader>
          <TableRow>
            <TableHeaderCell>Name</TableHeaderCell>
          </TableRow>
        </TableHeader>
      </Table>,
    ).tree;
    expect(
      flattenedStyle(findAllByRole(none.root, 'row')[0]!).borderBottomWidth,
    ).toBeUndefined();
  });

  it('header rows never stripe or hover', () => {
    const {tree} = render(
      <Table isStriped hasHover>
        <TableHeader>
          {row(['a'])}
          {row(['b'])}
        </TableHeader>
      </Table>,
    );
    expect(
      findAllByRole(tree.root, 'row').map(
        r => flattenedStyle(r).backgroundColor,
      ),
    ).toEqual([undefined, undefined]);
    expect(
      findAllByRole(tree.root, 'row')[0]!.props.onPointerEnter,
    ).toBeUndefined();
  });

  it('reads the theme: neutral and y2k differ', () => {
    expectTwoThemes(<TableHeader id="p">{row(['a'])}</TableHeader>, root => [
      findByTestID(root, 'p'),
      findAllByRole(root, 'row')[0]!,
    ]);
  });

  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children is the one core prop', () => {
    expect(Object.keys(TABLE_HEADER_CONTRACT.core)).toEqual(['children']);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        render(<TableHeader id="p">{row(['a'])}</TableHeader>).tree.root,
        'p',
      ).props.nativeID,
    ).toBe('p');
    const hidden = findByTestID(
      render(
        <TableHeader id="p" isHidden>
          {row(['a'])}
        </TableHeader>,
      ).tree.root,
      'p',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <TableHeader id="p">{row(['a'])}</TableHeader>,
    );
    act(() =>
      tree.update(
        themedElement(<TableHeader id="p">{row(['a'])}</TableHeader>),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('renders with no provider', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TableHeader id="p">{row(['a'])}</TableHeader>);
    });
    expect(findByTestID(tree!.root, 'p')).toBeTruthy();
  });
});
