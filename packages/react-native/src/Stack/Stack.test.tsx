// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Stack. These tests check what the view tree sets (flex styles, spacing, props), not what a device lays out or
 * what VoiceOver or TalkBack read.
 */
import React from 'react';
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
import {findByTestID, findByText} from '../../test/tree';
import {Text} from '../Text/Text';
import {ContextProbe, renderStack} from './__tests__/stackTestUtils';
import type {StackContextValue} from './internal/StackFrame';
import {Stack} from './Stack';
import {STACK_CONTRACT} from './Stack.contract';
import {examples} from './Stack.examples';

describe('Stack', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: direction defaults to vertical; wrap to nowrap; cross axis stretches', () => {
    expect(STACK_CONTRACT.core.direction?.default).toBe('vertical');
    expect(renderStack(<Stack id="stack" />).style).toMatchObject({
      flexDirection: 'column',
      flexWrap: 'nowrap',
      alignItems: 'stretch',
    });
    expect(
      renderStack(<Stack id="stack" direction="horizontal" wrap="wrap" />)
        .style,
    ).toMatchObject({flexDirection: 'row', flexWrap: 'wrap'});
  });

  it('contract: every spacing step reads its space token', () => {
    const values = (STACK_CONTRACT.core.gap?.values ?? []) as ReadonlyArray<
      0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10
    >;
    expect(values).toHaveLength(11);
    for (const step of values) {
      const {style, a} = renderStack(
        <Stack id="stack" gap={step} padding={step} />,
      );
      const key =
        `s${String(step).replace('.', '_')}` as keyof typeof a.tokens.space;
      expect(style.gap).toBe(a.tokens.space[key]);
      expect(style.padding).toBe(a.tokens.space[key]);
    }
  });

  it('contract: an edge overrides its axis, which overrides padding (logical edges)', () => {
    const {style, a} = renderStack(
      <Stack
        id="stack"
        padding={2}
        paddingInline={3}
        paddingInlineStart={6}
        paddingBlock={1}
        paddingBlockEnd={4}
      />,
    );
    expect(style).toMatchObject({
      padding: a.tokens.space.s2,
      paddingHorizontal: a.tokens.space.s3,
      paddingStart: a.tokens.space.s6,
      paddingVertical: a.tokens.space.s1,
      paddingBottom: a.tokens.space.s4,
    });
    expect(style.paddingLeft).toBeUndefined();
    expect(style.paddingRight).toBeUndefined();
  });

  it('contract: hAlign/vAlign follow the direction; justify/align are aliases that yield to them', () => {
    expect(
      renderStack(
        <Stack
          id="stack"
          direction="horizontal"
          hAlign="between"
          vAlign="center"
        />,
      ).style,
    ).toMatchObject({justifyContent: 'space-between', alignItems: 'center'});
    expect(
      renderStack(<Stack id="stack" hAlign="end" vAlign="evenly" />).style,
    ).toMatchObject({justifyContent: 'space-evenly', alignItems: 'flex-end'});
    expect(
      renderStack(<Stack id="stack" justify="around" align="start" />).style,
    ).toMatchObject({justifyContent: 'space-around', alignItems: 'flex-start'});
    expect(
      renderStack(<Stack id="stack" vAlign="center" justify="end" />).style
        .justifyContent,
    ).toBe('center');
    // CSS: justify-content stretch acts as start; align-items has no distribution values (falls back to stretch).
    expect(
      renderStack(<Stack id="stack" vAlign="stretch" hAlign="between" />).style,
    ).toMatchObject({justifyContent: 'flex-start', alignItems: 'stretch'});
  });

  it('contract: isScrollable renders a ScrollView along the stack direction', () => {
    const vertical = renderStack(<Stack id="stack" isScrollable gap={2} />);
    expect(vertical.host.type).toBe('RCTScrollView');
    expect(vertical.host.props.horizontal).toBe(false);
    expect(vertical.style.gap).toBe(vertical.a.tokens.space.s2);
    expect(
      renderStack(<Stack id="stack" isScrollable direction="horizontal" />).host
        .props.horizontal,
    ).toBe(true);
    expect(renderStack(<Stack id="stack" />).host.type).toBe('View');
  });

  it('publishes its flow, cross alignment and padding to the parts inside', () => {
    let seen: StackContextValue | null = null;
    const {a} = renderStack(
      <Stack
        id="stack"
        direction="horizontal"
        vAlign="center"
        padding={2}
        paddingInlineEnd={4}>
        <ContextProbe onValue={value => (seen = value)} />
      </Stack>,
    );
    expect(seen).toEqual({
      flow: 'row',
      alignItems: 'center',
      padding: {
        start: a.tokens.space.s2,
        end: a.tokens.space.s4,
        top: a.tokens.space.s2,
        bottom: a.tokens.space.s2,
      },
    });
  });

  it('base props: id → testID + nativeID on the container; isHidden hides it without unmounting', () => {
    expect(
      findByTestID(renderWithTheme(<Stack id="s" />).root, 's').props.nativeID,
    ).toBe('s');
    for (const isScrollable of [false, true]) {
      const tree = renderWithTheme(
        <Stack id="s" isHidden isScrollable={isScrollable}>
          <Text>Kept</Text>
        </Stack>,
      );
      const hidden = findByTestID(tree.root, 's');
      expect(flattenedStyle(hidden).display).toBe('none');
      expect(hidden.props.accessibilityElementsHidden).toBe(true);
      expect(findByText(tree.root, 'Kept')).toBeTruthy();
    }
  });

  it('accessibility: a layout container, never one element; children stay separate', () => {
    const tree = renderWithTheme(
      <Stack id="s">
        <Text>One</Text>
        <Text>Two</Text>
      </Stack>,
    );
    const host = findByTestID(tree.root, 's');
    expect(host.props.accessible).toBeUndefined();
    expect(host.props.accessibilityRole).toBeUndefined();
    expect(host.props.accessibilityLabel).toBeUndefined();
    expect(focusableNodes(tree.root)).toHaveLength(0);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Stack gap={1} />);
    act(() => tree.update(themedElement(<Stack gap={2} />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Stack id="s" gap={4} padding={2} />, root => [
      findByTestID(root, 's'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Stack id="s" gap={2} />);
    });
    expect(findByTestID(tree!.root, 's')).toBeTruthy();
  });
});
