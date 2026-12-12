// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ScrollableArea. These tests check what the view tree sets (scroll views, padding, the overflow name), not how a
 * device scrolls or what VoiceOver or TalkBack read.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, textContent} from '../../test/tree';
import {
  expectBaseProps,
  expectLayoutOnly,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  hostChildren,
  queryByText,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Section} from '../Section/Section';
import {Text} from '../Text/Text';
import {ScrollableArea} from './ScrollableArea';
import {SCROLLABLE_AREA_CONTRACT} from './ScrollableArea.contract';
import {examples} from './ScrollableArea.examples';

const layout = (host: ReactTestInstance, width: number, height: number) =>
  act(() =>
    host.props.onLayout({nativeEvent: {layout: {x: 0, y: 0, width, height}}}),
  );
const contentSize = (host: ReactTestInstance, width: number, height: number) =>
  act(() => host.props.onContentSizeChange(width, height));

describe('ScrollableArea', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; label required; role web-only', () => {
    const core = SCROLLABLE_AREA_CONTRACT.core;
    expect(core.axis?.default).toBe('block');
    expect(core.overscroll?.default).toBe('allow');
    expect(core.stickyContainment?.default).toBe('whenScrollable');
    expect(core.padding?.default).toBe(0);
    expect(core.isFullBleed?.default).toBe(false);
    expect(core.label?.required).toBe(true);
    expect(SCROLLABLE_AREA_CONTRACT.webOnly).toEqual(
      expect.arrayContaining([
        'role',
        'width',
        'height',
        'maxWidth',
        'minHeight',
      ]),
    );
  });

  it('axis: block is a vertical scroll view, inline a horizontal one, both a horizontal one inside a vertical one', () => {
    const block = render(<ScrollableArea id="x" label="L" />).host();
    expect(block.type).toBe('RCTScrollView');
    expect(block.props.horizontal).toBe(false);
    expect(block.props.nestedScrollEnabled).toBe(true);
    expect(
      render(<ScrollableArea id="x" label="L" axis="inline" />).host().props
        .horizontal,
    ).toBe(true);
    const both = render(<ScrollableArea id="x" label="L" axis="both" />).host();
    expect(both.props.horizontal).not.toBe(true);
    const inner = both.findAll(
      node => String(node.type) === 'RCTScrollView' && node !== both,
    );
    expect(inner).toHaveLength(1);
    expect(inner[0]?.props.horizontal).toBe(true);
  });

  it('padding goes on the content box (at least as large as the viewport); edges override axes override padding', () => {
    const {contentStyle, a} = render(
      <ScrollableArea
        id="x"
        label="L"
        padding={2}
        paddingInline={3}
        paddingInlineStart={6}
        paddingBlockEnd={4}
      />,
    );
    expect(contentStyle()).toMatchObject({
      flexGrow: 1,
      padding: a.tokens.space.s2,
      paddingHorizontal: a.tokens.space.s3,
      paddingStart: a.tokens.space.s6,
      paddingBottom: a.tokens.space.s4,
    });
    expect(
      render(<ScrollableArea id="x" label="L" />).contentStyle().padding,
    ).toBe(0);
  });

  it('names the area only while the content overflows a requested axis', () => {
    const {tree, host} = render(
      <ScrollableArea id="x" label="Settings">
        <Text>Rows</Text>
      </ScrollableArea>,
    );
    expect(queryByText(tree.root, 'Settings')).toBeNull();
    layout(host(), 300, 100);
    contentSize(host(), 300, 80);
    expect(queryByText(tree.root, 'Settings')).toBeNull();
    contentSize(host(), 300, 400);
    // Read first, before the content (B04's group pattern); the viewport itself carries no label.
    const [first, second] = hostChildren(
      hostChildren(host())[0] as ReactTestInstance,
    );
    expect(textContent(first as ReactTestInstance)).toBe('Settings');
    expect(textContent(second as ReactTestInstance)).toBe('Rows');
    expect(host().props.accessibilityLabel).toBeUndefined();
  });

  it('inline overflow is measured on the width; a block area ignores width overflow', () => {
    const inline = render(
      <ScrollableArea id="x" label="Row" axis="inline">
        <Text>Wide</Text>
      </ScrollableArea>,
    );
    layout(inline.host(), 200, 50);
    contentSize(inline.host(), 600, 50);
    expect(queryByText(inline.tree.root, 'Row')).not.toBeNull();
    const block = render(
      <ScrollableArea id="x" label="Col">
        <Text>Wide</Text>
      </ScrollableArea>,
    );
    layout(block.host(), 200, 50);
    contentSize(block.host(), 600, 50);
    expect(queryByText(block.tree.root, 'Col')).toBeNull();
  });

  it('both axes: either overflow names it', () => {
    const {tree, host} = render(
      <ScrollableArea id="x" label="Table" axis="both">
        <Text>Cells</Text>
      </ScrollableArea>,
    );
    const inner = host().findAll(
      node => String(node.type) === 'RCTScrollView' && node !== host(),
    )[0] as ReactTestInstance;
    layout(host(), 200, 200);
    contentSize(inner, 500, 0);
    expect(queryByText(tree.root, 'Table')).not.toBeNull();
  });

  it('isFullBleed cancels the inline padding of the container it sits in, and only when set', () => {
    const bled = render(
      <Section padding={4}>
        <ScrollableArea id="x" label="L" isFullBleed />
      </Section>,
    );
    expect(bled.style()).toMatchObject({
      marginStart: -bled.a.tokens.space.s4,
      marginEnd: -bled.a.tokens.space.s4,
    });
    expect(
      render(
        <Section padding={4}>
          <ScrollableArea id="x" label="L" />
        </Section>,
      ).style().marginStart,
    ).toBeUndefined();
    expect(
      render(<ScrollableArea id="x" label="L" isFullBleed />).style()
        .marginStart,
    ).toBeUndefined();
  });

  it('overscroll and stickyContainment are accepted and change nothing (gaps)', () => {
    const plain = render(<ScrollableArea id="x" label="L" />).host().props;
    const other = render(
      <ScrollableArea
        id="x"
        label="L"
        overscroll="contain"
        stickyContainment="always"
      />,
    ).host().props;
    expect(other.style).toEqual(plain.style);
    expect(other.nestedScrollEnabled).toBe(plain.nestedScrollEnabled);
  });

  it('base props: id → testID + nativeID on the viewport; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <ScrollableArea {...base} label="L">
        {child}
      </ScrollableArea>
    ));
  });

  it('accessibility: the viewport is not an element and has no role or label of its own', () => {
    expectLayoutOnly(
      <ScrollableArea id="x" label="L">
        <Text>One</Text>
      </ScrollableArea>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <ScrollableArea label="A" />,
      <ScrollableArea label="B" axis="inline" />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Section padding={4}>
        <ScrollableArea id="x" label="L" isFullBleed />
      </Section>,
      root => [findByTestID(root, 'x')],
    );
    expectRendersWithoutProvider(<ScrollableArea id="x" label="L" />);
  });
});
