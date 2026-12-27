// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomSheet library additions (gap wave 2): `detentIndex` + `onDetentChange` (the stop, tallest first), the pinned
 * `header`, `onDismissAttempt`, and the body's `keyboardShouldPersistTaps`, on the drawn sheet and through the native
 * presentation-host seam (a recording mock host). Drags go through the responder model (test/responder.ts). These tests
 * check what the views claim and set, not how a drag feels, what UIKit does with the host props, or what VoiceOver reads.
 */
import React from 'react';
import {Dimensions, ScrollView, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID, findByText} from '../../test/tree';
import {
  PresentationHostProvider,
  type PresentationHost,
  type PresentationHostProps,
} from '../platform/presentationHost';
import {TextInput} from '../TextInput/TextInput';
import {BottomSheet, type BottomSheetProps} from './BottomSheet';
import {BottomSheet as IOSBottomSheet} from './BottomSheet.ios';
import {BOTTOM_SHEET_CONTRACT} from './BottomSheet.contract';
import {SHEET_HEIGHT_FRACTION} from './BottomSheet.styles';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const H = Dimensions.get('window').height;
const TALL = H * SHEET_HEIGHT_FRACTION.tall;
/** A tall sheet with stops at half and a fifth of the window: 0, HALF, PEEK below fully open. */
const HALF = TALL - H / 2;
const PEEK = TALL - H * 0.2;

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});
function mount(props: Partial<BottomSheetProps> = {}) {
  const onOpenChange = jest.fn();
  const element = (next: Partial<BottomSheetProps>) => (
    <BottomSheet
      id="s"
      label="Places"
      isOpen
      onOpenChange={onOpenChange}
      height="tall"
      snapPoints={[0.5, 0.2]}
      {...next}>
      <Text>Body</Text>
    </BottomSheet>
  );
  const tree = renderWithTheme(element(props));
  mounted.push(tree);
  act(() => jest.runAllTimers());
  const update = (next: Partial<BottomSheetProps>) => {
    act(() => tree.update(themedElement(element({...props, ...next}))));
    act(() => jest.runAllTimers());
  };
  return {tree, onOpenChange, update};
}
const offsetOf = (tree: ReactTestRenderer) =>
  (
    flattenedStyle(findByTestID(tree.root, 's')).transform as Array<{
      translateY: number;
    }>
  )[0]!.translateY;
const settle = () => act(() => jest.runAllTimers());
const handle = (tree: ReactTestRenderer) => findByTestID(tree.root, 's-handle');
const scrollOf = (tree: ReactTestRenderer) =>
  tree.root.findAllByType(ScrollView)[0]!;
const within = (ancestor: ReactTestInstance, node: ReactTestInstance) => {
  for (let at: ReactTestInstance | null = node; at; at = at.parent) {
    if (at === ancestor) {
      return true;
    }
  }
  return false;
};

describe('BottomSheet library additions: contract', () => {
  it('header, detentIndex, onDetentChange and onDismissAttempt are core props on every platform view', () => {
    for (const name of [
      'header',
      'detentIndex',
      'onDetentChange',
      'onDismissAttempt',
    ]) {
      expect(BOTTOM_SHEET_CONTRACT.core[name]).toBeDefined();
    }
    expect(BOTTOM_SHEET_CONTRACT.divergesFromUpstream).toEqual(
      expect.arrayContaining([
        'header',
        'detentIndex',
        'onDetentChange',
        'onDismissAttempt',
      ]),
    );
  });
});

describe('BottomSheet detentIndex (drawn)', () => {
  it('opens at the asked-for stop (tallest first), not at the tallest', () => {
    expect(offsetOf(mount({detentIndex: 2}).tree)).toBeCloseTo(PEEK);
    expect(offsetOf(mount({detentIndex: 1}).tree)).toBeCloseTo(HALF);
    // Omitted: the first snap point (0.5 here, the half stop), as the native sheet opens (M2).
    expect(offsetOf(mount().tree)).toBeCloseTo(HALF);
    expect(offsetOf(mount({detentIndex: 0}).tree)).toBe(0);
  });

  it('a new detentIndex moves the sheet there and is not reported back; out-of-range values clamp', () => {
    const onDetentChange = jest.fn();
    const {tree, update} = mount({detentIndex: 2, onDetentChange});
    update({detentIndex: 0});
    expect(offsetOf(tree)).toBeCloseTo(0);
    update({detentIndex: 9});
    expect(offsetOf(tree)).toBeCloseTo(PEEK);
    expect(onDetentChange).not.toHaveBeenCalled();
  });

  it('a drag the person releases on another stop is reported with its index; settling back reports nothing', () => {
    const onDetentChange = jest.fn();
    const {tree} = mount({detentIndex: 0, onDetentChange});
    finger(handle(tree), 200, 100)
      .move(200, 110)
      .drag(200, 100 + HALF - 20, 1200)
      .release();
    settle();
    expect(offsetOf(tree)).toBeCloseTo(HALF);
    expect(onDetentChange).toHaveBeenCalledTimes(1);
    expect(onDetentChange).toHaveBeenCalledWith(1);
    finger(handle(tree), 200, 300)
      .move(200, 305)
      .drag(200, 320, 1500)
      .release();
    settle();
    expect(onDetentChange).toHaveBeenCalledTimes(1);
  });

  it("a screen reader's adjust on the height control reports the new stop", () => {
    const onDetentChange = jest.fn();
    const {tree} = mount({onDetentChange, detentIndex: 0});
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    expect(onDetentChange).toHaveBeenLastCalledWith(1);
    act(() =>
      findByTestID(tree.root, 's-height').props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    expect(onDetentChange).toHaveBeenLastCalledWith(0);
  });
});

describe('BottomSheet header (drawn)', () => {
  it('sits above the scrolling body, outside its ScrollView, and a drag on it moves the sheet', () => {
    const {tree} = mount({header: <Text>Search Maps</Text>, detentIndex: 1});
    const header = findByTestID(tree.root, 's-header');
    expect(within(header, findByText(tree.root, 'Search Maps'))).toBe(true);
    expect(within(scrollOf(tree), header)).toBe(false);
    expect(within(scrollOf(tree), findByText(tree.root, 'Body'))).toBe(true);
    const drag = finger(findByText(tree.root, 'Search Maps'), 200, 400);
    drag.move(200, 390).drag(200, 400 - HALF, 1200);
    expect(drag.responder()?.props.testID).toBe('s');
    drag.release();
    settle();
    expect(offsetOf(tree)).toBeCloseTo(0);
  });

  it('the body keeps taps on its controls while the keyboard is up (keyboardShouldPersistTaps="handled")', () => {
    const {tree} = mount({
      header: (
        <TextInput
          label="Search"
          isLabelHidden
          value=""
          onChange={() => undefined}
        />
      ),
    });
    expect(scrollOf(tree).props.keyboardShouldPersistTaps).toBe('handled');
  });
});

describe('BottomSheet onDismissAttempt (drawn)', () => {
  it('a form sheet swiped past the dismiss line reports the attempt, stays open and rubber-bands back', () => {
    const onDismissAttempt = jest.fn();
    const {tree, onOpenChange} = mount({
      purpose: 'form',
      snapPoints: [],
      height: 'capped',
      onDismissAttempt,
    });
    finger(handle(tree), 200, 100)
      .move(200, 110)
      .drag(200, 100 + H * 0.6, 1500)
      .release();
    settle();
    expect(onDismissAttempt).toHaveBeenCalledTimes(1);
    expect(onDismissAttempt).toHaveBeenCalledWith({reason: 'swipe'});
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(offsetOf(tree)).toBeCloseTo(0);
  });

  it('a short pull is no attempt; a scrim tap on a form sheet is one', () => {
    const onDismissAttempt = jest.fn();
    const {tree, onOpenChange} = mount({
      purpose: 'form',
      snapPoints: [],
      height: 'capped',
      onDismissAttempt,
    });
    finger(handle(tree), 200, 100)
      .move(200, 110)
      .drag(200, 130, 1500)
      .release();
    settle();
    expect(onDismissAttempt).not.toHaveBeenCalled();
    act(() => findByTestID(tree.root, 's-scrim').props.onResponderRelease());
    expect(onDismissAttempt).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('with onDismissAttempt a body drag can make the attempt even without snap points', () => {
    const onDismissAttempt = jest.fn();
    const {tree} = mount({
      purpose: 'form',
      snapPoints: [],
      height: 'capped',
      onDismissAttempt,
    });
    const drag = finger(findByText(tree.root, 'Body'), 200, 300);
    drag.move(200, 310).drag(200, 300 + H * 0.6, 1500);
    expect(drag.responder()?.props.testID).toBe('s');
    drag.release();
    settle();
    expect(onDismissAttempt).toHaveBeenCalledTimes(1);
  });

  it('an info sheet still dismisses (no attempt)', () => {
    const onDismissAttempt = jest.fn();
    const {tree, onOpenChange} = mount({
      snapPoints: [],
      height: 'capped',
      onDismissAttempt,
    });
    finger(handle(tree), 200, 100)
      .move(200, 110)
      .drag(200, 100 + H * 0.6, 1500)
      .release();
    settle();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onDismissAttempt).not.toHaveBeenCalled();
  });
});

describe('BottomSheet library additions on the native path (iOS view, recording host)', () => {
  const seen: PresentationHostProps[] = [];
  function MockHost(props: PresentationHostProps): React.JSX.Element {
    seen.push(props);
    return <View testID="mock-sheet-host">{props.children}</View>;
  }
  const host: PresentationHost = {
    isAvailable: () => true,
    supports: kind => kind === 'sheet',
    component: MockHost,
  };
  afterEach(() => {
    seen.length = 0;
  });
  function mountNative(props: Partial<BottomSheetProps>) {
    const element = (next: Partial<BottomSheetProps>) => (
      <PresentationHostProvider host={host}>
        <IOSBottomSheet
          id="s"
          label="Places"
          isOpen
          onOpenChange={() => undefined}
          height="tall"
          snapPoints={[0.5, 0.2]}
          {...next}>
          <Text>Body</Text>
        </IOSBottomSheet>
      </PresentationHostProvider>
    );
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(themedElement(element(props)));
    });
    mounted.push(tree);
    return {
      tree,
      update: (next: Partial<BottomSheetProps>) =>
        act(() => tree.update(themedElement(element({...props, ...next})))),
    };
  }
  const last = () => seen[seen.length - 1]!;

  it('detentIndex is the host’s selected stop (tallest first, clamped) and follows a change', () => {
    const {update} = mountNative({detentIndex: 2});
    expect(last().sheet!.selectedIndex).toBe(2);
    update({detentIndex: 1});
    expect(last().sheet!.selectedIndex).toBe(1);
    update({detentIndex: 7});
    expect(last().sheet!.selectedIndex).toBe(last().sheet!.heights!.length - 1);
  });

  it("the host's stop report is onDetentChange and its blocked dismissal is onDismissAttempt", () => {
    const onDetentChange = jest.fn();
    const onDismissAttempt = jest.fn();
    mountNative({purpose: 'form', onDetentChange, onDismissAttempt});
    act(() => last().onStopChange?.({index: 2}));
    act(() => last().onDismissAttempt?.({}));
    expect(onDetentChange).toHaveBeenCalledWith(2);
    expect(onDismissAttempt).toHaveBeenCalledTimes(1);
    expect(last().canDismiss).toBe(false);
  });

  it('the header is pinned above the body ScrollView, which keeps taps while the keyboard is up', () => {
    const {tree} = mountNative({header: <Text>Search Maps</Text>});
    const header = findByTestID(tree.root, 's-header');
    expect(within(scrollOf(tree), header)).toBe(false);
    expect(scrollOf(tree).props.keyboardShouldPersistTaps).toBe('handled');
  });
});
