// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * sameProps: the structural comparator behind AppHeader's memoized variants — the same content in new arrays, objects and
 * elements is the same; any changed value, function or instance is not; depth and cycles are bounded.
 */
import React from 'react';
import {Animated} from 'react-native';
import {sameProps} from './sameProps';

const noop = () => undefined;

function Mark(_props: {
  size?: number;
  ref?: React.Ref<null>;
}): React.JSX.Element | null {
  return null;
}

describe('sameProps', () => {
  it('the same content in new arrays and objects is the same (an app store update rebuilding item arrays)', () => {
    const item = (label: string) => ({
      id: label,
      label,
      icon: 'funnel',
      onClick: noop,
      menu: [{label: 'Images', isChecked: true, onClick: noop}],
    });
    expect(
      sameProps(
        {
          title: 'Library',
          controls: [item('Filter'), item('Display')],
          search: {placeholder: 'Search', onPress: noop},
        },
        {
          title: 'Library',
          controls: [item('Filter'), item('Display')],
          search: {placeholder: 'Search', onPress: noop},
        },
      ),
    ).toBe(true);
  });

  it('a changed value anywhere is not: a label, a nested menu row, a count, a length, an absent key', () => {
    const base = {
      title: 'Library',
      controls: [
        {id: 'f', label: 'Filter', menu: [{label: 'Images', isChecked: false}]},
      ],
    };
    expect(sameProps(base, {...base, title: 'Places'})).toBe(false);
    expect(
      sameProps(base, {
        title: 'Library',
        controls: [
          {
            id: 'f',
            label: 'Filter',
            menu: [{label: 'Images', isChecked: true}],
          },
        ],
      }),
    ).toBe(false);
    expect(
      sameProps(base, {
        title: 'Library',
        controls: [...base.controls, {id: 'g', label: 'Grid', menu: []}],
      }),
    ).toBe(false);
    expect(
      sameProps<Record<string, unknown>>(
        {a: 1, b: undefined},
        {a: 1, c: undefined},
      ),
    ).toBe(false);
    expect(
      sameProps<Record<string, unknown>>({a: [1, 2]}, {a: {0: 1, 1: 2}}),
    ).toBe(false);
    expect(sameProps({a: NaN}, {a: NaN})).toBe(true);
  });

  it('functions and instances by identity (a new press handler or scroll value re-renders)', () => {
    const scrollY = new Animated.Value(0);
    expect(sameProps({onPress: noop, scrollY}, {onPress: noop, scrollY})).toBe(
      true,
    );
    expect(sameProps({onPress: noop}, {onPress: () => undefined})).toBe(false);
    expect(sameProps({scrollY}, {scrollY: new Animated.Value(0)})).toBe(false);
    expect(sameProps({at: new Date(0)}, {at: new Date(0)})).toBe(false);
  });

  it('elements by type, key and props (an inline `mark={<Mark />}` is the same mark)', () => {
    expect(sameProps({mark: <Mark />}, {mark: <Mark />})).toBe(true);
    expect(
      sameProps({mark: <Mark size={2} />}, {mark: <Mark size={2} />}),
    ).toBe(true);
    expect(
      sameProps({mark: <Mark size={2} />}, {mark: <Mark size={3} />}),
    ).toBe(false);
    expect(sameProps({mark: <Mark key="a" />}, {mark: <Mark key="b" />})).toBe(
      false,
    );
    expect(sameProps({mark: <Mark />}, {mark: <React.Fragment />})).toBe(false);
    expect(
      sameProps<Record<string, unknown>>(
        {mark: <Mark />},
        {mark: {type: Mark, props: {}}},
      ),
    ).toBe(false);
  });

  it("a ref compares by identity, at the top level and in an element's props (a new ref must be attached even while it holds what the old one held)", () => {
    const refA = React.createRef<null>();
    const refB = React.createRef<null>();
    expect(sameProps({ref: refA}, {ref: refA})).toBe(true);
    expect(sameProps({ref: refA}, {ref: refB})).toBe(false);
    expect(
      sameProps({mark: <Mark ref={refA} />}, {mark: <Mark ref={refA} />}),
    ).toBe(true);
    expect(
      sameProps({mark: <Mark ref={refA} />}, {mark: <Mark ref={refB} />}),
    ).toBe(false);
  });

  it('a cycle or a very deep value ends (it compares by identity past the depth bound, so it just re-renders)', () => {
    const a: Record<string, unknown> = {name: 'a'};
    a.self = a;
    const b: Record<string, unknown> = {name: 'a'};
    b.self = b;
    expect(sameProps(a, a)).toBe(true);
    expect(sameProps(a, b)).toBe(false);
    const deep = (n: number): unknown =>
      n === 0 ? 'leaf' : {next: deep(n - 1)};
    expect(sameProps({v: deep(3)}, {v: deep(3)})).toBe(true);
    expect(sameProps({v: deep(20)}, {v: deep(20)})).toBe(false);
  });
});
