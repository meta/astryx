// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The presentation host's contract edges: a reserved `kind` is reported as
 * `unsupported` through `onError` (a development warning without one) and presents nothing — never a silent no-op;
 * `SheetOptions` needs only `tallest` (heights, fitHeight and selectedIndex default). Render-model facts with the
 * registry scripted.
 */
import React from 'react';
import {Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  NATIVE_PRESENTATION_COMPONENT_NAME,
  NativePresentationHost,
  nativePresentationHost,
} from './NativePresentationHost';
import {
  resetPlatformForTesting,
  setPlatformInfoModuleForTesting,
  setViewRegisteredForTesting,
} from '../testing';
import type {Spec as PlatformInfoSpec} from '../specs/NativeAstryxPlatformInfo';

/** A binary whose AstryxPlatformInfo constants report the presentation host at `revision`. */
function hostAtRevision(revision: number) {
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 3,
      app: {version: '', build: '', identifier: ''},
      components: [{name: NATIVE_PRESENTATION_COMPONENT_NAME, revision}],
    }),
  } as unknown as PlatformInfoSpec);
}

const mounted: renderer.ReactTestRenderer[] = [];
beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  setViewRegisteredForTesting(NATIVE_PRESENTATION_COMPONENT_NAME, true);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
  resetPlatformForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node, {createNodeMock: () => ({})});
  });
  mounted.push(tree);
  return tree;
}

const hosts = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(
    node => String(node.type) === NATIVE_PRESENTATION_COMPONENT_NAME,
  );
const base = {
  isPresented: true,
  isModal: true,
  canDismiss: true,
  estimatedSize: {width: 390, height: 400},
  onUserDismiss: jest.fn(),
  onDismissed: jest.fn(),
};

test('a reserved kind presents nothing and reports unsupported once through onError; without a handler a development build warns', () => {
  const onError = jest.fn();
  const tree = mount(
    <NativePresentationHost {...base} kind="popover" onError={onError}>
      {null}
    </NativePresentationHost>,
  );
  expect(hosts(tree)).toHaveLength(0);
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'unsupported',
    message: expect.stringContaining('popover'),
  });
  expect(nativePresentationHost.supports('popover')).toBe(false);
  expect(nativePresentationHost.supports('sheet')).toBe(true);
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mount(
    <NativePresentationHost {...base} kind="alert">
      {null}
    </NativePresentationHost>,
  );
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0]?.[0]).toContain('alert');
});

test('a sheet needs only tallest: heights, fitHeight and selectedIndex default on the wire', () => {
  const tree = mount(
    <NativePresentationHost {...base} kind="sheet" sheet={{tallest: 'large'}}>
      {null}
    </NativePresentationHost>,
  );
  expect(hosts(tree)[0]!.props).toMatchObject({
    kind: 'sheet',
    sheetTallest: 'large',
    sheetHeights: [],
    sheetFitHeight: 0,
    sheetSelectedIndex: 0,
    sheetGrabber: true,
    sheetScrollExpands: true,
  });
});

test('revision 2: the page, form and full-screen kinds go out as kind sheet with their presentationStyle, without the sheet props', () => {
  hostAtRevision(2);
  for (const kind of [
    'pageSheet',
    'formSheet',
    'fullScreen',
    'overFullScreen',
  ] as const) {
    expect(nativePresentationHost.supports(kind)).toBe(true);
    const tree = mount(
      <NativePresentationHost
        {...base}
        kind={kind}
        sheet={{tallest: 'large', heights: [500]}}>
        {null}
      </NativePresentationHost>,
    );
    const props = hosts(tree)[0]!.props;
    expect(props).toMatchObject({
      kind: 'sheet',
      presentationStyle: kind,
      isModal: true,
      canDismiss: true,
    });
    expect(props.sheetHeights).toBeUndefined();
  }
  const tree = mount(
    <NativePresentationHost {...base} kind="sheet" sheet={{tallest: 'large'}}>
      {null}
    </NativePresentationHost>,
  );
  expect(hosts(tree)[0]!.props).toMatchObject({
    kind: 'sheet',
    presentationStyle: 'sheet',
    sheetTallest: 'large',
  });
});

test('revision 1 (or unknown): the new kinds are unsupported, reported once naming the revision, and present nothing', () => {
  hostAtRevision(1);
  expect(nativePresentationHost.supports('fullScreen')).toBe(false);
  expect(nativePresentationHost.supports('sheet')).toBe(true);
  const onError = jest.fn();
  const tree = mount(
    <NativePresentationHost {...base} kind="fullScreen" onError={onError}>
      {null}
    </NativePresentationHost>,
  );
  expect(hosts(tree)).toHaveLength(0);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'unsupported',
    message: expect.stringMatching(/fullScreen.*revision 2.*is 1/),
  });
  setPlatformInfoModuleForTesting(null);
  expect(nativePresentationHost.supports('pageSheet')).toBe(false);
});

test('the escape reason crosses: onUserDismiss({reason: escape}); an unknown native reason reads as system', () => {
  hostAtRevision(2);
  const onUserDismiss = jest.fn();
  const tree = mount(
    <NativePresentationHost
      {...base}
      kind="fullScreen"
      onUserDismiss={onUserDismiss}>
      {null}
    </NativePresentationHost>,
  );
  const props = hosts(tree)[0]!.props;
  act(() => props.onUserDismiss({nativeEvent: {reason: 'escape'}}));
  act(() => props.onUserDismiss({nativeEvent: {reason: 'later'}}));
  expect(onUserDismiss.mock.calls).toEqual([
    [{reason: 'escape'}],
    [{reason: 'system'}],
  ]);
});

test('onDismissAttempt carries the reason: escape from revision 2, swipe otherwise (a revision-1 binary sends none)', () => {
  hostAtRevision(2);
  const onDismissAttempt = jest.fn();
  const tree = mount(
    <NativePresentationHost
      {...base}
      kind="pageSheet"
      canDismiss={false}
      onDismissAttempt={onDismissAttempt}>
      {null}
    </NativePresentationHost>,
  );
  const props = hosts(tree)[0]!.props;
  act(() => props.onDismissAttempt({nativeEvent: {reason: 'escape'}}));
  act(() => props.onDismissAttempt({nativeEvent: {reason: 'swipe'}}));
  act(() => props.onDismissAttempt({nativeEvent: {}}));
  expect(onDismissAttempt.mock.calls).toEqual([
    [{reason: 'escape'}],
    [{reason: 'swipe'}],
    [{reason: 'swipe'}],
  ]);
});

test('animation crosses as given (default when omitted): none and fade for the page and full-screen kinds', () => {
  hostAtRevision(2);
  const wire = (animation?: 'default' | 'fade' | 'none') =>
    hosts(
      mount(
        <NativePresentationHost
          {...base}
          kind="fullScreen"
          {...(animation !== undefined ? {animation} : null)}>
          {null}
        </NativePresentationHost>,
      ),
    )[0]!.props.animation;
  expect([wire(), wire('none'), wire('fade'), wire('default')]).toEqual([
    'default',
    'none',
    'fade',
    'default',
  ]);
});

test("passes the presented route's status bar (revision 3): hidden and its style, defaulting to visible and automatic", () => {
  hostAtRevision(3);
  const wire = (extra: {
    statusBarHidden?: boolean;
    statusBarStyle?: 'auto' | 'light' | 'dark';
  }) => {
    const props = hosts(
      mount(
        <NativePresentationHost {...base} kind="fullScreen" {...extra}>
          {null}
        </NativePresentationHost>,
      ),
    )[0]!.props;
    return [props.statusBarHidden, props.statusBarStyle];
  };
  expect(wire({})).toEqual([false, 'auto']);
  expect(wire({statusBarHidden: true})).toEqual([true, 'auto']);
  expect(wire({statusBarStyle: 'light'})).toEqual([false, 'light']);
});
