// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tests of src/internal/base.ts and src/internal/size.ts, interaction.ts. They check what a view sets, not
 * what VoiceOver or TalkBack read.
 */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {findByTestID, queryByTestID} from '../../test/tree';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from './base';
import {FormInteractionContext, useFormInteraction} from './interaction';
import {SlotSizeContext, useSlotSize} from './size';
import type {SlotSize} from './size';

function mount(node: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(node);
  });
  return tree as ReactTestRenderer;
}

function Target(props: RNBaseProps & {children?: React.ReactNode}) {
  const base = baseTargetProps(props);
  return (
    <View {...base} style={[{flexDirection: 'row'}, base.style]}>
      {props.children}
    </View>
  );
}

describe('baseTargetProps', () => {
  it('returns nothing for no base props and for an empty id', () => {
    expect(baseTargetProps({})).toEqual({});
    expect(baseTargetProps({id: ''})).toEqual({});
    expect(baseTargetProps({isHidden: false})).toEqual({});
  });

  it('maps id to testID and nativeID', () => {
    expect(baseTargetProps({id: 'save'})).toEqual({
      testID: 'save',
      nativeID: 'save',
    });
  });

  it('hides from layout and both accessibility trees without unmounting', () => {
    expect(baseTargetProps({id: 'x', isHidden: true})).toEqual({
      testID: 'x',
      nativeID: 'x',
      style: {display: 'none'},
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    const tree = mount(
      <Target id="t" isHidden>
        <Text>inside</Text>
      </Target>,
    );
    const node = findByTestID(tree.root, 't');
    expect(StyleSheet.flatten(node.props.style)).toEqual({
      flexDirection: 'row',
      display: 'none',
    });
    expect(node.props.accessibilityElementsHidden).toBe(true);
    expect(node.props.importantForAccessibility).toBe('no-hide-descendants');
    act(() => tree.update(<Target id="t" />));
    expect(
      StyleSheet.flatten(findByTestID(tree.root, 't').props.style),
    ).toEqual({flexDirection: 'row'});
    expect(queryByTestID(tree.root, 'missing')).toBeNull();
  });
});

describe('useSlotSize', () => {
  function Probe({
    size,
    fallback = 'md',
  }: {
    size?: SlotSize;
    fallback?: SlotSize;
  }) {
    return <Text testID="probe">{useSlotSize(size, fallback)}</Text>;
  }
  const read = (tree: ReactTestRenderer) =>
    findByTestID(tree.root, 'probe').props.children;

  it('uses the explicit prop, then the owner slot size, then the default', () => {
    expect(read(mount(<Probe fallback="lg" />))).toBe('lg');
    expect(
      read(
        mount(
          <SlotSizeContext.Provider value="sm">
            <Probe fallback="lg" />
          </SlotSizeContext.Provider>,
        ),
      ),
    ).toBe('sm');
    expect(
      read(
        mount(
          <SlotSizeContext.Provider value="sm">
            <Probe size="md" fallback="lg" />
          </SlotSizeContext.Provider>,
        ),
      ),
    ).toBe('md');
  });
});

describe('useFormInteraction', () => {
  it('is a no-op without a provider and reaches the provider when present', () => {
    let seen: ReturnType<typeof useFormInteraction> | undefined;
    function Field() {
      seen = useFormInteraction();
      return null;
    }
    mount(<Field />);
    expect(() => seen?.markInteracted()).not.toThrow();
    const markInteracted = jest.fn();
    mount(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <Field />
      </FormInteractionContext.Provider>,
    );
    seen?.markInteracted();
    expect(markInteracted).toHaveBeenCalledTimes(1);
  });
});
