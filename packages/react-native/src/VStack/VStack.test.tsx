// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * VStack. These tests check what the view tree sets (flex styles, spacing, props), not what a device lays out or
 * what VoiceOver or TalkBack read. The shared engine is covered in depth by Stack.test.tsx.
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
import {ContextProbe, renderStack} from '../Stack/__tests__/stackTestUtils';
import type {StackContextValue} from '../Stack/internal/StackFrame';
import {Text} from '../Text/Text';
import {VStack} from './VStack';
import {V_STACK_CONTRACT} from './VStack.contract';
import {examples} from './VStack.examples';

describe('VStack', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: a column; hAlign defaults to stretch; wrap defaults to nowrap', () => {
    expect(V_STACK_CONTRACT.core.hAlign?.default).toBe('stretch');
    expect(renderStack(<VStack id="stack" />).style).toMatchObject({
      flexDirection: 'column',
      flexWrap: 'nowrap',
      alignItems: 'stretch',
    });
  });

  it('contract: vAlign is the main axis and wins over justify; hAlign is the cross axis and wins over align', () => {
    expect(
      renderStack(<VStack id="stack" vAlign="between" hAlign="center" />).style,
    ).toMatchObject({justifyContent: 'space-between', alignItems: 'center'});
    expect(
      renderStack(<VStack id="stack" justify="end" align="start" />).style,
    ).toMatchObject({justifyContent: 'flex-end', alignItems: 'flex-start'});
    expect(
      renderStack(
        <VStack
          id="stack"
          vAlign="center"
          justify="end"
          hAlign="end"
          align="start"
        />,
      ).style,
    ).toMatchObject({justifyContent: 'center', alignItems: 'flex-end'});
  });

  it('contract: spacing steps read space tokens; wrap and isScrollable', () => {
    const {style, a} = renderStack(
      <VStack
        id="stack"
        gap={3}
        padding={1}
        paddingInlineStart={5}
        paddingBlockEnd={0.5}
        wrap="wrap"
      />,
    );
    expect(style).toMatchObject({
      gap: a.tokens.space.s3,
      padding: a.tokens.space.s1,
      paddingStart: a.tokens.space.s5,
      paddingBottom: a.tokens.space.s0_5,
      flexWrap: 'wrap',
    });
    const scroll = renderStack(<VStack id="stack" isScrollable />);
    expect(scroll.host.type).toBe('RCTScrollView');
    expect(scroll.host.props.horizontal).toBe(false);
  });

  it('publishes its flow to the parts inside', () => {
    let seen: StackContextValue | null = null;
    renderStack(
      <VStack id="stack">
        <ContextProbe onValue={value => (seen = value)} />
      </VStack>,
    );
    expect(seen).toMatchObject({flow: 'column', alignItems: 'stretch'});
  });

  it('base props: id → testID + nativeID on the container; isHidden hides it without unmounting', () => {
    expect(
      findByTestID(renderWithTheme(<VStack id="s" />).root, 's').props.nativeID,
    ).toBe('s');
    const tree = renderWithTheme(
      <VStack id="s" isHidden>
        <Text>Kept</Text>
      </VStack>,
    );
    const hidden = findByTestID(tree.root, 's');
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(findByText(tree.root, 'Kept')).toBeTruthy();
  });

  it('accessibility: a layout container; children stay separate elements', () => {
    const tree = renderWithTheme(
      <VStack id="s">
        <Text>One</Text>
        <Text>Two</Text>
      </VStack>,
    );
    expect(findByTestID(tree.root, 's').props.accessible).toBeUndefined();
    expect(focusableNodes(tree.root)).toHaveLength(0);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<VStack gap={1} />);
    act(() => tree.update(themedElement(<VStack gap={2} />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<VStack id="s" gap={2} paddingInline={4} />, root => [
      findByTestID(root, 's'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<VStack id="s" />);
    });
    expect(findByTestID(tree!.root, 's')).toBeTruthy();
  });
});
