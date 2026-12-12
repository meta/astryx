// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Kbd. These tests check what the view tree sets (badges, words, accessibility properties), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {parseKeys, PLATFORM_KEYBOARD} from './internal/keys';
import {Kbd} from './Kbd';
import {KEY_EDGE_WIDTH} from './Kbd.styles';
import {KBD_CONTRACT} from './Kbd.contract';
import {examples} from './Kbd.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'k'), a: a as Astryx};
}

const badges = (root: renderer.ReactTestInstance) =>
  root
    .findAll(node => (node.type as unknown) === 'Text', {deep: true})
    .map(node => String(node.props.children));
const keyViews = (root: renderer.ReactTestInstance) =>
  root.findAll(
    node =>
      (node.type as unknown) === 'View' &&
      flattenedStyle(node).borderRadius !== undefined,
    {deep: true},
  );

describe('Kbd', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: keys is the one required prop', () => {
    expect(KBD_CONTRACT.core.keys).toMatchObject({
      kind: 'string',
      required: true,
    });
    expect(KBD_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['xstyle', 'className', 'style']),
    );
  });

  it('parses "+"-separated keys, special keys and aliases per platform family', () => {
    expect(parseKeys('mod+shift+k', 'apple')).toEqual([
      {drawn: '⌘', spoken: 'Command'},
      {drawn: '⇧', spoken: 'Shift'},
      {drawn: 'K', spoken: 'K'},
    ]);
    expect(parseKeys('mod+shift+k', 'other')).toEqual([
      {drawn: 'Ctrl', spoken: 'Control'},
      {drawn: 'Shift', spoken: 'Shift'},
      {drawn: 'K', spoken: 'K'},
    ]);
    expect(parseKeys('esc', 'other')).toEqual(parseKeys('escape', 'other'));
    expect(parseKeys('return', 'apple')).toEqual(parseKeys('enter', 'apple'));
    expect(
      parseKeys('ctrl+alt+backspace+tab', 'apple').map(key => key.drawn),
    ).toEqual(['⌃', '⌥', '⌫', '⇥']);
    expect(
      parseKeys('up+down+left+right+plus', 'other').map(key => key.drawn),
    ).toEqual(['↑', '↓', '←', '→', '+']);
    expect(parseKeys(' mod + ', 'other')).toHaveLength(1);
    expect(parseKeys('F5', 'other')).toEqual([{drawn: 'F5', spoken: 'F5'}]);
  });

  it('draws one badge per key in the platform family (the Jest preset is iOS)', () => {
    expect(PLATFORM_KEYBOARD).toBe('apple');
    const {root, a} = render(<Kbd id="k" keys="mod+k" />);
    expect(badges(root)).toEqual(['⌘', 'K']);
    const key = keyViews(root)[1]!;
    // Core Kbd `styles.kbd`: a `neutral` key with a 2 px `borderEmphasized` bottom edge and primary words (web-parity fix).
    expect(flattenedStyle(key)).toMatchObject({
      borderBottomWidth: KEY_EDGE_WIDTH,
      borderBottomColor: a.tokens.color.borderEmphasized,
      borderRadius: a.tokens.radius.inner,
      backgroundColor: a.tokens.color.neutral,
    });
    expect(flattenedStyle(key).borderWidth).toBeUndefined();
    expect(flattenedStyle(findByText(root, 'K')).color).toBe(
      a.tokens.color.textPrimary,
    );
  });

  it('touch form: display-only, no press target or audit registration', () => {
    const before = targetAuditRegistry.size();
    const {root} = render(<Kbd id="k" keys="mod+k" />);
    expect(root.props.onPress).toBeUndefined();
    expect(
      root.findAll(
        node =>
          node.props.onPress !== undefined ||
          node.props.onStartShouldSetResponder !== undefined,
        {deep: true},
      ),
    ).toHaveLength(0);
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID; isHidden hides it', () => {
    expect(render(<Kbd id="k" keys="k" />).root.props.nativeID).toBe('k');
    const hidden = render(<Kbd id="k" keys="k" isHidden />).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: one text element named by the spoken keys', () => {
    const {tree, root} = render(<Kbd id="k" keys="mod+shift+n" />);
    expectAccessible(root, {
      role: 'text',
      label: 'Command, Shift, N',
      accessible: true,
    });
    expectSingleFocusable(tree.root);
  });

  it('spoken key names come from the strings catalog (localizable through the provider)', () => {
    const tree = renderWithTheme(<Kbd id="k" keys="mod+shift+n" />, {
      strings: {keyCommand: 'Befehl', keyShift: 'Umschalt'},
    });
    expectAccessible(findByTestID(tree.root, 'k'), {
      label: 'Befehl, Umschalt, N',
    });
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Kbd keys="mod+k" />);
    act(() => tree.update(themedElement(<Kbd keys="mod+j" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Kbd id="k" keys="k" />, root => [
      keyViews(root)[0]!,
      findByText(root, 'K'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Kbd id="k" keys="k" />);
    });
    expect(findByTestID(tree!.root, 'k')).toBeTruthy();
  });
});
