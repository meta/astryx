// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Center. These tests check what the view tree sets (flex styles, padding, props), not what a device lays out or
 * what VoiceOver or TalkBack read.
 */
import React from 'react';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {
  expectBaseProps,
  expectLayoutOnly,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Text} from '../Text/Text';
import {Center} from './Center';
import {CENTER_CONTRACT} from './Center.contract';
import {examples} from './Center.examples';

describe('Center', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: axis defaults to both; isInline to false; size props are web-only', () => {
    expect(CENTER_CONTRACT.core.axis?.default).toBe('both');
    expect(CENTER_CONTRACT.core.isInline?.default).toBe(false);
    expect(CENTER_CONTRACT.webOnly).toEqual(
      expect.arrayContaining([
        'width',
        'height',
        'maxWidth',
        'minHeight',
        'xstyle',
      ]),
    );
    expect(render(<Center id="x" />).style()).toMatchObject({
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
    });
    expect(render(<Center id="x" />).style().alignSelf).toBeUndefined();
  });

  it('contract: horizontal centres the inline (main) axis, vertical the block (cross) axis', () => {
    const horizontal = render(<Center id="x" axis="horizontal" />).style();
    expect(horizontal.justifyContent).toBe('center');
    expect(horizontal.alignItems).toBeUndefined();
    const vertical = render(<Center id="x" axis="vertical" />).style();
    expect(vertical.alignItems).toBe('center');
    expect(vertical.justifyContent).toBeUndefined();
  });

  it('contract: isInline sizes it to its content', () => {
    expect(render(<Center id="x" isInline />).style().alignSelf).toBe(
      'flex-start',
    );
  });

  it('contract: padding reads the space tokens; an edge overrides its axis, which overrides padding (logical edges)', () => {
    const {style, a} = render(
      <Center
        id="x"
        padding={2}
        paddingInline={3}
        paddingInlineStart={6}
        paddingInlineEnd={0.5}
        paddingBlock={1}
        paddingBlockStart={8}
        paddingBlockEnd={4}
      />,
    );
    expect(style()).toMatchObject({
      padding: a.tokens.space.s2,
      paddingHorizontal: a.tokens.space.s3,
      paddingStart: a.tokens.space.s6,
      paddingEnd: a.tokens.space.s0_5,
      paddingVertical: a.tokens.space.s1,
      paddingTop: a.tokens.space.s8,
      paddingBottom: a.tokens.space.s4,
    });
    expect(style().paddingLeft).toBeUndefined();
    expect(style().paddingRight).toBeUndefined();
  });

  it('renders words as body Text and elements as given', () => {
    const {tree} = render(<Center id="x">Centered content</Center>);
    expect(findByText(tree.root, 'Centered content').type).toBe('Text');
    expect(
      findByText(
        render(
          <Center id="x">
            <Text>Kept</Text>
          </Center>,
        ).tree.root,
        'Kept',
      ),
    ).toBeTruthy();
  });

  it('base props: id → testID + nativeID on the container; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => <Center {...base}>{child}</Center>);
  });

  it('accessibility: layout only — no role, no label, not an element', () => {
    expectLayoutOnly(
      <Center id="x">
        <Text>One</Text>
        <Text>Two</Text>
      </Center>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(<Center axis="both" />, <Center axis="vertical" />);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Center id="x" padding={4} paddingInline={6} />, root => [
      findByTestID(root, 'x'),
    ]);
    expectRendersWithoutProvider(<Center id="x" padding={2} />);
  });
});
