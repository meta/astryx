// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InputGroup. These tests check what the view tree sets (shared border, grouped input props, names, announcement
 * calls), not what VoiceOver or TalkBack read or what a device draws.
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
  findAllByRole,
  findByTestID,
  findByText,
  queryByTestID,
} from '../../test/tree';
import {Button} from '../Button/Button';
import {NumberInput} from '../NumberInput/NumberInput';
import {TextInput} from '../TextInput/TextInput';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {InputGroup} from './InputGroup';
import {INPUT_GROUP_CONTRACT} from './InputGroup.contract';
import {examples} from './InputGroup.examples';
import {InputGroupText} from './InputGroupText';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderGroup(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, a: a as Astryx};
}

const url = (extra: Partial<React.ComponentProps<typeof InputGroup>> = {}) => (
  <InputGroup id="g" label="Website" {...extra}>
    <InputGroupText>https://</InputGroupText>
    <TextInput
      id="t"
      label="Address"
      value="example.com"
      onChange={() => undefined}
    />
  </InputGroup>
);

describe('InputGroup', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: md by default; base props on the container row; data-testid web-only', () => {
    expect(INPUT_GROUP_CONTRACT.core.size?.default).toBe('md');
    expect(INPUT_GROUP_CONTRACT.baseTarget).toBe('container');
    expect(INPUT_GROUP_CONTRACT.webOnly).toContain('data-testid');
  });

  it('draws one shared border; the grouped input drops its own border and field shell', () => {
    const {tree, a} = renderGroup(url());
    const row = findByTestID(tree.root, 'g');
    expect(flattenedStyle(row).borderWidth).toBe(a.tokens.size.borderWidth);
    expect(flattenedStyle(row).minHeight).toBe(
      a.scaled(a.tokens.size.elementMd),
    );
    expect(() => findByText(tree.root, 'Address')).toThrow();
    const input = findByTestID(tree.root, 't');
    const box = input.parent!.parent!;
    expect(flattenedStyle(box).borderWidth ?? 0).toBe(0);
  });

  it('the grouped input is named "group label, own label" and inherits the group description, required and status', () => {
    const {tree} = renderGroup(
      url({
        description: 'Public page',
        isRequired: true,
        status: {type: 'error', message: 'Bad domain'},
      }),
    );
    expectAccessible(findByTestID(tree.root, 't'), {
      label: 'Website, Address, required, Bad domain, invalid',
      hint: 'Public page',
    });
    expect(
      findByText(tree.root, 'Website').props.accessibilityElementsHidden,
    ).toBe(true);
    expect(findByText(tree.root, 'Bad domain')).toBeTruthy();
  });

  it('size and disabled reach the parts; status colours the shared border; focus draws the ring on the group', () => {
    const disabled = renderGroup(url({isDisabled: true}));
    expect(findByTestID(disabled.tree.root, 't').props.editable).toBe(false);
    expect(
      flattenedStyle(findByTestID(disabled.tree.root, 'g')).backgroundColor,
    ).toBe(disabled.a.tokens.color.backgroundMuted);
    const status = renderGroup(url({status: {type: 'warning'}}));
    expect(
      flattenedStyle(findByTestID(status.tree.root, 'g')).borderColor,
    ).toBe(status.a.tokens.color.borderWarning);
    const focused = renderGroup(url());
    act(() =>
      findByTestID(focused.tree.root, 't').props.onFocus({nativeEvent: {}}),
    );
    expect(
      flattenedStyle(findByTestID(focused.tree.root, 'g')).outlineColor,
    ).toBe(focused.a.tokens.focus.outlineColor);
    // The grouped box draws no ring of its own; a touch focus leaves the group with the accent border only.
    const touched = renderGroup(url());
    const row = () => findByTestID(touched.tree.root, 'g');
    act(() => row().props.onTouchStart());
    act(() =>
      findByTestID(touched.tree.root, 't').props.onFocus({nativeEvent: {}}),
    );
    expect(flattenedStyle(row()).borderColor).toBe(
      touched.a.tokens.color.accent,
    );
    expect(flattenedStyle(row()).outlineColor).toBeUndefined();
    const large = renderGroup(
      <InputGroup label="Price" size="lg">
        <NumberInput
          id="n"
          label="Amount"
          value={1}
          onChange={() => undefined}
        />
        <Button label="Apply" onClick={() => undefined} />
      </InputGroup>,
    );
    expect(findAllByRole(large.tree.root, 'button')).toHaveLength(1);
    expect(findByTestID(large.tree.root, 'n').props.accessibilityLabel).toBe(
      'Price, Amount',
    );
  });

  it('base props: id → testID + nativeID on the row; isHidden hides the row and the field', () => {
    expect(findByTestID(renderGroup(url()).tree.root, 'g').props.nativeID).toBe(
      'g',
    );
    const hidden = findByTestID(
      renderGroup(url({isHidden: true})).tree.root,
      'g',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces the group status once when it appears', () => {
    const tree = renderWithTheme(url());
    act(() =>
      tree.update(
        themedElement(url({status: {type: 'error', message: 'Bad domain'}})),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Bad domain']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(url(), root => [findByTestID(root, 'g')]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(url());
    });
    expect(queryByTestID(tree!.root, 'g')).toBeTruthy();
  });
});
