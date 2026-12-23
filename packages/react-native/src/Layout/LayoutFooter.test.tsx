// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayoutFooter. These tests check what the view tree sets (padding, divider, name), not what a device draws or what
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
import {LayoutFooter} from './LayoutFooter';
import {LAYOUT_FOOTER_CONTRACT} from './LayoutFooter.contract';
import {examples} from './LayoutFooter.examples';
import {
  expectBaseProps,
  expectLayoutOnly,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  hostChildren,
  render,
} from './__tests__/layoutTestUtils';

describe('LayoutFooter', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: hasDivider defaults to false; height and role are web-only; astryxPart set', () => {
    expect(LAYOUT_FOOTER_CONTRACT.core.hasDivider?.default).toBe(false);
    expect(LAYOUT_FOOTER_CONTRACT.webOnly).toEqual([
      'height',
      'padding',
      'role',
      'ref',
    ]);
    expect(LayoutFooter.astryxPart).toBe('LayoutFooter');
    expect(
      render(<LayoutFooter id="x" />).style().borderTopWidth,
    ).toBeUndefined();
  });

  it('hasDivider draws the top border; padding is the region padding', () => {
    const {style, a} = render(
      <Layout padding={3} footer={<LayoutFooter id="x" hasDivider />} />,
    );
    expect(style()).toMatchObject({
      padding: a.tokens.space.s3,
      borderTopWidth: LAYOUT_DIVIDER_WIDTH,
      borderColor: a.border(),
    });
  });

  it('outside a Layout it uses the core default inset', () => {
    const {style, a} = render(<LayoutFooter id="x" />);
    expect(style().padding).toBe(a.tokens.space.s4);
  });

  it('takes its parent’s full width, inside a Layout or alone (round-5: an action bar shrank to the content’s width)', () => {
    expect(render(<LayoutFooter id="x" />).style().alignSelf).toBe('stretch');
    expect(
      render(<Layout footer={<LayoutFooter id="x" hasDivider />} />).style(),
    ).toMatchObject({alignSelf: 'stretch', borderTopWidth: expect.any(Number)});
  });

  it('label is read first as screen-reader-only text; words render as body Text', () => {
    const {host, tree} = render(
      <LayoutFooter id="x" label="Actions">
        Status
      </LayoutFooter>,
    );
    const [name, title] = hostChildren(host()) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(textContent(name)).toBe('Actions');
    expect(textContent(title)).toBe('Status');
    expect(findByText(tree.root, 'Status').type).toBe('Text');
    expect(host().props.accessibilityLabel).toBeUndefined();
  });

  it('publishes its padding as a block container for full-bleed parts', () => {
    let seen: StackContextValue | null = null;
    function Probe() {
      seen = useParentStack();
      return null;
    }
    const {a} = render(
      <LayoutFooter>
        <Probe />
      </LayoutFooter>,
    );
    expect(seen).toEqual({
      flow: 'column',
      alignItems: 'stretch',
      padding: {
        start: a.tokens.space.s4,
        end: a.tokens.space.s4,
        top: a.tokens.space.s4,
        bottom: a.tokens.space.s4,
      },
    });
  });

  it('base props: id → testID + nativeID on the region; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <LayoutFooter {...base}>{child}</LayoutFooter>
    ));
  });

  it('accessibility: not an element, no role, no label on the container', () => {
    expectLayoutOnly(
      <LayoutFooter id="x">
        <Text>Title</Text>
      </LayoutFooter>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <LayoutFooter />,
      <LayoutFooter hasDivider label="x" />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<LayoutFooter id="x" hasDivider />, root => [
      findByTestID(root, 'x'),
    ]);
    expectRendersWithoutProvider(<LayoutFooter id="x" />);
  });
});
