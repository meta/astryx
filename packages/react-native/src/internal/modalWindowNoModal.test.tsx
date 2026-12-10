// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * iOS: the library's modal surfaces never open React Native's Modal while a presentation host is there (React Native's
 * Modal window can outlive its owner; the library's own hosts guard that, ios/modal/AstryxModalOwnerGone.h). A window the
 * host reports it could not present (`onError`) is asked of the host again a little later, a few times; when the last
 * try fails too, the opening ends loudly: an error logged in every build, `onDismissed` once and `onRequestClose` asked,
 * never a silent "open" with nothing on screen. AppShell's drawer and Lightbox present
 * through the host on iOS too.
 */
import React from 'react';
import {Modal, Platform, Text} from 'react-native';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {
  PresentationHostProvider,
  type PresentationHost,
  type PresentationHostProps,
} from '../platform/presentationHost';
import {Lightbox} from '../Lightbox/Lightbox';
import {ModalWindow} from './modalWindow';

jest.mock('./nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const noop = () => undefined;
let tree: ReactTestRenderer | undefined;
let provided: PresentationHost | null = null;
let warn: jest.SpyInstance;
let error: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  warn = jest.spyOn(console, 'warn').mockImplementation(noop);
  error = jest.spyOn(console, 'error').mockImplementation(noop);
});

afterEach(() => {
  act(() => tree?.unmount());
  tree = undefined;
  provided = null;
  warn.mockRestore();
  error.mockRestore();
  jest.useRealTimers();
});

/** A host that fails the first `failures` presentations (onError), then presents (onPresented); counts its mounts. */
function failingHost(failures: number) {
  const state = {mounts: 0, presented: 0};
  function FailingHost(props: PresentationHostProps): React.JSX.Element | null {
    const attempt = React.useRef(0);
    React.useEffect(() => {
      state.mounts += 1;
      attempt.current = state.mounts;
    }, []);
    React.useEffect(
      () => {
        if (!props.isPresented) {
          props.onDismissed({});
          return;
        }
        if (attempt.current <= failures)
          props.onError?.({
            ok: false,
            reason: 'unavailable',
            message: 'no presenter',
          } as never);
        else {
          state.presented += 1;
          props.onPresented?.({});
        }
      }, // eslint-disable-next-line react-hooks/exhaustive-deps -- once per presentation change
      [props.isPresented],
    );
    return props.isPresented ? <>{props.children}</> : null;
  }
  provided = {
    isAvailable: () => true,
    version: () => null,
    supports: kind => kind === 'overFullScreen',
    component: FailingHost,
  };
  return state;
}

function window(
  isPresented: boolean,
  onDismissed: () => void = noop,
  onRequestClose: (() => void) | undefined = noop,
) {
  return themedElement(
    <PresentationHostProvider host={provided}>
      <ModalWindow
        isPresented={isPresented}
        animation="fade"
        onRequestClose={onRequestClose}
        onDismissed={onDismissed}>
        <Text>Inside</Text>
      </ModalWindow>
    </PresentationHostProvider>,
  );
}

const hasModal = (t: ReactTestRenderer) =>
  t.root.findAllByType(Modal).length > 0;
const hasContent = (t: ReactTestRenderer) =>
  t.root.findAll(node => node.props.children === 'Inside').length > 0;

test('the platform under test is iOS', () => {
  expect(Platform.OS).toBe('ios');
});

test('a window the host could not present is asked again, never through React Native’s Modal', () => {
  const host = failingHost(1);
  act(() => {
    tree = renderer.create(window(true));
  });
  expect(hasModal(tree!)).toBe(false);
  expect(hasContent(tree!)).toBe(false);
  act(() => jest.advanceTimersByTime(300));
  expect(host.presented).toBe(1);
  expect(hasContent(tree!)).toBe(true);
  expect(hasModal(tree!)).toBe(false);
});

test('a host that keeps failing ends the opening loudly: an error, onDismissed once, onRequestClose once', () => {
  const host = failingHost(100);
  const onDismissed = jest.fn();
  const onRequestClose = jest.fn();
  act(() => {
    tree = renderer.create(window(true, onDismissed, onRequestClose));
  });
  for (let i = 0; i < 6; i++) act(() => jest.advanceTimersByTime(300));
  expect(host.presented).toBe(0);
  expect(host.mounts).toBe(4); // the first try and three more
  expect(hasModal(tree!)).toBe(false);
  expect(hasContent(tree!)).toBe(false);
  expect(error).toHaveBeenCalledTimes(1);
  expect(String(error.mock.calls[0]?.[0])).toContain('no presenter');
  expect(onDismissed).toHaveBeenCalledTimes(1);
  expect(onRequestClose).toHaveBeenCalledTimes(1);
  // The owner closes as asked: nothing more is reported.
  act(() => tree!.update(window(false, onDismissed, onRequestClose)));
  expect(onDismissed).toHaveBeenCalledTimes(1);
  // Opened again: the host is asked afresh.
  act(() => tree!.update(window(true, onDismissed, onRequestClose)));
  expect(host.mounts).toBe(5);
});

test('closed while it waits to be asked again: onDismissed once, no error', () => {
  failingHost(100);
  const onDismissed = jest.fn();
  act(() => {
    tree = renderer.create(window(true, onDismissed));
  });
  act(() => tree!.update(window(false, onDismissed)));
  expect(onDismissed).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(2000));
  expect(onDismissed).toHaveBeenCalledTimes(1);
  expect(error).not.toHaveBeenCalled();
});

test('Lightbox presents through the host on iOS, not React Native’s Modal', () => {
  const host = failingHost(0);
  act(() => {
    tree = renderer.create(
      themedElement(
        <PresentationHostProvider host={provided}>
          <Lightbox
            id="l"
            isOpen
            onOpenChange={noop}
            media={[{src: 'one.png', alt: 'First'}]}
          />
        </PresentationHostProvider>,
      ),
    );
  });
  expect(hasModal(tree!)).toBe(false);
  expect(host.presented).toBe(1);
});
