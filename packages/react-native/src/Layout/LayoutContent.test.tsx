// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayoutContent. These tests check what the view tree sets (scroll view, padding, name), not how a device scrolls
 * or what VoiceOver or TalkBack read.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, textContent} from '../../test/tree';
import {Divider} from '../Divider/Divider';
import {Text} from '../Text/Text';
import {Layout} from './Layout';
import {LayoutContent} from './LayoutContent';
import {LAYOUT_CONTENT_CONTRACT} from './LayoutContent.contract';
import {examples} from './LayoutContent.examples';
import {
  expectBaseProps,
  expectLayoutOnly,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  hostChildren,
  render,
} from './__tests__/layoutTestUtils';

describe('LayoutContent', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: isScrollable defaults to true; role is web-only; astryxPart set', () => {
    expect(LAYOUT_CONTENT_CONTRACT.core.isScrollable?.default).toBe(true);
    expect(LAYOUT_CONTENT_CONTRACT.webOnly).toEqual(['role', 'ref']);
    expect(LayoutContent.astryxPart).toBe('LayoutContent');
  });

  it('is a vertical scroll view filling its slot, padded on the content box', () => {
    const {host, style, contentStyle, a} = render(<LayoutContent id="x" />);
    expect(host().type).toBe('RCTScrollView');
    expect(style()).toMatchObject({
      flexGrow: 1,
      flexShrink: 1,
      alignSelf: 'stretch',
    });
    expect(contentStyle()).toMatchObject({
      flexGrow: 1,
      padding: a.tokens.space.s4,
    });
    expect(
      render(<LayoutContent id="x" isScrollable={false} />).style().alignSelf,
    ).toBe('stretch');
  });

  it('isScrollable={false} is a plain View carrying the padding', () => {
    const {host, style, a} = render(
      <LayoutContent id="x" isScrollable={false} />,
    );
    expect(host().type).toBe('View');
    expect(style().padding).toBe(a.tokens.space.s4);
  });

  it('padding: its own wins over the Layout padding, which wins over the default inset', () => {
    const {contentStyle, a} = render(
      <Layout
        padding={2}
        content={
          <>
            <LayoutContent id="own" padding={6} />
            <LayoutContent id="inherited" />
          </>
        }
      />,
    );
    expect(contentStyle('own').padding).toBe(a.tokens.space.s6);
    expect(contentStyle('inherited').padding).toBe(a.tokens.space.s2);
  });

  it('label is read first as screen-reader-only text; the region carries no label', () => {
    const {host} = render(
      <LayoutContent id="x" isScrollable={false} label="Workspace details">
        <Text>Body</Text>
      </LayoutContent>,
    );
    const [name, body] = hostChildren(host()) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(textContent(name)).toBe('Workspace details');
    expect(textContent(body)).toBe('Body');
    expect(host().props.accessibilityLabel).toBeUndefined();
  });

  it('a full-bleed Divider inside reaches its edges (block container for B03 parts)', () => {
    const {style, a} = render(
      <LayoutContent isScrollable={false} padding={6}>
        <Divider id="d" isFullBleed />
      </LayoutContent>,
    );
    expect(style('d')).toMatchObject({
      marginStart: -a.tokens.space.s6,
      marginEnd: -a.tokens.space.s6,
    });
  });

  it('base props: id → testID + nativeID on the region; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <LayoutContent {...base}>{child}</LayoutContent>
    ));
    expectBaseProps((base, child) => (
      <LayoutContent {...base} isScrollable={false}>
        {child}
      </LayoutContent>
    ));
  });

  it('accessibility: not an element, no role, no label on the container', () => {
    expectLayoutOnly(
      <LayoutContent id="x">
        <Text>Body</Text>
      </LayoutContent>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <LayoutContent />,
      <LayoutContent isScrollable={false} label="x" />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <LayoutContent id="x" isScrollable={false} padding={4} />,
      root => [findByTestID(root, 'x')],
    );
    expectRendersWithoutProvider(<LayoutContent id="x" />);
  });
});
