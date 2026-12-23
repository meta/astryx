// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * platform/keyboard.ts with a keyboard dock mounted (Android): the shared frame's hide lands at the dock's START report
 * (the IME's hide animation starting), not at React Native's did-hide, which reaches JavaScript well after the IME has
 * gone; a show keeps React Native's event; without a dock, and on iOS, nothing changes. Render-model facts: the
 * keyboard events and the dock's reports are fired by hand.
 */
import React from 'react';
import {Dimensions, Keyboard, Platform, Text, UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {KeyboardDockView} from '../../platform/src/keyboard/KeyboardDockView';
import {
  KEYBOARD_DOCK_NAME,
  resetPlatformRegistryForTesting,
} from '../../platform/src/testing';
import {
  keyboardFrame,
  keyboardOwnsBack,
  resetKeyboardFrameForTesting,
  useKeyboardInset,
} from './keyboard';

const WINDOW_HEIGHT = Dimensions.get('window').height;
const SHOW = {
  duration: 0,
  endCoordinates: {
    screenX: 0,
    screenY: WINDOW_HEIGHT - 336,
    width: 390,
    height: 336,
  },
};
const HIDE = {
  duration: 0,
  endCoordinates: {screenX: 0, screenY: WINDOW_HEIGHT, width: 390, height: 0},
};

/** The keyboard notifications through a mocked `Keyboard.addListener`. */
function keyboardNotifications() {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const addListener = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
    name: string,
    handler: (event: unknown) => void,
  ) => {
    if (!listeners.has(name)) {
      listeners.set(name, new Set());
    }
    listeners.get(name)!.add(handler);
    return {
      remove: () => listeners.get(name)?.delete(handler),
    } as unknown as ReturnType<typeof Keyboard.addListener>;
  }) as unknown as typeof Keyboard.addListener);
  const fire = (name: string, event: unknown) =>
    act(() =>
      [...(listeners.get(name) ?? [])].forEach(handler => handler(event)),
    );
  return {fire, restore: () => addListener.mockRestore()};
}

/** A surface laid out from the shared frame (a gap that differs keyboard-up vs down), recording every render's inset. */
function Gap({seen}: {seen: number[]}): null {
  seen.push(useKeyboardInset());
  return null;
}

function setOS(os: 'ios' | 'android'): () => void {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  return () =>
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
}

function registerDock(): void {
  jest
    .spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => name === KEYBOARD_DOCK_NAME);
  resetPlatformRegistryForTesting();
}

describe('the shared keyboard frame with a keyboard dock mounted', () => {
  let restoreOS: () => void = () => undefined;
  let notifications: ReturnType<typeof keyboardNotifications>;
  let tree: renderer.ReactTestRenderer | undefined;
  const seen: number[] = [];

  function mount(
    os: 'ios' | 'android',
    withDock: boolean,
    onChange?: jest.Mock,
  ): void {
    restoreOS = setOS(os);
    registerDock();
    resetKeyboardFrameForTesting();
    notifications = keyboardNotifications();
    seen.length = 0;
    act(() => {
      tree = renderer.create(
        <>
          <Gap seen={seen} />
          {withDock ? (
            <KeyboardDockView
              testID="dock"
              {...(onChange ? {onKeyboardDockChange: onChange} : null)}>
              <Text>Composer</Text>
            </KeyboardDockView>
          ) : null}
        </>,
      );
    });
  }

  /** The dock's native change event, as the Android host sends it at an IME animation's start or end. */
  function report(height: number, settled: boolean): void {
    const dock = tree!.root.findAll(
      node => String(node.type) === KEYBOARD_DOCK_NAME,
    )[0]!;
    act(() =>
      dock.props.onKeyboardDockChange({
        nativeEvent: {height, overlap: height, settled},
      }),
    );
  }

  afterEach(() => {
    act(() => tree?.unmount());
    tree = undefined;
    notifications.restore();
    jest.restoreAllMocks();
    resetPlatformRegistryForTesting();
    resetKeyboardFrameForTesting();
    restoreOS();
  });

  it("Android: the hide lands at the dock's start report; React Native's late did-hide then changes nothing", () => {
    const onChange = jest.fn();
    mount('android', true, onChange);
    notifications.fire('keyboardDidShow', SHOW);
    report(336, false);
    report(336, true);
    expect(seen[seen.length - 1]).toBe(336);
    const rendersBefore = seen.length;
    // The IME's hide animation starts: the gap goes with it, on that report.
    report(0, false);
    expect(keyboardFrame()).toEqual({top: null, height: 0, duration: 0});
    expect(seen.slice(rendersBefore)).toEqual([0]);
    // The caller still gets every report.
    expect(onChange).toHaveBeenLastCalledWith({
      height: 0,
      overlap: 0,
      settled: false,
    });
    // A back press now is still the keyboard's (it went down just now).
    expect(keyboardOwnsBack()).toBe(true);
    report(0, true);
    // React Native's did-hide arrives 12–19 frames later: no change, no render.
    notifications.fire('keyboardDidHide', HIDE);
    expect(seen.slice(rendersBefore)).toEqual([0]);
  });

  it('Android: a stale show event for the frame the dock just hid is ignored while the hide runs; a real show after it is not', () => {
    mount('android', true);
    notifications.fire('keyboardDidShow', SHOW);
    report(0, false);
    expect(keyboardFrame().height).toBe(0);
    // React Native's show for the pre-hide frame, reaching JavaScript after the hide began.
    notifications.fire('keyboardDidShow', SHOW);
    expect(keyboardFrame().height).toBe(0);
    report(0, true);
    // The next show: React Native's event leads the IME.
    notifications.fire('keyboardDidShow', SHOW);
    expect(keyboardFrame().height).toBe(336);
  });

  it("Android: the show is unchanged (React Native's event; a dock start report publishes nothing), and a settled report never hides", () => {
    mount('android', true);
    report(336, false);
    expect(keyboardFrame().height).toBe(0);
    notifications.fire('keyboardDidShow', SHOW);
    expect(keyboardFrame().height).toBe(336);
    report(336, true);
    // A settled 0 (a dock in a window the IME's inset does not reach, a layout pass) with the keyboard up: kept.
    report(0, true);
    expect(keyboardFrame().height).toBe(336);
    expect(
      seen.filter((value, index) => index === 0 || value !== seen[index - 1]),
    ).toEqual([0, 336]);
  });

  it("Android without a dock: the frame is React Native's events alone", () => {
    mount('android', false);
    notifications.fire('keyboardDidShow', SHOW);
    expect(keyboardFrame().height).toBe(336);
    notifications.fire('keyboardDidHide', HIDE);
    expect(keyboardFrame().height).toBe(0);
    expect(
      seen.filter((value, index) => index === 0 || value !== seen[index - 1]),
    ).toEqual([0, 336, 0]);
  });

  it("iOS: a dock's report never moves the shared frame (UIKit's will- events already lead)", () => {
    const onChange = jest.fn();
    mount('ios', true, onChange);
    notifications.fire('keyboardWillShow', {
      ...SHOW,
      duration: 250,
      easing: 'keyboard',
    });
    expect(keyboardFrame().height).toBe(336);
    report(0, false);
    expect(onChange).toHaveBeenLastCalledWith({
      height: 0,
      overlap: 0,
      settled: false,
    });
    expect(keyboardFrame().height).toBe(336);
  });
});
