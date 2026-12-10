// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomSheet's footer is a row (BottomSheet.styles `body.footer`): a `width="fill"` Button there spans the footer's
 * content width, and a content-width one keeps its own size beside it, on every footer: the native iOS sheet, the drawn
 * sheet's keyboard-riding footer (tall, iOS and Android) and its resting footer (hug). Regression:
 * the footer published no stack direction, so a fill Button took the
 * column placement (`alignSelf: 'stretch'`, the row's cross axis) and drew at its intrinsic width at the leading edge.
 * Layout itself is Yoga's; these tests check the style the footer's children are given.
 */
import React from 'react';
import {Platform, Text, View} from 'react-native';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {
  PresentationHostProvider,
  type PresentationHost,
  type PresentationHostProps,
} from '../platform/presentationHost';
import {BottomSheet as IOSBottomSheet} from './BottomSheet.ios';
import {BottomSheet as AndroidBottomSheet} from './BottomSheet.android';
import type {BottomSheetProps} from './BottomSheet';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

function MockHost(props: PresentationHostProps): React.JSX.Element {
  return <View testID="mock-sheet-host">{props.children}</View>;
}
const host: PresentationHost = {
  isAvailable: () => true,
  version: () => null,
  supports: kind => kind === 'sheet',
  component: MockHost,
};

const footer = (
  <>
    <Button
      id="cancel"
      label="Cancel"
      variant="secondary"
      onClick={() => undefined}
    />
    <Button
      id="done"
      label="Done"
      size="lg"
      width="fill"
      onClick={() => undefined}
    />
  </>
);

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});

type Sheet = (props: BottomSheetProps) => React.JSX.Element | null;
function mountDrawn(Sheet: Sheet, props: Partial<BottomSheetProps>) {
  const tree = renderWithTheme(
    <Sheet
      id="s"
      label="Places"
      isOpen
      onOpenChange={jest.fn()}
      footer={footer}
      {...props}>
      <Text>Body</Text>
    </Sheet>,
  );
  mounted.push(tree);
  act(() => jest.runAllTimers());
  return tree;
}

function expectFooterRow(tree: ReactTestRenderer) {
  // The footer is the row both buttons sit in.
  expect(
    flattenedStyle(findByTestID(tree.root, 's-footer')).flexDirection,
  ).toBe('row');
  const done = flattenedStyle(findByTestID(tree.root, 'done'));
  const cancel = flattenedStyle(findByTestID(tree.root, 'cancel'));
  // Fill grows along the row (never just the cross-axis stretch, which leaves it at its intrinsic width).
  expect(done.flexGrow).toBe(1);
  expect(done.alignSelf).not.toBe('stretch');
  // A content-width sibling keeps its own width: it neither grows nor stretches.
  expect(cancel.flexGrow ?? 0).toBe(0);
  expect(cancel.alignSelf).not.toBe('stretch');
}

describe('BottomSheet footer: a fill Button spans the footer row', () => {
  it('iOS native sheet (the footer in the keyboard dock)', () => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        themedElement(
          <PresentationHostProvider host={host}>
            <IOSBottomSheet
              id="s"
              label="Places"
              isOpen
              onOpenChange={jest.fn()}
              height="tall"
              footer={footer}>
              <Text>Body</Text>
            </IOSBottomSheet>
          </PresentationHostProvider>,
        ),
      );
    });
    mounted.push(tree);
    expect(findByTestID(tree.root, 'mock-sheet-host')).toBeTruthy();
    expectFooterRow(tree);
  });

  it('drawn sheet, tall (the keyboard-riding footer)', () => {
    expectFooterRow(mountDrawn(IOSBottomSheet, {height: 'tall'}));
  });

  it('drawn sheet, hug (the resting footer)', () => {
    expectFooterRow(mountDrawn(IOSBottomSheet, {height: 'hug'}));
  });

  it('Android drawn sheet, tall and hug', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    expectFooterRow(mountDrawn(AndroidBottomSheet, {height: 'tall'}));
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
    expectFooterRow(mountDrawn(AndroidBottomSheet, {height: 'hug'}));
    os.restore();
  });
});
