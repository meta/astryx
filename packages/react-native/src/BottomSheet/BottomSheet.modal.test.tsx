// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drawn sheet's body drag inside React Native's real `Modal` (not the preset's mock): `Modal` renders its native
 * host view with `onStartShouldSetResponder` returning true, so a touch no child claims on start makes the Modal host
 * the responder, and move negotiation then starts at that host (the lowest common ancestor), skipping it — the
 * panel's capture handlers were never asked and a body drag did nothing (only the handle, which claims on start,
 * worked). Responder-level facts through test/responder's negotiation model, not gesture or device evidence.
 */
import React from 'react';
import {Text, View} from 'react-native';
import renderer, {
  act,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {BottomSheet, type BottomSheetProps} from './BottomSheet';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));
// The real Modal: its host view claims every touch on start that nothing inside claims (Libraries/Modal/Modal.js).
jest.mock('react-native/Libraries/Modal/Modal', () =>
  jest.requireActual('react-native/Libraries/Modal/Modal'),
);

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

function mount(props: Partial<BottomSheetProps> = {}, onClick = jest.fn()) {
  const onOpenChange = jest.fn();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(
        <BottomSheet
          id="s"
          label="Filters"
          height="tall"
          isOpen
          onOpenChange={onOpenChange}
          {...props}>
          <View testID="body">
            <Text testID="body-text">Body</Text>
            <Button id="apply" label="Apply" onClick={onClick} />
          </View>
        </BottomSheet>,
      ),
    );
  });
  mounted.push(tree);
  act(() => jest.runAllTimers());
  return {tree, onOpenChange};
}

const host = (tree: ReactTestRenderer, testID: string) =>
  findByTestID(tree.root, testID);
/** Who holds the touch, by name (comparing test instances pretty-prints the whole tree on a failure). */
const who = (node: ReactTestInstance | null) =>
  node === null
    ? 'nobody'
    : String(node.props.testID ?? node.props.accessibilityLabel ?? node.type);
const modalHost = (tree: ReactTestRenderer) =>
  tree.root.find(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onStartShouldSetResponder === 'function' &&
      node.props.visible !== undefined,
  ) as ReactTestInstance;
const translateY = (tree: ReactTestRenderer) => {
  const panel = host(tree, 's');
  const flat = [panel.props.style].flat(Infinity) as Array<
    | {transform?: Array<{translateY?: {__getValue?: () => number} | number}>}
    | undefined
  >;
  const transform =
    flat.reverse().find(style => style?.transform)?.transform ?? [];
  const value = transform.find(
    entry => entry.translateY !== undefined,
  )?.translateY;
  return typeof value === 'number' ? value : (value?.__getValue?.() ?? 0);
};

describe('BottomSheet (drawn) body drags inside the real Modal', () => {
  it('the Modal host claims a touch on start that nothing inside claims (why the panel must claim it first)', () => {
    const {tree} = mount();
    expect(modalHost(tree).props.onStartShouldSetResponder()).toBe(true);
  });

  it('a body fling down dismisses an info sheet: the panel holds the touch, not the Modal host', () => {
    const {tree, onOpenChange} = mount();
    const touch = finger(host(tree, 'body-text'), 200, 400, 0);
    expect(who(touch.responder())).toBe('s');
    touch.drag(200, 700, 120, 6).release();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('a body drag moves the sheet between its stops (snap points)', () => {
    const {tree, onOpenChange} = mount({snapPoints: [0.5]});
    act(() => jest.runAllTimers());
    const before = translateY(tree);
    // Up from the half stop: the sheet rises to full.
    finger(host(tree, 'body-text'), 200, 600, 0)
      .drag(200, 200, 400, 10)
      .release();
    act(() => jest.runAllTimers());
    expect(translateY(tree)).toBeLessThan(before);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('controls inside still win the touch (a Button is pressed); a vertical drag from the Button moves the sheet', () => {
    const onClick = jest.fn();
    const {tree, onOpenChange} = mount({}, onClick);
    const apply = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel === 'Apply' &&
        typeof node.props.onResponderGrant === 'function',
    )[0]!;
    const tap = finger(apply, 100, 300, 0);
    expect(who(tap.responder())).toBe(who(apply));
    tap.release(60);
    act(() => jest.runAllTimers());
    expect(onClick).toHaveBeenCalledTimes(1);
    // A drag that starts on the Button: the panel's capture claims the vertical move and the sheet dismisses.
    finger(apply, 100, 300, 0).drag(100, 650, 120, 6).release();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a no-scrim sheet (no Modal above it) does not claim on start: a drag a view inside claims on its first moves stays theirs', () => {
    const {tree} = mount({hasScrim: false});
    expect(
      host(tree, 's').props.onStartShouldSetResponder?.({
        nativeEvent: {touches: [{}]},
      }),
    ).toBe(false);
  });

  it('content the sheet scrolled (no scroll event arrives from a disabled scroll view) is then scrolled natively: its scroll view comes back on and the panel leaves the next touch alone', () => {
    const {tree} = mount();
    const scroller = tree.root.findAll(
      node =>
        typeof node.props.scrollEnabled === 'boolean' &&
        typeof node.props.onScroll === 'function',
    )[0]!;
    act(() =>
      scroller.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 400, height: 500}},
      }),
    );
    act(() => scroller.props.onContentSizeChange(400, 1500));
    expect(scroller.props.scrollEnabled).toBe(false);
    // Fully open with the content at its top: an upward drag scrolls the content from JavaScript (scrollTo, no onScroll).
    finger(host(tree, 'body-text'), 200, 600, 0)
      .drag(200, 300, 600, 10)
      .release();
    act(() => jest.runAllTimers());
    const after = tree.root.findAll(
      node =>
        typeof node.props.scrollEnabled === 'boolean' &&
        typeof node.props.onScroll === 'function',
    )[0]!;
    expect(after.props.scrollEnabled).toBe(true);
    // The sheet cannot move from such a touch, so the panel does not claim it on start (on Android a responder held from
    // the start kept the native scroll view still): the content scrolls natively, as before the panel claimed touches.
    const next = finger(host(tree, 'body-text'), 200, 300, 2000);
    expect(who(next.responder())).not.toBe('s');
    next.release();
  });

  it('before a drag starts the panel lets another responder take the touch; once dragging it holds it', () => {
    const {tree} = mount();
    const panel = host(tree, 's');
    const touch = finger(host(tree, 'body-text'), 200, 400, 0);
    expect(who(touch.responder())).toBe('s');
    expect(panel.props.onResponderTerminationRequest()).toBe(true);
    touch.move(200, 460);
    expect(host(tree, 's').props.onResponderTerminationRequest()).toBe(false);
    touch.release();
  });
});
