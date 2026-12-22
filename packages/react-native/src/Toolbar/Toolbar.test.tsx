// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Toolbar. These tests check what the view tree sets (layout, styles, accessibility properties, slot sizes), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {Button} from '../Button/Button';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {tokensFor} from '../theme/internal/state';
import {Toolbar, type ToolbarProps} from './Toolbar';
import {TOOLBAR_CONTRACT} from './Toolbar.contract';
import {TOOLBAR_DIVIDER_WIDTH} from './Toolbar.styles';
import {examples} from './Toolbar.examples';

// The tokens a phone resolves (the iOS platform layer under Jest's default platform), not the theme's base side.
const light = tokensFor(neutralTheme, 'light', null, 390);
const mounted: ReactTestRenderer[] = [];
function track(tree: ReactTestRenderer): ReactTestRenderer {
  mounted.push(tree);
  return tree;
}
const mount = (node: React.ReactElement) => track(renderWithTheme(node));
function bareRender(node: React.ReactElement): void {
  let bare!: ReactTestRenderer;
  act(() => {
    bare = renderer.create(node);
  });
  expect(bare.toJSON()).not.toBeNull();
  act(() => bare.unmount());
}
const cleanup = () => {
  jest.restoreAllMocks();
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
};
const element = (props: Partial<ToolbarProps> = {}) => (
  <Toolbar
    id="t"
    label="Table actions"
    startContent={<Button id="back" label="Back" />}
    endContent={[
      <Button key="save" id="save" label="Save" variant="primary" />,
    ]}
    {...props}
  />
);

describe('Toolbar', () => {
  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults (md, gap 1, transparent); variant is Section’s closed set; orientation and xstyle web-only', () => {
    const core = TOOLBAR_CONTRACT.core;
    expect([
      core.size?.default,
      core.gap?.default,
      core.variant?.default,
    ]).toEqual(['md', 1, 'transparent']);
    expect(core.variant?.values).toEqual(['section', 'transparent', 'muted']);
    expect(TOOLBAR_CONTRACT.webOnly).toEqual(['orientation', 'xstyle']);
    expect(TOOLBAR_CONTRACT.typeOverrides).toEqual(['variant']);
  });

  it('X5: the row is not an element and has no label; its name is read first; members stay their own elements', () => {
    const tree = mount(element());
    const root = findByTestID(tree.root, 't');
    expect(root.props.accessible).toBe(false);
    expect(root.props.accessibilityLabel).toBeUndefined();
    const elements = root.findAll(
      node => typeof node.type === 'string' && node.props.accessible === true,
    );
    expect(
      elements.map(
        node =>
          node.props.accessibilityLabel ??
          findByText(node, 'Table actions').children.join(''),
      ),
    ).toEqual(['Table actions', 'Back', 'Save']);
  });

  it('members take the toolbar size by default (SlotSizeContext); an explicit size still wins', () => {
    const small = mount(element({size: 'sm'}));
    expect(flattenedStyle(findByTestID(small.root, 'back'))).toMatchObject({
      minHeight: light.size.elementSm,
    });
    const own = mount(
      element({
        size: 'sm',
        startContent: <Button id="back" label="Back" size="lg" />,
      }),
    );
    expect(flattenedStyle(findByTestID(own.root, 'back'))).toMatchObject({
      minHeight: light.size.elementLg,
    });
  });

  it('size sets the minimum height; variant paints Section’s backgrounds; dividers are logical-edge borders', () => {
    const tree = mount(
      element({size: 'lg', variant: 'muted', dividers: ['top', 'end']}),
    );
    expect(flattenedStyle(findByTestID(tree.root, 't'))).toMatchObject({
      minHeight: light.size.elementLg + 2 * light.space.s2,
      paddingHorizontal: light.space.s4,
      paddingVertical: light.space.s2,
      backgroundColor: light.color.backgroundMuted,
      borderTopWidth: TOOLBAR_DIVIDER_WIDTH,
      borderEndWidth: TOOLBAR_DIVIDER_WIDTH,
      borderTopColor: light.color.border,
      borderEndColor: light.color.border,
    });
    expect(
      flattenedStyle(
        findByTestID(mount(element({variant: 'section'})).root, 't'),
      ),
    ).toMatchObject({backgroundColor: light.color.backgroundSurface});
    expect(
      flattenedStyle(findByTestID(mount(element()).root, 't')).backgroundColor,
    ).toBeUndefined();
  });

  it('gap spaces members within a slot; centerContent splits start and end equally around the center', () => {
    const tree = mount(
      element({gap: 3, centerContent: <Button id="mid" label="Draft" />}),
    );
    const slot = (name: string) => findByTestID(tree.root, `t-${name}`);
    expect(flattenedStyle(slot('start'))).toMatchObject({
      gap: light.space.s3,
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
      width: 0,
    });
    expect(flattenedStyle(slot('end'))).toMatchObject({
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
      width: 0,
      justifyContent: 'flex-end',
    });
    expect(flattenedStyle(slot('center'))).toMatchObject({
      flexShrink: 0,
      justifyContent: 'center',
    });
  });

  it('large text (AX1 and up): start and end slots wrap onto their own lines, members too; never with centerContent', () => {
    const node = (
      <Toolbar
        id="tb"
        label="Actions"
        startContent={<Button label="One" />}
        endContent={<Button label="Two" />}
      />
    );
    const at = (textScale: number, toolbar: React.ReactElement = node) =>
      track(renderWithTheme(toolbar, {textScale}));
    expect(
      flattenedStyle(findByTestID(at(1).root, 'tb')).flexWrap,
    ).toBeUndefined();
    const large = at(1.65).root;
    expect(flattenedStyle(findByTestID(large, 'tb')).flexWrap).toBe('wrap');
    expect(flattenedStyle(findByTestID(large, 'tb-start'))).toMatchObject({
      flexWrap: 'wrap',
      flexShrink: 0,
    });
    expect(flattenedStyle(findByTestID(large, 'tb-end'))).toMatchObject({
      flexWrap: 'wrap',
      flexGrow: 1,
      justifyContent: 'flex-end',
    });
    const centered = at(
      1.65,
      <Toolbar
        id="tb"
        label="Actions"
        startContent={<Button label="One" />}
        centerContent={<Button label="Mid" />}
        endContent={<Button label="Two" />}
      />,
    ).root;
    expect(
      flattenedStyle(findByTestID(centered, 'tb')).flexWrap,
    ).toBeUndefined();
  });

  it('base props on the row; isHidden hides it; no announcement', () => {
    const tree = mount(element({isHidden: true}));
    expect(findByTestID(tree.root, 't').props.nativeID).toBe('t');
    expect(flattenedStyle(findByTestID(tree.root, 't'))).toMatchObject({
      display: 'none',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(
      element({variant: 'section', dividers: ['bottom']}),
      root => [findByTestID(root, 't')],
    );
    bareRender(element());
  });
});
