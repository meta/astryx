// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableFooter. These tests check what the view tree sets (roles, section and position effects, styles), not what VoiceOver or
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
import {findAllByRole, findByTestID, findByText} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Table} from './Table';
import {TableCell} from './TableCell';
import {TableFooter} from './TableFooter';
import {TableRow} from './TableRow';
import {TABLE_FOOTER_CONTRACT} from './TableFooter.contract';
import {examples} from './TableFooter.examples';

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

describe('TableFooter', () => {
  it('a row group with no rule above it (core draws none); footer rows never stripe', () => {
    const {tree} = render(
      <Table isStriped>
        <TableFooter id="p">
          {row(['a'])}
          {row(['b'])}
        </TableFooter>
      </Table>,
    );
    const section = findByTestID(tree.root, 'p');
    expectAccessible(section, {role: 'rowgroup'});
    expect(flattenedStyle(section).borderTopWidth).toBeUndefined();
    expect(
      findAllByRole(tree.root, 'row').map(
        r => flattenedStyle(r).backgroundColor,
      ),
    ).toEqual([undefined, undefined]);
    expect(
      flattenedStyle(
        findByTestID(
          render(
            <Table dividers="none">
              <TableFooter id="p">{row(['a'])}</TableFooter>
            </Table>,
          ).tree.root,
          'p',
        ),
      ).borderTopWidth,
    ).toBeUndefined();
  });

  it('footer words wrap even when body words truncate', () => {
    const {tree} = render(
      <Table textOverflow="truncate">
        <TableFooter>{row(['Total'])}</TableFooter>
      </Table>,
    );
    expect(findByText(tree.root, 'Total').props.numberOfLines).toBeUndefined();
  });

  it('reads the theme: neutral and y2k differ', () => {
    expectTwoThemes(
      <TableFooter id="p">{row(['a'])}</TableFooter>,
      root => [findByTestID(root, 'p'), findAllByRole(root, 'cell')[0]!],
      {allowEqual: ['minWidth']},
    );
  });

  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children is the one core prop', () => {
    expect(Object.keys(TABLE_FOOTER_CONTRACT.core)).toEqual(['children']);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        render(<TableFooter id="p">{row(['a'])}</TableFooter>).tree.root,
        'p',
      ).props.nativeID,
    ).toBe('p');
    const hidden = findByTestID(
      render(
        <TableFooter id="p" isHidden>
          {row(['a'])}
        </TableFooter>,
      ).tree.root,
      'p',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <TableFooter id="p">{row(['a'])}</TableFooter>,
    );
    act(() =>
      tree.update(
        themedElement(<TableFooter id="p">{row(['a'])}</TableFooter>),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('renders with no provider', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TableFooter id="p">{row(['a'])}</TableFooter>);
    });
    expect(findByTestID(tree!.root, 'p')).toBeTruthy();
  });
});
