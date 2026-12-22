// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tests of src/internal/composition.tsx and src/internal/controlled.ts.
 */
import React from 'react';
import {
  Modal,
  Pressable as RNPressable,
  Text,
  TouchableHighlight,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import {Pressable} from '../platform/Pressable';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {findAllByRole} from '../../test/tree';
import {
  astryxPartOf,
  checkSlotChildren,
  resetSlotWarnings,
  usePosition,
  withPositions,
} from './composition';
import type {WithAstryxPart} from './composition';
import {resetControlledWarnings, useControlledWarning} from './controlled';

function mount(node: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(node);
  });
  return tree as ReactTestRenderer;
}

const Part: WithAstryxPart<(props: {label: string}) => React.JSX.Element> =
  Object.assign(
    function PartView({label}: {label: string}) {
      const position = usePosition();
      return (
        <Text accessibilityRole="text">{`${label}:${position ? `${position.index}/${position.count}` : 'none'}`}</Text>
      );
    },
    {astryxPart: 'Part'},
  );

function Other() {
  return <View />;
}

describe('withPositions / usePosition', () => {
  it('gives each child its index and the count, skipping null and false', () => {
    const tree = mount(
      <View>
        {withPositions([
          <Part key="a" label="a" />,
          null,
          false,
          <Part key="b" label="b" />,
          <Part key="c" label="c" />,
        ])}
      </View>,
    );
    expect(
      findAllByRole(tree.root, 'text').map(node => node.props.children),
    ).toEqual(['a:0/3', 'b:1/3', 'c:2/3']);
  });

  it('is null outside a positioned slot and keeps child keys stable across reorders', () => {
    const tree = mount(<Part label="solo" />);
    expect(findAllByRole(tree.root, 'text')[0]?.props.children).toBe(
      'solo:none',
    );
    const list = (order: string[]) => (
      <View>
        {withPositions(order.map(id => <Part key={id} label={id} />))}
      </View>
    );
    const ordered = mount(list(['x', 'y']));
    act(() => ordered.update(list(['y', 'x'])));
    expect(
      findAllByRole(ordered.root, 'text').map(node => node.props.children),
    ).toEqual(['y:0/2', 'x:1/2']);
  });
});

describe('checkSlotChildren', () => {
  beforeEach(() => resetSlotWarnings());

  it('reads the astryxPart marker', () => {
    expect(astryxPartOf(<Part label="a" />)).toBe('Part');
    expect(astryxPartOf(<Other />)).toBeUndefined();
    expect(astryxPartOf(<View />)).toBeUndefined();
  });

  it('is silent for documented parts, Fragments of them, whitespace and an app component that may wrap a part', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    function AppRow() {
      return <Part label="wrapped" />;
    }
    const MemoRow = React.memo(AppRow);
    const RefRow = React.forwardRef<unknown, object>(function RefRow() {
      return <Part label="ref" />;
    });
    checkSlotChildren(
      'Owner',
      'children',
      [
        <Part key="1" label="a" />,
        <React.Fragment key="2">
          <Part label="b" />
        </React.Fragment>,
        ' ',
        null,
        <AppRow key="3" />,
        <MemoRow key="4" />,
        <RefRow key="5" />,
      ],
      ['Part'],
    );
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('warns once per owner and slot for known non-parts: primitives, host elements, text and other library parts', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const OtherPart = Object.assign(() => null, {astryxPart: 'OtherPart'});
    checkSlotChildren(
      'Owner',
      'children',
      [
        <Other key="1" />,
        <View key="2" />,
        'loose',
        <OtherPart key="4" />,
        React.createElement('RCTView', {key: '5'}),
      ],
      ['Part'],
    );
    checkSlotChildren('Owner', 'children', <View />, ['Part']);
    checkSlotChildren('Owner', 'endContent', <View />, ['Part']);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0]?.[0]).toBe(
      'Owner: the children slot holds View, text, OtherPart, <RCTView>; it is documented to hold Part.',
    );
    warn.mockRestore();
  });

  it('knows the React Native primitives the library may not import by name (Pressable, Touchables, Modal), never the library Pressable', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    checkSlotChildren(
      'Owner',
      'children',
      [
        <RNPressable key="1" />,
        <TouchableOpacity key="2" />,
        <TouchableHighlight key="3">
          <View />
        </TouchableHighlight>,
        <TouchableWithoutFeedback key="4">
          <View />
        </TouchableWithoutFeedback>,
        <Modal key="5" />,
      ],
      ['Part'],
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toBe(
      'Owner: the children slot holds Pressable, TouchableOpacity, TouchableHighlight, TouchableWithoutFeedback, Modal; it is documented to hold Part.',
    );
    warn.mockClear();
    checkSlotChildren(
      'Owner',
      'other',
      <Pressable accessibilityRole="button" onPress={() => {}} />,
      ['Part'],
    );
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("wrappers: 'reject' also names an app component (a slot read statically)", () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    checkSlotChildren('Owner', 'children', <Other />, ['Part'], {
      wrappers: 'reject',
    });
    expect(warn.mock.calls[0]?.[0]).toBe(
      'Owner: the children slot holds Other; it is documented to hold Part.',
    );
    warn.mockRestore();
  });

  it('production: no check runs', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const scope = globalThis as unknown as {__DEV__: boolean};
    const dev = scope.__DEV__;
    scope.__DEV__ = false;
    try {
      checkSlotChildren(
        'Owner',
        'children',
        [<View key="1" />, 'loose'],
        ['Part'],
      );
    } finally {
      scope.__DEV__ = dev;
    }
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('useControlledWarning', () => {
  beforeEach(() => resetControlledWarnings());

  function Field({
    value,
    onChange,
  }: {
    value?: string;
    onChange?: (value: string) => void;
  }) {
    useControlledWarning('Field', {
      value,
      onChange,
      valueName: 'value',
      onChangeName: 'onChange',
    });
    return null;
  }

  it('warns once per component when value comes without onChange', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mount(<Field value="a" />);
    mount(<Field value="b" />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain(
      'Field: `value` was given without `onChange`',
    );
    warn.mockRestore();
  });

  it('is silent for a controlled pair and for no value', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mount(<Field value="a" onChange={() => {}} />);
    mount(<Field />);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
