// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Field. These tests check what the view tree sets (layout order, words, status, accessibility properties,
 * announcement calls), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, queryByTestID} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Field} from './Field';
import {FIELD_CONTRACT} from './Field.contract';
import {examples} from './Field.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

const control = (
  <View testID="control" accessible accessibilityLabelledBy="email-label" />
);

function renderField(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, a: a as Astryx};
}

/** Host nodes in tree order that carry text or the control's testID. */
function order(root: renderer.ReactTestInstance): string[] {
  return root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        ((node.type as unknown) === 'Text' || node.props.testID === 'control'),
      {deep: true},
    )
    .map(node =>
      node.props.testID === 'control'
        ? '[control]'
        : node.children.filter(child => typeof child === 'string').join(''),
    )
    .filter(Boolean);
}

describe('Field', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: attached status by default; web-only label wiring and width', () => {
    expect(FIELD_CONTRACT.core.statusVariant?.default).toBe('attached');
    expect(FIELD_CONTRACT.core.children?.required).toBe(true);
    expect(FIELD_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['inputID', 'isGroupLabel', 'width']),
    );
  });

  it('lays out label, description, control, status in core order; ids land on the words', () => {
    const {tree} = renderField(
      <Field
        label="Email"
        labelID="email-label"
        description="Work address"
        descriptionID="email-help"
        status={{
          type: 'error',
          message: 'Required',
          messageID: 'email-status',
        }}>
        {control}
      </Field>,
    );
    expect(order(tree.root)).toEqual([
      'Email',
      'Work address',
      '[control]',
      'Required',
    ]);
    expect(findByText(tree.root, 'Email').props.nativeID).toBe('email-label');
    expect(findByText(tree.root, 'Work address').props.nativeID).toBe(
      'email-help',
    );
    expect(findByTestID(tree.root, 'email-status')).toBeTruthy();
  });

  it('statusVariant: attached joins the box (square top), detached floats with an icon, tooltip draws no box but keeps the words', () => {
    const attached = renderField(
      <Field
        label="x"
        status={{type: 'warning', message: 'Check', messageID: 's'}}>
        {control}
      </Field>,
    );
    expect(
      flattenedStyle(findByTestID(attached.tree.root, 's'))
        .borderTopStartRadius,
    ).toBe(0);
    const detached = renderField(
      <Field
        label="x"
        status={{type: 'warning', message: 'Check', messageID: 's'}}
        statusVariant="detached">
        {control}
      </Field>,
    );
    expect(
      flattenedStyle(findByTestID(detached.tree.root, 's')).marginTop,
    ).toBe(detached.a.tokens.space.s1);
    const tooltip = renderField(
      <Field
        label="x"
        status={{type: 'error', message: 'Check', messageID: 's'}}
        statusVariant="tooltip">
        {control}
      </Field>,
    );
    const words = findByTestID(tooltip.tree.root, 's');
    expect(flattenedStyle(words).position).toBe('absolute');
    expect(flattenedStyle(words).backgroundColor).toBeUndefined();
  });

  it('isDisabled dims the label by colour; isLabelHidden keeps it for screen readers', () => {
    const {tree, a} = renderField(
      <Field label="Off" isDisabled>
        {control}
      </Field>,
    );
    expect(flattenedStyle(findByText(tree.root, 'Off')).color).toBe(
      a.tokens.color.textDisabled,
    );
    const hidden = renderField(
      <Field label="Search" isLabelHidden>
        {control}
      </Field>,
    ).tree.root;
    expect(flattenedStyle(findByText(hidden, 'Search')).position).toBe(
      'absolute',
    );
  });

  it('base props: id → testID + nativeID on the root; isHidden hides the field', () => {
    expect(
      findByTestID(
        renderField(
          <Field id="f" label="x">
            {control}
          </Field>,
        ).tree.root,
        'f',
      ).props.nativeID,
    ).toBe('f');
    const hidden = findByTestID(
      renderField(
        <Field id="f" label="x" isHidden>
          {control}
        </Field>,
      ).tree.root,
      'f',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: label, control and status stay separate elements; the root carries no label', () => {
    const {tree} = renderField(
      <Field id="f" label="Email" status={{type: 'error', message: 'Required'}}>
        {control}
      </Field>,
    );
    expect(
      findByTestID(tree.root, 'f').props.accessibilityLabel,
    ).toBeUndefined();
    expect(
      findByText(tree.root, 'Email').props.accessibilityElementsHidden,
    ).toBeUndefined();
    expect(findByTestID(tree.root, 'control').props.accessible).toBe(true);
  });

  it('announces a status once when it appears (conditional mount is safe), not at mount or for the same words', () => {
    const tree = renderWithTheme(
      <Field label="x" status={{type: 'error', message: 'Already there'}}>
        {control}
      </Field>,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() => tree.update(themedElement(<Field label="x">{control}</Field>)));
    act(() =>
      tree.update(
        themedElement(
          <Field label="x" status={{type: 'warning', message: 'Weak'}}>
            {control}
          </Field>,
        ),
      ),
    );
    act(() =>
      tree.update(
        themedElement(
          <Field label="x" status={{type: 'warning', message: 'Weak'}}>
            {control}
          </Field>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Weak']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Field
        label="Words"
        description="More"
        status={{type: 'error', message: 'Bad', messageID: 's'}}>
        {control}
      </Field>,
      root => [
        findByText(root, 'Words'),
        findByText(root, 'More'),
        findByTestID(root, 's'),
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Field id="f" label="x">
          {control}
        </Field>,
      );
    });
    expect(queryByTestID(tree!.root, 'f')).toBeTruthy();
  });
});
