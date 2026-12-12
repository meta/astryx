// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableBody. These tests check what the view tree sets (roles, section and position effects, styles), not what VoiceOver or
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
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableRow} from './TableRow';
import {TABLE_BODY_CONTRACT} from './TableBody.contract';
import {examples} from './TableBody.examples';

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

describe('TableBody', () => {
  it('a row group whose rows divide, stripe the even-numbered ones and hover', () => {
    const {tree, a} = render(
      <Table isStriped hasHover>
        <TableBody id="p">
          {row(['a'])}
          {row(['b'])}
          {row(['c'])}
        </TableBody>
      </Table>,
    );
    expectAccessible(findByTestID(tree.root, 'p'), {role: 'rowgroup'});
    const rows = findAllByRole(tree.root, 'row');
    expect(rows.map(r => flattenedStyle(r).borderBottomWidth)).toEqual([
      a.tokens.size.borderWidth,
      a.tokens.size.borderWidth,
      undefined,
    ]);
    expect(rows.map(r => flattenedStyle(r).backgroundColor)).toEqual([
      undefined,
      a.tokens.color.backgroundMuted,
      undefined,
    ]);
    expect(typeof rows[0]!.props.onPointerEnter).toBe('function');
  });

  it('body cells follow verticalAlign and textOverflow', () => {
    const {tree} = render(
      <Table verticalAlign="bottom" textOverflow="truncate">
        <TableBody>{row(['a'])}</TableBody>
      </Table>,
    );
    expect(
      flattenedStyle(findAllByRole(tree.root, 'cell')[0]!).justifyContent,
    ).toBe('flex-end');
    expect(findByText(tree.root, 'a').props.numberOfLines).toBe(1);
  });

  it('reads the theme: neutral and y2k differ', () => {
    expectTwoThemes(
      <Table isStriped>
        <TableBody id="p">
          {row(['a'])}
          {row(['b'])}
        </TableBody>
      </Table>,
      root => findAllByRole(root, 'row'),
    );
  });

  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children is the one core prop', () => {
    expect(Object.keys(TABLE_BODY_CONTRACT.core)).toEqual(['children']);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        render(<TableBody id="p">{row(['a'])}</TableBody>).tree.root,
        'p',
      ).props.nativeID,
    ).toBe('p');
    const hidden = findByTestID(
      render(
        <TableBody id="p" isHidden>
          {row(['a'])}
        </TableBody>,
      ).tree.root,
      'p',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<TableBody id="p">{row(['a'])}</TableBody>);
    act(() =>
      tree.update(themedElement(<TableBody id="p">{row(['a'])}</TableBody>)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('renders with no provider', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TableBody id="p">{row(['a'])}</TableBody>);
    });
    expect(findByTestID(tree!.root, 'p')).toBeTruthy();
  });
});
