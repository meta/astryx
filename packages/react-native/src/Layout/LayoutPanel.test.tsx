// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayoutPanel. These tests check what the view tree sets (width, side divider, padding, name), not what a device
 * lays out or what VoiceOver or TalkBack read.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, textContent} from '../../test/tree';
import {Text} from '../Text/Text';
import {Layout} from './Layout';
import {LAYOUT_DIVIDER_WIDTH} from './Layout.styles';
import {LayoutPanel} from './LayoutPanel';
import {LAYOUT_PANEL_CONTRACT} from './LayoutPanel.contract';
import {examples} from './LayoutPanel.examples';
import {
  expectBaseProps,
  expectLayoutOnly,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  hostChildren,
  render,
} from './__tests__/layoutTestUtils';

describe('LayoutPanel', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: hasDivider false and isScrollable true by default; width is a dp number (type override); role web-only, resizable offered', () => {
    expect(LAYOUT_PANEL_CONTRACT.core.hasDivider?.default).toBe(false);
    expect(LAYOUT_PANEL_CONTRACT.core.isScrollable?.default).toBe(true);
    expect(LAYOUT_PANEL_CONTRACT.core.width?.kind).toBe('number');
    expect(LAYOUT_PANEL_CONTRACT.typeOverrides).toEqual(['width', 'resizable']);
    expect(LAYOUT_PANEL_CONTRACT.webOnly).toEqual(['role', 'ref']);
    expect(LAYOUT_PANEL_CONTRACT.divergesFromUpstream).toEqual(['resizable']);
    expect(LayoutPanel.astryxPart).toBe('LayoutPanel');
  });

  it('is a fixed-width vertical scroll view that does not shrink; padded on the content box', () => {
    const {host, style, contentStyle, a} = render(
      <LayoutPanel id="x" width={200} />,
    );
    expect(host().type).toBe('RCTScrollView');
    expect(style()).toMatchObject({width: 200, flexShrink: 0});
    expect(contentStyle()).toMatchObject({
      flexGrow: 1,
      padding: a.tokens.space.s4,
    });
    expect(render(<LayoutPanel id="x" />).style().width).toBeUndefined();
  });

  it('isScrollable={false} is a plain View; its own padding wins over the Layout padding', () => {
    const {host, style, a} = render(
      <Layout
        padding={2}
        start={<LayoutPanel id="x" isScrollable={false} padding={5} />}
      />,
    );
    expect(host().type).toBe('View');
    expect(style().padding).toBe(a.tokens.space.s5);
    expect(
      render(
        <Layout
          padding={2}
          start={<LayoutPanel id="x" isScrollable={false} />}
        />,
      ).style().padding,
    ).toBe(a.tokens.space.s2);
  });

  it('the divider sits on the edge facing the content: end edge in the start slot, start edge in the end slot', () => {
    const start = render(<Layout start={<LayoutPanel id="x" hasDivider />} />);
    expect(start.style().borderEndWidth).toBe(LAYOUT_DIVIDER_WIDTH);
    expect(start.style().borderStartWidth).toBeUndefined();
    const end = render(<Layout end={<LayoutPanel id="x" hasDivider />} />);
    expect(end.style().borderStartWidth).toBe(LAYOUT_DIVIDER_WIDTH);
    expect(end.style().borderEndWidth).toBeUndefined();
    expect(
      render(<Layout start={<LayoutPanel id="x" />} />).style().borderEndWidth,
    ).toBeUndefined();
  });

  it('label is read first as screen-reader-only text; the panel carries no label', () => {
    const {host} = render(
      <LayoutPanel id="x" isScrollable={false} label="Filters">
        <Text>Body</Text>
      </LayoutPanel>,
    );
    const [name, body] = hostChildren(host()) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(textContent(name)).toBe('Filters');
    expect(textContent(body)).toBe('Body');
    expect(host().props.accessibilityLabel).toBeUndefined();
  });

  it('base props: id → testID + nativeID on the panel; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <LayoutPanel {...base}>{child}</LayoutPanel>
    ));
    expectBaseProps((base, child) => (
      <LayoutPanel {...base} isScrollable={false}>
        {child}
      </LayoutPanel>
    ));
  });

  it('accessibility: not an element, no role, no label on the container', () => {
    expectLayoutOnly(
      <LayoutPanel id="x">
        <Text>Body</Text>
      </LayoutPanel>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <LayoutPanel />,
      <LayoutPanel hasDivider width={120} />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <LayoutPanel id="x" hasDivider isScrollable={false} />,
      root => [findByTestID(root, 'x')],
      {allowEqual: ['width']},
    );
    expectRendersWithoutProvider(<LayoutPanel id="x" />);
  });
});

describe('LayoutPanel resizable collapse', () => {
  it('a collapsed panel is clipped, untouchable and hidden from screen readers', () => {
    const props = {
      _direction: 'horizontal' as const,
      _size: 0,
      _minSizePx: 100,
      _maxSizePx: 400,
      _isCollapsed: true,
      _collapsible: true,
      _collapsedSize: 40,
      _snaps: [],
      _onResizeStart: () => undefined,
      _onResizeMove: () => undefined,
      _onResizeEnd: () => undefined,
    };
    const tree = renderWithTheme(
      <LayoutPanel id="side" resizable={props} isScrollable={false}>
        <RNText>Inbox</RNText>
      </LayoutPanel>,
    );
    const panel = tree.root.findAll(
      node => node.props.testID === 'side' && typeof node.type === 'string',
    )[0]!;
    expect(flattenedStyle(panel)).toMatchObject({width: 0, overflow: 'hidden'});
    expect(panel.props).toMatchObject({
      pointerEvents: 'none',
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
  });
});
