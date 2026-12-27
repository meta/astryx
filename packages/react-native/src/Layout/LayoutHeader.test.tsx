// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayoutHeader. These tests check what the view tree sets (padding, divider, name), not what a device draws or what
 * VoiceOver or TalkBack read.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, textContent} from '../../test/tree';
import {
  useParentStack,
  type StackContextValue,
} from '../Stack/internal/StackFrame';
import {Text} from '../Text/Text';
import {Layout} from './Layout';
import {LAYOUT_DIVIDER_WIDTH} from './Layout.styles';
import {LayoutHeader} from './LayoutHeader';
import {LAYOUT_HEADER_CONTRACT} from './LayoutHeader.contract';
import {examples} from './LayoutHeader.examples';
import {
  expectBaseProps,
  expectLayoutOnly,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  hostChildren,
  render,
} from './__tests__/layoutTestUtils';

describe('LayoutHeader', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: hasDivider defaults to false; height and role are web-only; astryxPart set', () => {
    expect(LAYOUT_HEADER_CONTRACT.core.hasDivider?.default).toBe(false);
    expect(LAYOUT_HEADER_CONTRACT.webOnly).toEqual([
      'height',
      'padding',
      'role',
      'ref',
    ]);
    expect(LayoutHeader.astryxPart).toBe('LayoutHeader');
    expect(
      render(<LayoutHeader id="x" />).style().borderBottomWidth,
    ).toBeUndefined();
  });

  it('hasDivider draws the bottom border; padding is the region padding; paddingBlockEnd overrides the bottom only', () => {
    const {style, a} = render(
      <Layout
        padding={3}
        header={<LayoutHeader id="x" hasDivider paddingBlockEnd={0} />}
      />,
    );
    expect(style()).toMatchObject({
      padding: a.tokens.space.s3,
      paddingBottom: 0,
      borderBottomWidth: LAYOUT_DIVIDER_WIDTH,
      borderColor: a.border(),
    });
  });

  it('outside a Layout it uses the core default inset', () => {
    const {style, a} = render(<LayoutHeader id="x" />);
    expect(style().padding).toBe(a.tokens.space.s4);
  });

  it('takes its parent’s full width, inside a Layout or alone (round-5: a centring parent shrank it)', () => {
    expect(render(<LayoutHeader id="x" />).style().alignSelf).toBe('stretch');
    expect(
      render(<Layout header={<LayoutHeader id="x" hasDivider />} />).style(),
    ).toMatchObject({
      alignSelf: 'stretch',
      borderBottomWidth: expect.any(Number),
    });
  });

  it('label is read first as screen-reader-only text; words render as body Text', () => {
    const {host, tree} = render(
      <LayoutHeader id="x" label="Page header">
        Page Title
      </LayoutHeader>,
    );
    const [name, title] = hostChildren(host()) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(textContent(name)).toBe('Page header');
    expect(textContent(title)).toBe('Page Title');
    expect(findByText(tree.root, 'Page Title').type).toBe('Text');
    expect(host().props.accessibilityLabel).toBeUndefined();
  });

  it('publishes its padding as a block container for full-bleed parts', () => {
    let seen: StackContextValue | null = null;
    function Probe() {
      seen = useParentStack();
      return null;
    }
    const {a} = render(
      <LayoutHeader paddingBlockEnd={1}>
        <Probe />
      </LayoutHeader>,
    );
    expect(seen).toEqual({
      flow: 'column',
      alignItems: 'stretch',
      padding: {
        start: a.tokens.space.s4,
        end: a.tokens.space.s4,
        top: a.tokens.space.s4,
        bottom: a.tokens.space.s1,
      },
    });
  });

  it('base props: id → testID + nativeID on the region; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <LayoutHeader {...base}>{child}</LayoutHeader>
    ));
  });

  it('accessibility: not an element, no role, no label on the container', () => {
    expectLayoutOnly(
      <LayoutHeader id="x">
        <Text>Title</Text>
      </LayoutHeader>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <LayoutHeader />,
      <LayoutHeader hasDivider label="x" />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<LayoutHeader id="x" hasDivider />, root => [
      findByTestID(root, 'x'),
    ]);
    expectRendersWithoutProvider(<LayoutHeader id="x" />);
  });
});
