// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ButtonGroup. These tests check what the view tree sets (the surface, dividers, the contexts members read,
 * accessibility properties), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {IconButton} from '../IconButton/IconButton';
import {ButtonElevationOwnerContext} from '../Button/internal/group';
import {usePosition} from '../internal/composition';
import {SlotSizeContext} from '../internal/size';
import {useParentStack} from '../Stack/internal/StackFrame';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {ButtonGroup} from './ButtonGroup';
import {BUTTON_GROUP_CONTRACT} from './ButtonGroup.contract';
import {examples} from './ButtonGroup.examples';
import {connectedCorners, useButtonGroup} from './internal/context';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

/** A member that prints what the group gives it. */
function Member({id}: {id: string}) {
  const position = usePosition();
  const group = useButtonGroup();
  const size = React.useContext(SlotSizeContext);
  const ownsElevation = React.useContext(ButtonElevationOwnerContext);
  const stack = useParentStack();
  return (
    <RNText testID={id}>
      {JSON.stringify({
        position,
        group,
        size,
        ownsElevation,
        flow: stack?.flow,
      })}
    </RNText>
  );
}
const read = (root: renderer.ReactTestInstance, id: string) =>
  JSON.parse(String(findByTestID(root, id).props.children));

function render(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'g'), a: a as Astryx};
}

// Core's seam is the later member's leading border (`borderStart` in a row, `borderTop` in a column): each member draws
// its own, so these are the members' host views (named by their labels), never a separate divider view.
const seams = (root: renderer.ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.accessibilityLabel === 'string' &&
      (flattenedStyle(node).borderStartWidth !== undefined ||
        flattenedStyle(node).borderTopWidth !== undefined),
    {deep: true},
  );
const dividerViews = (root: renderer.ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityLabel === undefined &&
      flattenedStyle(node).alignSelf === 'stretch' &&
      (flattenedStyle(node).borderStartWidth !== undefined ||
        flattenedStyle(node).borderTopWidth !== undefined),
    {deep: true},
  );

describe('ButtonGroup', () => {
  beforeEach(() =>
    jest.spyOn(console, 'warn').mockImplementation(() => undefined),
  );
  afterEach(() => (console.warn as jest.Mock).mockRestore());

  it('renders every example and state under both modes and themes', () => {
    // Collected here rather than read from mock.calls: renderEveryExample clears mock history after each render.
    const warnings: unknown[][] = [];
    (console.warn as jest.Mock).mockImplementation((...args: unknown[]) => {
      warnings.push(args);
    });
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
    expect(warnings).toEqual([]);
  });

  it('contract defaults: horizontal, md, enabled, no elevation', () => {
    const core = BUTTON_GROUP_CONTRACT.core;
    expect([
      core.orientation?.default,
      core.size?.default,
      core.isDisabled?.default,
      core.elevation?.default,
    ]).toEqual(['horizontal', 'md', false, 'none']);
    expect(core.label?.required).toBe(true);
  });

  it('members get position, group, default size, elevation ownership and a row through context (no cloning)', () => {
    const {tree} = render(
      <ButtonGroup id="g" label="Edit">
        <Member id="a" />
        <Member id="b" />
        <Member id="c" />
      </ButtonGroup>,
    );
    expect(read(tree.root, 'a')).toEqual({
      position: {index: 0, count: 3},
      group: {
        orientation: 'horizontal',
        isDisabled: false,
        join: 'corners',
        isMemberPressScaled: false,
        seam: {
          width: 1,
          color: expect.anything(),
          solidColor: expect.anything(),
        },
      },
      size: 'md',
      ownsElevation: true,
      flow: 'row',
    });
    expect(read(tree.root, 'c').position).toEqual({index: 2, count: 3});
    const vertical = render(
      <ButtonGroup
        id="g"
        label="Edit"
        orientation="vertical"
        size="sm"
        isDisabled>
        <Member id="a" />
      </ButtonGroup>,
    );
    expect(read(vertical.tree.root, 'a')).toMatchObject({
      group: {orientation: 'vertical', isDisabled: true},
      size: 'sm',
      flow: 'column',
    });
  });

  it('one surface: clipped outer corners, a seam on each later member, row or column', () => {
    const {root, a} = render(
      <ButtonGroup id="g" label="Edit">
        <Button label="Copy" />
        <Button label="Cut" />
        <Button label="Paste" />
      </ButtonGroup>,
    );
    const surface = root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).overflow === 'hidden' &&
        flattenedStyle(node).flexDirection !== undefined,
      {deep: true},
    )[0]!;
    expect(flattenedStyle(surface)).toMatchObject({
      flexDirection: 'row',
      borderRadius: a.tokens.radius.element,
    });
    expect(seams(root).map(node => node.props.accessibilityLabel)).toEqual([
      'Cut',
      'Paste',
    ]);
    expect(flattenedStyle(seams(root)[0]!)).toMatchObject({
      borderStartWidth: a.tokens.size.borderWidth,
      borderStartColor: a.border(),
    });
    expect(dividerViews(root)).toHaveLength(0);
  });

  it('a member keeps its own size: the seam is as tall as its member, not the row (no divider stretched past a shorter icon button)', () => {
    const {root, a} = render(
      <ButtonGroup id="g" label="Zoom" size="sm">
        <IconButton label="Zoom out" icon="chevronLeft" />
        <IconButton label="Fit" icon="search" size="lg" />
        <IconButton label="Zoom in" icon="chevronRight" />
      </ButtonGroup>,
    );
    const member = (label: string) =>
      root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === label,
        {deep: true},
      )[0]!;
    const height = (label: string) =>
      Number(
        flattenedStyle(member(label)).height ??
          flattenedStyle(member(label)).minHeight,
      );
    expect(height('Fit')).toBeGreaterThan(height('Zoom out'));
    expect(height('Zoom in')).toBe(height('Zoom out'));
    // Fit and Zoom in draw the seams on their own leading edge; nothing else in the row draws one.
    expect(seams(root).map(node => node.props.accessibilityLabel)).toEqual([
      'Fit',
      'Zoom in',
    ]);
    expect(flattenedStyle(member('Zoom in'))).toMatchObject({
      borderStartWidth: a.tokens.size.borderWidth,
      borderStartColor: a.border(),
    });
    expect(dividerViews(root)).toHaveLength(0);
    // A column draws the seam on the top edge.
    const column = render(
      <ButtonGroup id="g" label="Edit" orientation="vertical">
        <Button label="Copy" />
        <Button label="Cut" />
      </ButtonGroup>,
    );
    expect(
      flattenedStyle(
        column.root.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.accessibilityLabel === 'Cut',
          {deep: true},
        )[0]!,
      ),
    ).toMatchObject({borderTopWidth: a.tokens.size.borderWidth});
  });

  it('web parity: the seam before a primary or destructive member is onAccent (core groupStyles.onSolid*)', () => {
    const {root, a} = render(
      <ButtonGroup id="g" label="Edit">
        <Button label="Copy" />
        <Button label="Save" variant="primary" />
        <Button label="Cut" />
      </ButtonGroup>,
    );
    expect(
      seams(root).map(node => flattenedStyle(node).borderStartColor),
    ).toEqual([a.tokens.color.onAccent, a.border()]);
  });

  it('example audit A1: members of a vertical group stretch to the widest member (one straight trailing edge, as core)', () => {
    const vertical = renderWithTheme(
      <ButtonGroup label="Edit" orientation="vertical">
        <Button label="Copy" />
        <Button label="Cut" />
      </ButtonGroup>,
    );
    const cut = vertical.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel === 'Cut',
    )[0]!;
    expect(flattenedStyle(cut).alignSelf).toBe('stretch');
    const row = renderWithTheme(
      <ButtonGroup label="Edit">
        <Button label="Copy" />
        <Button label="Cut" />
      </ButtonGroup>,
    );
    const rowCut = row.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel === 'Cut',
    )[0]!;
    expect(flattenedStyle(rowCut).alignSelf).not.toBe('stretch');
  });

  it('elevation: one group shadow; member buttons drop their own', () => {
    const {root, a} = render(
      <ButtonGroup id="g" label="Edit" elevation="med">
        <Button id="b" label="Copy" elevation="high" />
      </ButtonGroup>,
    );
    expect(flattenedStyle(root).boxShadow).toEqual(a.tokens.shadow.med);
    expect(flattenedStyle(findByTestID(root, 'b')).boxShadow).toBeUndefined();
  });

  it('connectedCorners squares shared corners only', () => {
    expect(connectedCorners(null, 'horizontal')).toEqual({});
    expect(connectedCorners({index: 0, count: 1}, 'horizontal')).toEqual({});
    expect(connectedCorners({index: 0, count: 3}, 'horizontal')).toEqual({
      borderTopEndRadius: 0,
      borderBottomEndRadius: 0,
    });
    expect(connectedCorners({index: 1, count: 3}, 'horizontal')).toEqual({
      borderTopStartRadius: 0,
      borderBottomStartRadius: 0,
      borderTopEndRadius: 0,
      borderBottomEndRadius: 0,
    });
    expect(connectedCorners({index: 2, count: 3}, 'vertical')).toEqual({
      borderTopStartRadius: 0,
      borderTopEndRadius: 0,
    });
  });

  it('warns once in development for a member that is not a button', () => {
    render(
      <ButtonGroup id="g" label="Edit">
        <RNText>Stray</RNText>
      </ButtonGroup>,
    );
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('ButtonGroup: the children slot holds'),
    );
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      render(
        <ButtonGroup id="g" label="x">
          <Button label="A" />
        </ButtonGroup>,
      ).root.props.nativeID,
    ).toBe('g');
    const hidden = render(
      <ButtonGroup id="g" label="x" isHidden>
        <Button label="A" />
      </ButtonGroup>,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility (X5): the root is no element (on iOS a group container named by the label); the name is read first, members stay separate', () => {
    const {tree, root} = render(
      <ButtonGroup id="g" label="Clipboard">
        <Button label="Copy" />
        <Button label="Paste" />
      </ButtonGroup>,
    );
    expect(root.props.accessible).toBe(false);
    expect(root.props).toMatchObject({
      role: 'group',
      accessibilityLabel: 'Clipboard',
    });
    const order = focusableNodes(tree.root).map(
      node => node.props.accessibilityLabel ?? node.props.children,
    );
    expect(order).toEqual(['Clipboard', 'Copy', 'Paste']);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <ButtonGroup label="x">
        <Button label="A" />
      </ButtonGroup>,
    );
    act(() =>
      tree.update(
        themedElement(
          <ButtonGroup label="y" isDisabled>
            <Button label="A" />
          </ButtonGroup>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ButtonGroup id="g" label="x">
        <Button label="A" />
        <Button label="B" />
      </ButtonGroup>,
      root => {
        const group = findByTestID(root, 'g');
        return group
          .findAll(
            node =>
              typeof node.type === 'string' &&
              ((flattenedStyle(node).overflow === 'hidden' &&
                flattenedStyle(node).flexDirection !== undefined) ||
                flattenedStyle(node).alignSelf === 'stretch'),
            {deep: true},
          )
          .slice(0, 2);
      },
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ButtonGroup id="g" label="x">
          <Button label="A" />
        </ButtonGroup>,
      );
    });
    expect(findByTestID(tree!.root, 'g')).toBeTruthy();
  });
});
