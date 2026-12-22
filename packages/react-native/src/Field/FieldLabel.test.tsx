// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FieldLabel. These tests check what the view tree sets (words, colours, ids, accessibility properties), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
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
  findByTestID,
  findByText,
  isIconGlyph,
  queryByTestID,
} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {FieldLabel} from './FieldLabel';
import {FIELD_LABEL_CONTRACT} from './FieldLabel.contract';
import {examples} from './FieldLabel.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderLabel(
  node: React.ReactElement,
  options: Parameters<typeof renderWithTheme>[1] = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  return {tree, a: a as Astryx};
}

describe('FieldLabel', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults off; inputID and isGroupLabel are web-only', () => {
    for (const prop of [
      'isLabelHidden',
      'isDisabled',
      'isOptional',
      'isRequired',
    ] as const) {
      expect(FIELD_LABEL_CONTRACT.core[prop]?.default).toBe(false);
    }
    expect(FIELD_LABEL_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['inputID', 'isGroupLabel']),
    );
    expect(FIELD_LABEL_CONTRACT.core.labelIcon?.kind).toBe('icon');
  });

  it('draws the label in the label style and the description below in the supporting colour; ids land on the words', () => {
    const {tree, a} = renderLabel(
      <FieldLabel
        label="Plan"
        labelID="plan-label"
        description="Billed monthly"
        descriptionID="plan-help"
      />,
    );
    const label = findByText(tree.root, 'Plan');
    expect(label.props.nativeID).toBe('plan-label');
    // Core FieldLabel: the label size in the medium weight and the secondary ink.
    expect(flattenedStyle(label).color).toBe(a.tokens.color.textSecondary);
    expect(flattenedStyle(label).fontSize).toBe(a.tokens.font.label.size);
    expect(flattenedStyle(label).fontWeight).toBe(
      `${a.tokens.font.weight.medium}`,
    );
    const description = findByText(tree.root, 'Billed monthly');
    expect(description.props.nativeID).toBe('plan-help');
    expect(flattenedStyle(description).color).toBe(
      a.tokens.color.textSecondary,
    );
  });

  it('optional/required: one localized word (required wins); disabled dims by colour, never opacity', () => {
    expect(
      findByText(
        renderLabel(<FieldLabel label="x" isOptional />).tree.root,
        'optional',
      ),
    ).toBeTruthy();
    const both = renderLabel(<FieldLabel label="x" isOptional isRequired />)
      .tree.root;
    expect(findByText(both, 'required')).toBeTruthy();
    expect(() => findByText(both, 'optional')).toThrow();
    const {tree, a} = renderLabel(<FieldLabel label="Off" isDisabled />);
    const style = flattenedStyle(findByText(tree.root, 'Off'));
    expect(style.color).toBe(a.tokens.color.textDisabled);
    expect(style.opacity).toBeUndefined();
    const localized = renderLabel(<FieldLabel label="x" isRequired />, {
      strings: {required: 'obligatoire'},
    }).tree.root;
    expect(findByText(localized, 'obligatoire')).toBeTruthy();
  });

  it('label icon is decorative; the tooltip trigger meets the floor and is registered', () => {
    const {tree} = renderLabel(
      <FieldLabel label="x" labelIcon="info" labelTooltip="Why we ask" />,
    );
    const icons = tree.root.findAll(node => isIconGlyph(node), {deep: true});
    expect(icons).toHaveLength(2);
    for (const icon of icons) {
      expect(icon.props.accessibilityElementsHidden).toBe(true);
    }
    expect(findByText(tree.root, 'Why we ask')).toBeTruthy();
  });

  it('isLabelHidden keeps the label and description for screen readers only', () => {
    const {tree} = renderLabel(
      <FieldLabel
        label="Search"
        description="Orders and customers"
        isLabelHidden
      />,
    );
    const label = findByText(tree.root, 'Search');
    expect(label.props.accessible).toBe(true);
    expect(flattenedStyle(label).position).toBe('absolute');
    expect(findByText(tree.root, 'Orders and customers').props.accessible).toBe(
      true,
    );
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    const shown = findByTestID(
      renderLabel(<FieldLabel id="l" label="x" />).tree.root,
      'l',
    );
    expect(shown.props.nativeID).toBe('l');
    const hidden = findByTestID(
      renderLabel(<FieldLabel id="l" label="x" isHidden />).tree.root,
      'l',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: the words are read on their own (not merged into the root); no announcement', () => {
    const tree = renderWithTheme(<FieldLabel id="l" label="Plan" />);
    const root = findByTestID(tree.root, 'l');
    expect(root.props.accessibilityLabel).toBeUndefined();
    expectAccessible(findByText(tree.root, 'Plan'), {});
    expect(
      findByText(tree.root, 'Plan').props.accessibilityElementsHidden,
    ).toBeUndefined();
    act(() =>
      tree.update(themedElement(<FieldLabel id="l" label="Plan" isRequired />)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <FieldLabel label="Words" description="More words" />,
      root => [findByText(root, 'Words'), findByText(root, 'More words')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<FieldLabel id="l" label="x" />);
    });
    expect(queryByTestID(tree!.root, 'l')).toBeTruthy();
  });
});
