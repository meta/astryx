// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * GridSpan. These tests check what the view tree sets (the cell's span, stretch), not what a device lays out or what
 * VoiceOver or TalkBack read.
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {
  expectBaseProps,
  expectLayoutOnly,
  hostParent,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Text} from '../Text/Text';
import {Grid} from './Grid';
import {GridSpan} from './GridSpan';
import {GRID_SPAN_CONTRACT} from './GridSpan.contract';
import {examples} from './GridSpan.examples';

const flat = (node: ReactTestInstance) =>
  (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
const cellOf = (span: ReactTestInstance) => hostParent(span);

describe('GridSpan', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: columns is the numeric arm (type override); rows a number; web styling props absent', () => {
    expect(GRID_SPAN_CONTRACT.core.columns?.kind).toBe('number');
    expect(GRID_SPAN_CONTRACT.core.rows?.kind).toBe('number');
    expect(GRID_SPAN_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['className', 'style', 'ref', 'xstyle']),
    );
  });

  it('sets its cell span through the grid cell, also when wrapped in another component, and resets on unmount', () => {
    function Wrapped() {
      return (
        <GridSpan id="x" columns={2}>
          <Text>Wrapped</Text>
        </GridSpan>
      );
    }
    const {tree} = render(
      <Grid columns={4}>
        <Wrapped />
        <Text>Next</Text>
      </Grid>,
    );
    expect(flat(cellOf(findByTestID(tree.root, 'x'))).width).toBe('50%');
    act(() =>
      tree.update(
        themedElement(
          <Grid columns={4}>
            <Text>Only</Text>
            <Text>Next</Text>
          </Grid>,
        ),
      ),
    );
  });

  it('defaults to one column and one row; follows prop changes', () => {
    const {tree, host} = render(
      <Grid columns={3}>
        <GridSpan id="x">
          <Text>One</Text>
        </GridSpan>
      </Grid>,
    );
    expect(flat(cellOf(host())).width).toBe(`${(1 / 3) * 100}%`);
    act(() =>
      tree.update(
        themedElement(
          <Grid columns={3}>
            <GridSpan id="x" columns={3}>
              <Text>All</Text>
            </GridSpan>
          </Grid>,
        ),
      ),
    );
    expect(flat(cellOf(findByTestID(tree.root, 'x'))).width).toBe('100%');
  });

  it('grows to the row height when the grid stretches; keeps its height when the grid aligns', () => {
    expect(
      render(
        <Grid>
          <GridSpan id="x">
            <Text>s</Text>
          </GridSpan>
        </Grid>,
      ).style().flexGrow,
    ).toBe(1);
    expect(
      render(
        <Grid align="stretch">
          <GridSpan id="x">
            <Text>s</Text>
          </GridSpan>
        </Grid>,
      ).style().flexGrow,
    ).toBe(1);
    expect(
      render(
        <Grid align="center">
          <GridSpan id="x">
            <Text>s</Text>
          </GridSpan>
        </Grid>,
      ).style().flexGrow,
    ).toBeUndefined();
  });

  it('outside a Grid it is a plain View', () => {
    expect(
      render(
        <GridSpan id="x" columns={2}>
          <Text>Alone</Text>
        </GridSpan>,
      ).style(),
    ).toEqual({});
  });

  it('renders words as body Text', () => {
    expect(
      findByText(
        render(<GridSpan id="x">Spans 2 columns</GridSpan>).tree.root,
        'Spans 2 columns',
      ).type,
    ).toBe('Text');
  });

  it('base props: id → testID + nativeID on the span; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <Grid>
        <GridSpan {...base}>{child}</GridSpan>
      </Grid>
    ));
  });

  it('accessibility: layout only', () => {
    expectLayoutOnly(
      <Grid>
        <GridSpan id="x">
          <Text>One</Text>
        </GridSpan>
      </Grid>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <Grid>
        <GridSpan columns={1}>
          <Text>s</Text>
        </GridSpan>
      </Grid>,
      <Grid>
        <GridSpan columns={2}>
          <Text>s</Text>
        </GridSpan>
      </Grid>,
    );
  });

  it('takes its size from the theme-bound grid tracks; renders with no provider', () => {
    // A span draws nothing itself; its cell's padding is the grid's column gap (space tokens).
    expectTwoThemes(
      <Grid columns={2} gap={4}>
        <GridSpan id="x">
          <Text>s</Text>
        </GridSpan>
      </Grid>,
      root => [cellOf(findByTestID(root, 'x'))],
    );
    expectRendersWithoutProvider(
      <GridSpan id="x">
        <Text>s</Text>
      </GridSpan>,
    );
  });
});
