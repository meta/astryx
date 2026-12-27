// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn Popover never clamps over its own trigger: its FloatingSurface caps it to the roomier side (`capsContent`),
 * and its body (CappedBody) scrolls inside the cap with a bottom-edge fade while content remains below. Fractional heights
 * fit rather than reading as "fits neither side" (fit.test covers fitsIn); here the body's behaviour under a cap.
 */
import React from 'react';
import {StyleSheet, Text, TextInput} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  renderWithTheme,
  themedElement as renderWithThemeElement,
} from '../../../test/render';
import {boundOpacity, captureNativeScroll} from '../../../test/nativeScroll';
import {findByTestID, press, queryByTestID} from '../../../test/tree';
import {Button} from '../../Button/Button';
import {Popover} from '../Popover';
import {FloatingSurface, useFloatingMaxHeight} from './anchored';
import {CappedBody} from './cappedBody';

jest.mock('./anchored', () => ({
  ...jest.requireActual('./anchored'),
  useFloatingMaxHeight: jest.fn(() => undefined),
}));
const capMock = useFloatingMaxHeight as jest.MockedFunction<
  typeof useFloatingMaxHeight
>;

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  capMock.mockReturnValue(undefined);
});

const body = (fade = '#2b2b2bff') => (
  <CappedBody fadeColor={fade} testID="b">
    <Text>Shared with 4 people · edited 2 minutes ago</Text>
  </CappedBody>
);
const scrollOf = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      node.props.testID === 'b-scroll' &&
      typeof node.props.onContentSizeChange === 'function',
  )[0] as ReactTestInstance | undefined;

it('uncapped (the popover fits a side): no height limit and no scrolling', () => {
  const tree = renderWithTheme(body());
  mounted.push(tree);
  const scroll = scrollOf(tree)!;
  expect(StyleSheet.flatten(scroll.props.style)?.maxHeight).toBeUndefined();
  expect(scroll.props.scrollEnabled).toBe(false);
});

it('a cap appearing and lifting while open never remounts the body: a focused field keeps its focus and value', () => {
  const Field = () => {
    const [value, setValue] = React.useState('');
    return <TextInput testID="field" value={value} onChangeText={setValue} />;
  };
  const element = () => (
    <CappedBody fadeColor="#2b2b2bff" testID="b">
      <Field />
    </CappedBody>
  );
  const tree = renderWithTheme(element());
  mounted.push(tree);
  const field = () =>
    tree.root.findAll(
      node =>
        node.props.testID === 'field' &&
        typeof node.props.onChangeText === 'function',
    )[0]!;
  const before = field().instance;
  act(() => field().props.onChangeText('Hello'));
  capMock.mockReturnValue(120);
  act(() => tree.update(renderWithThemeElement(element())));
  expect(field().instance).toBe(before);
  expect(field().props.value).toBe('Hello');
  capMock.mockReturnValue(undefined);
  act(() => tree.update(renderWithThemeElement(element())));
  expect(field().instance).toBe(before);
  expect(field().props.value).toBe('Hello');
});

it('capped: the body scrolls inside the cap; the bottom fade shows while content remains below and thins natively to clear at the end', () => {
  capMock.mockReturnValue(120.4);
  const capture = captureNativeScroll();
  try {
    const tree = renderWithTheme(body());
    mounted.push(tree);
    const scroll = scrollOf(tree)!;
    expect(scroll).toBeDefined();
    expect(StyleSheet.flatten(scroll.props.style)).toMatchObject({
      maxHeight: 120.4,
    });
    // No JavaScript scroll handler: the offset is mapped natively onto the fade's value.
    expect(scroll.props.onScroll).toBeUndefined();
    act(() => scroll.props.onContentSizeChange(300, 360));
    const fade = () => findByTestID(tree.root, 'b-fade');
    const end = 360 - 120.4;
    expect(boundOpacity(fade())).toBe(1);
    act(() => capture.scrollTo({y: end / 2}));
    expect(boundOpacity(fade())).toBe(1);
    act(() => capture.scrollTo({y: end - 6}));
    expect(boundOpacity(fade())).toBeCloseTo(0.25);
    act(() => capture.scrollTo({y: end}));
    expect(boundOpacity(fade())).toBe(0);
  } finally {
    capture.restore();
  }
});

it('capped but the content fits the cap (fractional): no fade', () => {
  capMock.mockReturnValue(120.6);
  const tree = renderWithTheme(body());
  mounted.push(tree);
  act(() => scrollOf(tree)!.props.onContentSizeChange(300, 120.6));
  expect(queryByTestID(tree.root, 'b-fade')).toBeNull();
});

it('the drawn Popover asks its surface to cap (capsContent), never to clamp over its trigger', () => {
  const tree = renderWithTheme(
    <Popover id="p" label="Files" isOpen content={<Text>Inside</Text>}>
      <Button label="Open" />
    </Popover>,
  );
  mounted.push(tree);
  const surface = tree.root.findAll(node => node.type === FloatingSurface)[0];
  expect(surface).toBeDefined();
  expect(surface!.props.capsContent).toBe(true);
});

it('with the keyboard up, a tap on a control inside acts at once (keyboardShouldPersistTaps "handled"), capped or not', () => {
  for (const cap of [undefined, 120]) {
    capMock.mockReturnValue(cap);
    const onClick = jest.fn();
    const tree = renderWithTheme(
      <CappedBody fadeColor="#2b2b2bff" testID="b">
        <TextInput testID="field" />
        <Button id="save" label="Save" onClick={onClick} />
      </CappedBody>,
    );
    mounted.push(tree);
    expect(scrollOf(tree)!.props.keyboardShouldPersistTaps).toBe('handled');
    press(findByTestID(tree.root, 'save'));
    expect(onClick).toHaveBeenCalledTimes(1);
  }
});
