// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Grid. These tests check what the view tree sets (cell widths, gaps, alignment), not what a device lays out or what
 * VoiceOver or TalkBack read.
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import {act, type ReactTestInstance} from 'react-test-renderer';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {
  expectBaseProps,
  expectLayoutOnly,
  hostChildren,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Text} from '../Text/Text';
import {autoColumns, Grid} from './Grid';
import {GRID_CONTRACT} from './Grid.contract';
import {examples} from './Grid.examples';
import {GridSpan} from './GridSpan';

const flat = (node: ReactTestInstance) =>
  (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
const tracksOf = (root: ReactTestInstance) =>
  hostChildren(root)[0] as ReactTestInstance;
const cellsOf = (root: ReactTestInstance) => hostChildren(tracksOf(root));
const items = (n: number) =>
  Array.from({length: n}, (_, index) => (
    <Text key={index}>{`Item ${index + 1}`}</Text>
  ));

describe('Grid', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: columns is the numeric arm (type override); size props are web-only', () => {
    expect(GRID_CONTRACT.core.columns?.kind).toBe('number');
    expect(GRID_CONTRACT.typeOverrides).toEqual(['columns']);
    expect(GRID_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['width', 'height', 'maxWidth', 'minHeight']),
    );
  });

  it('lays out a wrapping row of equal cells, one per child; one column when columns is unset', () => {
    const {host} = render(
      <Grid id="x" columns={3}>
        {items(5)}
      </Grid>,
    );
    expect(flat(tracksOf(host()))).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'stretch',
    });
    const cells = cellsOf(host());
    expect(cells).toHaveLength(5);
    for (const cell of cells) {
      expect(flat(cell).width).toBe(`${(1 / 3) * 100}%`);
    }
    expect(
      flat(
        cellsOf(
          render(<Grid id="x">{items(2)}</Grid>).host(),
        )[0] as ReactTestInstance,
      ).width,
    ).toBe('100%');
  });

  it('gap reads the space tokens: half a column gap of padding per cell inside a row pulled out by half a gap', () => {
    const {host, a} = render(
      <Grid id="x" columns={2} gap={4}>
        {items(2)}
      </Grid>,
    );
    const gap = a.tokens.space.s4;
    expect(flat(tracksOf(host()))).toMatchObject({
      rowGap: gap,
      marginHorizontal: -gap / 2,
    });
    expect(
      flat(cellsOf(host())[0] as ReactTestInstance).paddingHorizontal,
    ).toBe(gap / 2);
  });

  it('rowGap and columnGap override gap on their axis', () => {
    const {host, a} = render(
      <Grid id="x" columns={2} gap={4} rowGap={1} columnGap={6}>
        {items(2)}
      </Grid>,
    );
    expect(flat(tracksOf(host()))).toMatchObject({
      rowGap: a.tokens.space.s1,
      marginHorizontal: -a.tokens.space.s6 / 2,
    });
  });

  it('rowHeight fixes each row track; a GridSpan with rows takes that many tracks and the gaps between them', () => {
    const {host, a} = render(
      <Grid id="x" columns={2} rowGap={2} rowHeight={40}>
        <GridSpan rows={3}>
          <Text>Tall</Text>
        </GridSpan>
        <Text>Short</Text>
      </Grid>,
    );
    const [tall, short] = cellsOf(host()) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(flat(short).height).toBe(40);
    expect(flat(tall).height).toBe(3 * 40 + 2 * a.tokens.space.s2);
  });

  it('a GridSpan widens its cell to that many columns, clamped to the grid', () => {
    const {host} = render(
      <Grid id="x" columns={4}>
        <GridSpan columns={3}>
          <Text>Wide</Text>
        </GridSpan>
        <GridSpan columns={9}>
          <Text>Clamped</Text>
        </GridSpan>
      </Grid>,
    );
    const [wide, clamped] = cellsOf(host()) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(flat(wide).width).toBe('75%');
    expect(flat(clamped).width).toBe('100%');
  });

  it('align places items vertically in their cells and justify horizontally (logical start/end)', () => {
    const cell = (props: Partial<React.ComponentProps<typeof Grid>>) =>
      flat(
        cellsOf(
          render(
            <Grid id="x" columns={2} {...props}>
              {items(2)}
            </Grid>,
          ).host(),
        )[0] as ReactTestInstance,
      );
    expect(cell({}).alignItems).toBe('stretch');
    expect(cell({}).justifyContent).toBeUndefined();
    expect(cell({align: 'center'}).justifyContent).toBe('center');
    expect(cell({align: 'end'}).justifyContent).toBe('flex-end');
    expect(cell({align: 'start'}).justifyContent).toBe('flex-start');
    expect(cell({justify: 'end'}).alignItems).toBe('flex-end');
    expect(cell({justify: 'center'}).alignItems).toBe('center');
    expect(cell({justify: 'start'}).alignItems).toBe('flex-start');
  });

  it('renders words as body Text', () => {
    expect(
      findByText(render(<Grid id="x">Item</Grid>).tree.root, 'Item').type,
    ).toBe('Text');
  });

  it('base props: id → testID + nativeID on the container; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => <Grid {...base}>{child}</Grid>);
  });

  it('accessibility: layout only; items stay separate elements in reading order', () => {
    expectLayoutOnly(
      <Grid id="x" columns={2}>
        {items(3)}
      </Grid>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <Grid columns={2}>{items(2)}</Grid>,
      <Grid columns={3}>{items(3)}</Grid>,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Grid id="x" columns={2} gap={4}>
        {items(2)}
      </Grid>,
      root => [tracksOf(findByTestID(root, 'x'))],
    );
    expectRendersWithoutProvider(
      <Grid id="x" columns={2} gap={2}>
        {items(2)}
      </Grid>,
    );
  });
});

describe('Grid auto-fit columns (demo-board gap)', () => {
  it('autoColumns: as many tracks of minWidth as fit, at most max; fit drops tracks beyond the items', () => {
    expect(autoColumns(320, 8, {minWidth: 140}, 10)).toBe(2);
    expect(autoColumns(1000, 8, {minWidth: 140}, 10)).toBe(6);
    expect(autoColumns(1000, 8, {minWidth: 140, max: 4}, 10)).toBe(4);
    expect(autoColumns(1000, 8, {minWidth: 140, repeat: 'fit'}, 3)).toBe(3);
    expect(autoColumns(100, 8, {minWidth: 140}, 3)).toBe(1);
  });

  it('columns={{minWidth, max}} renders: the measured width sets the track count, capped at max', () => {
    const {host} = render(
      <Grid id="x" columns={{minWidth: 140, max: 4}}>
        {items(8)}
      </Grid>,
    );
    act(() => {
      host().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 320, height: 100}},
      });
    });
    expect(flat(cellsOf(host())[0] as ReactTestInstance).width).toBe('50%');
    act(() => {
      host().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 1000, height: 100}},
      });
    });
    expect(flat(cellsOf(host())[0] as ReactTestInstance).width).toBe('25%');
  });
});
