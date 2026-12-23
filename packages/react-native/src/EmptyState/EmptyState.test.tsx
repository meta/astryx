// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * EmptyState. These tests check what the view tree sets (layout, words, accessibility properties), not what VoiceOver
 * or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  isIconGlyph,
} from '../../test/tree';
import {Button} from '../Button/Button';
import {fontWeights} from '../Text/Text.styles';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {EmptyState} from './EmptyState';
import {EMPTY_STATE_CONTRACT} from './EmptyState.contract';
import {examples} from './EmptyState.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderEmpty(
  node: React.ReactElement,
  options: {textScale?: number} = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  return {tree, root: findByTestID(tree.root, 'e'), a: a as Astryx};
}

/** The host View that holds the actions. */
function actionRow(
  root: renderer.ReactTestInstance,
): renderer.ReactTestInstance {
  let node = findByTestID(root, 'one').parent;
  while (node && (node.type as unknown) !== 'View') {
    node = node.parent;
  }
  return node!;
}

const actions = (
  <>
    <RNText testID="one">One</RNText>
    <RNText testID="two">Two</RNText>
  </>
);

describe('EmptyState', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: headingLevel 3, not compact; centred column with the title as a header', () => {
    expect(EMPTY_STATE_CONTRACT.core.headingLevel?.default).toBe(3);
    expect(EMPTY_STATE_CONTRACT.core.isCompact?.default).toBe(false);
    const {root, tree, a} = renderEmpty(
      <EmptyState id="e" title="No results" description="Try other words." />,
    );
    // Core EmptyState `styles.container`: `space.s8` block, `space.s6` inline padding, `space.s4` gap (web-parity fix).
    expect(flattenedStyle(root)).toMatchObject({
      alignItems: 'center',
      paddingVertical: a.tokens.space.s8,
      paddingHorizontal: a.tokens.space.s6,
      gap: a.tokens.space.s4,
    });
    const [title] = findAllByRole(tree.root, 'header');
    expect(flattenedStyle(title!)).toMatchObject({
      fontSize: a.tokens.font.large.size,
      fontWeight: fontWeights(a).body.semibold.fontWeight,
      color: a.tokens.color.textPrimary,
    });
    expect(flattenedStyle(findByText(root, 'Try other words.'))).toMatchObject({
      color: a.tokens.color.textSecondary,
      fontSize: a.tokens.font.body.size,
    });
  });

  it('headingLevel never changes the title size', () => {
    const sizes = ([1, 2, 3, 4, 5, 6] as const).map(level => {
      const {tree} = renderEmpty(
        <EmptyState id="e" title="T" headingLevel={level} />,
      );
      return flattenedStyle(findAllByRole(tree.root, 'header')[0]!).fontSize;
    });
    expect(new Set(sizes).size).toBe(1);
  });

  it('compact: reduced spacing, a smaller title, actions stacked; a row otherwise; stacked at the largest text', () => {
    const regular = renderEmpty(
      <EmptyState id="e" title="T" actions={actions} />,
    );
    expect(flattenedStyle(actionRow(regular.tree.root)).flexDirection).toBe(
      'row',
    );
    const compact = renderEmpty(
      <EmptyState id="e" title="T" actions={actions} isCompact />,
    );
    expect(flattenedStyle(compact.root)).toMatchObject({
      padding: compact.a.tokens.space.s4,
      gap: compact.a.tokens.space.s2,
    });
    expect(
      flattenedStyle(findAllByRole(compact.tree.root, 'header')[0]!).fontSize,
    ).toBe(compact.a.tokens.font.label.size);
    expect(flattenedStyle(actionRow(compact.tree.root))).toMatchObject({
      flexDirection: 'column',
      alignItems: 'center',
    });
    const large = renderEmpty(
      <EmptyState id="e" title="T" actions={actions} />,
      {textScale: 2},
    );
    expect(flattenedStyle(actionRow(large.tree.root))).toMatchObject({
      flexDirection: 'column',
      alignItems: 'center',
    });
  });

  it('stacked actions centre under the words: a Button reads the centred column as its stack (no leading-edge start)', () => {
    const stacked = renderEmpty(
      <EmptyState
        id="e"
        title="T"
        isCompact
        actions={
          <>
            <Button label="Create" />
            <Button label="Import" variant="secondary" />
          </>
        }
      />,
    );
    const row = findByTestID(stacked.tree.root, 'e');
    const buttons = findAllByRole(row, 'button').filter(
      node => typeof node.type === 'string',
    );
    expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      for (let node = button.parent; node && node !== row; node = node.parent) {
        expect(
          (flattenedStyle(node) as {alignSelf?: string}).alignSelf,
        ).not.toBe('flex-start');
      }
      expect(
        (flattenedStyle(button) as {alignSelf?: string}).alignSelf,
      ).not.toBe('flex-start');
    }
  });

  it('reading order: icon (decorative), title, description, actions', () => {
    const {root, tree} = renderEmpty(
      <EmptyState
        id="e"
        title="T"
        description="D"
        icon="search"
        actions={actions}
      />,
    );
    const icon = root.findAll(node => isIconGlyph(node))[0]!;
    expect(icon.props.accessibilityElementsHidden).toBe(true);
    const order = root.findAll(
      node =>
        typeof node.type === 'string' &&
        (node.props.children === 'T' ||
          node.props.children === 'D' ||
          node.props.testID === 'one'),
    );
    expect(order.map(node => node.props.children)).toEqual(['T', 'D', 'One']);
    expectAccessible(findAllByRole(tree.root, 'header')[0]!, {role: 'header'});
    expect(root.props.accessible).toBeUndefined();
  });

  it('base props: id → testID + nativeID on the container; isHidden hides it', () => {
    expect(
      renderEmpty(<EmptyState id="e" title="T" />).root.props.nativeID,
    ).toBe('e');
    const hidden = renderEmpty(<EmptyState id="e" title="T" isHidden />).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<EmptyState title="A" />);
    act(() => tree.update(themedElement(<EmptyState title="B" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <EmptyState id="e" title="T" description="D" />,
      root => [
        findByTestID(root, 'e'),
        findByText(root, 'T'),
        findByText(root, 'D'),
      ],
      {allowEqual: ['lineHeight']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<EmptyState id="e" title="T" />);
    });
    expect(findByTestID(tree!.root, 'e')).toBeTruthy();
  });
});
