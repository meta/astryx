// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The root back gate (Android 16), JavaScript side: the registry publishes to the platform's AstryxBack module whether
 * JavaScript can consume a back press at the root — on at once, off only after the change has committed (a timer) —
 * counting consumers, direct BackHandler listeners (the count's wrap; the registry's own listener is not one) and
 * navigation roots that can go back. Android is set as the platform for each test (the gate is Android-only) and
 * BackHandler is a scripted double; every test removes what it registered.
 */
import {BackHandler, Keyboard, Platform} from 'react-native';
import {setRootBackModuleForTesting} from '../../platform/src/back/rootBack';
import {
  BackRegistry,
  canConsumeBack,
  countDirectBackHandlerListeners,
  rootsChanged,
} from './backRegistry';
import {
  KEYBOARD_BACK_WINDOW_MS,
  resetKeyboardFrameForTesting,
  retainKeyboardFrame,
} from './keyboard';

type BackListener = () => boolean | null | undefined;

const os = Platform.OS;
let handlers: BackListener[] = [];
let published: boolean[] = [];
let spy: jest.SpyInstance;
const cleanups: Array<() => void> = [];

beforeEach(() => {
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
  handlers = [];
  published = [];
  spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((
    _event: string,
    listener: BackListener,
  ) => {
    handlers.push(listener);
    return {
      remove: () => {
        handlers = handlers.filter(handler => handler !== listener);
      },
    };
  }) as never);
  // The count wraps the (scripted) addEventListener, as it wraps React Native's on Android at load.
  countDirectBackHandlerListeners();
  setRootBackModuleForTesting({
    getConstants: () => ({version: 1}),
    setRootBackEnabled: ({enabled}: {enabled: boolean}) =>
      published.push(enabled),
  });
});

afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    cleanup();
  }
  jest.runOnlyPendingTimers();
  setRootBackModuleForTesting(undefined);
  spy.mockRestore();
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
});

function keep<T extends () => void>(remove: T): T {
  cleanups.push(remove);
  return remove;
}

const flushGate = () => jest.runOnlyPendingTimers();
/** As React Native dispatches hardwareBackPress: the most recently added listener first, until one returns true. */
const pressBack = () =>
  [...handlers].reverse().some(handler => handler() === true);

describe('root back gate (Android)', () => {
  it('a consumer turns the gate on at once; its removal turns it off only after the change committed', () => {
    const remove = BackRegistry.add(() => true);
    expect(published).toEqual([true]);
    remove();
    // Still on until the timer after the commit: a consumer that re-registers in the same change keeps it on.
    expect(published).toEqual([true]);
    const again = BackRegistry.add(() => true);
    flushGate();
    expect(published).toEqual([true]);
    again();
    flushGate();
    expect(published).toEqual([true, false]);
  });

  it('a navigation root that can go back keeps the gate on; rootsChanged re-reads it', () => {
    let canGoBack = false;
    keep(
      BackRegistry.addRoot(
        () => canGoBack,
        0,
        () => canGoBack,
      ),
    );
    flushGate();
    expect(published).toEqual([false]);
    canGoBack = true;
    rootsChanged();
    expect(published).toEqual([false, true]);
    canGoBack = false;
    rootsChanged();
    flushGate();
    expect(published).toEqual([false, true, false]);
  });

  it('counts a direct BackHandler listener (a third party), not the registry’s own; back reaches it, the app does not leave', () => {
    // The registry's own listener (added with its first root) is not a direct listener.
    keep(
      BackRegistry.addRoot(
        () => false,
        0,
        () => false,
      ),
    );
    flushGate();
    expect(handlers).toHaveLength(1);
    expect(published).toEqual([false]);
    let heard = 0;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        heard += 1;
        return true;
      },
    );
    expect(published).toEqual([false, true]);
    expect(canConsumeBack()).toBe(true);
    expect(pressBack()).toBe(true);
    expect(heard).toBe(1);
    subscription.remove();
    subscription.remove();
    flushGate();
    expect(published).toEqual([false, true, false]);
    expect(canConsumeBack()).toBe(false);
  });

  it("counts a direct listener added under React Native 0.88's other event name ('backPress'); back reaches it, the app does not leave", () => {
    keep(
      BackRegistry.addRoot(
        () => false,
        0,
        () => false,
      ),
    );
    flushGate();
    expect(published).toEqual([false]);
    let heard = 0;
    const subscription = (
      BackHandler.addEventListener as (
        event: string,
        listener: BackListener,
      ) => {remove(): void}
    )('backPress', () => {
      heard += 1;
      return true;
    });
    expect(canConsumeBack()).toBe(true);
    expect(published).toEqual([false, true]);
    expect(pressBack()).toBe(true);
    expect(heard).toBe(1);
    subscription.remove();
    flushGate();
    expect(canConsumeBack()).toBe(false);
  });

  it("the shell's pre-entry import (@astryxdesign/react-native/shell) installs the count before the app's entry runs", () => {
    jest.isolateModules(() => {
      // A fresh module registry: React Native's BackHandler unwrapped, as before the app's first import of the library.
      const native = require('react-native') as typeof import('react-native');
      Object.defineProperty(native.Platform, 'OS', {
        value: 'android',
        configurable: true,
      });
      const fresh = jest.fn(() => ({remove: () => undefined}));
      (
        native.BackHandler as unknown as {addEventListener: unknown}
      ).addEventListener = fresh;
      require('../shell');
      expect(
        (
          native.BackHandler.addEventListener as unknown as {
            astryxCounted?: boolean;
          }
        ).astryxCounted,
      ).toBe(true);
    });
  });

  it('a press a consumer or a root handles is no reason to warn', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => false,
    );
    keep(() => subscription.remove());
    keep(
      BackRegistry.addRoot(
        () => true,
        0,
        () => true,
      ),
    );
    expect(pressBack()).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('warns once in development, after a listener returned false for 3 presses it heard and never handled one', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    keep(
      BackRegistry.addRoot(
        () => false,
        0,
        () => false,
      ),
    );
    // A navigator-style listener: it handles a press once, so it is never called observe-only.
    let canPop = true;
    const navigator = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canPop) {
        return false;
      }
      canPop = false;
      return true;
    });
    keep(() => navigator.remove());
    const settle = async () => {
      await Promise.resolve();
      await Promise.resolve();
    };
    for (let i = 0; i < 4; i += 1) {
      pressBack();
      await settle();
    }
    expect(warn).not.toHaveBeenCalled();
    // An observe-only listener (added later, so it hears every press first).
    const observer = BackHandler.addEventListener(
      'hardwareBackPress',
      () => false,
    );
    keep(() => observer.remove());
    pressBack();
    await settle();
    pressBack();
    await settle();
    expect(warn).not.toHaveBeenCalled();
    expect(pressBack()).toBe(false);
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain(
      'returned false for every back press it heard',
    );
    expect(pressBack()).toBe(false);
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('publishes nothing off Android', () => {
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    const remove = BackRegistry.add(() => true);
    remove();
    flushGate();
    expect(published).toEqual([]);
  });
});

describe('the keyboard takes back first (Android)', () => {
  /** React Native's keyboard events through a scripted `Keyboard.addListener`, installed before the registry subscribes. */
  function keyboard() {
    resetKeyboardFrameForTesting();
    const registered = new Map<string, Set<(event: unknown) => void>>();
    const addListener = jest
      .spyOn(Keyboard, 'addListener')
      .mockImplementation(((
        name: string,
        listener: (event: unknown) => void,
      ) => {
        const set = registered.get(name) ?? new Set();
        set.add(listener);
        registered.set(name, set);
        return {remove: () => set.delete(listener)};
      }) as never);
    const dismiss = jest
      .spyOn(Keyboard, 'dismiss')
      .mockImplementation(() => undefined);
    const emit = (name: string, event: unknown) =>
      registered.get(name)?.forEach(listener => listener(event));
    // Android sends did-events only; a docked IME is any positive height.
    const show = () =>
      emit('keyboardDidShow', {
        endCoordinates: {screenX: 0, screenY: 1500, width: 400, height: 300},
      });
    const hide = () =>
      emit('keyboardDidHide', {
        endCoordinates: {screenX: 0, screenY: 1800, width: 400, height: 0},
      });
    cleanups.push(() => {
      addListener.mockRestore();
      dismiss.mockRestore();
      resetKeyboardFrameForTesting();
    });
    return {show, hide, dismiss};
  }

  it('a press while the keyboard is up only dismisses it: no consumer and no root runs', () => {
    const kb = keyboard();
    const consumer = jest.fn(() => true);
    const root = jest.fn(() => true);
    keep(BackRegistry.addRoot(root, 0, () => true));
    keep(BackRegistry.add(consumer));
    kb.show();
    expect(pressBack()).toBe(true);
    expect(kb.dismiss).toHaveBeenCalledTimes(1);
    expect(consumer).not.toHaveBeenCalled();
    expect(root).not.toHaveBeenCalled();
    // A window's own dispatch (a modal route's onRequestClose) follows the same rule.
    expect(BackRegistry.dispatch()).toBe(true);
    expect(kb.dismiss).toHaveBeenCalledTimes(2);
    expect(consumer).not.toHaveBeenCalled();
  });

  it('a press within the window after the keyboard went down is still its (the did-hide can land before the close request)', () => {
    const kb = keyboard();
    const consumer = jest.fn(() => true);
    keep(BackRegistry.add(consumer));
    kb.show();
    kb.hide();
    jest.advanceTimersByTime(KEYBOARD_BACK_WINDOW_MS - 50);
    expect(BackRegistry.dispatch()).toBe(true);
    expect(consumer).not.toHaveBeenCalled();
    // Already down: the press is only taken. Keyboard.dismiss() would blur the focused field (React Native's
    // TextInputState), which the IME's own back never does.
    expect(kb.dismiss).not.toHaveBeenCalled();
  });

  it('after the window the press reaches the consumer, then the roots', () => {
    const kb = keyboard();
    const consumer = jest.fn(() => false);
    const root = jest.fn(() => true);
    keep(BackRegistry.addRoot(root, 0, () => true));
    keep(BackRegistry.add(consumer));
    kb.show();
    kb.hide();
    jest.advanceTimersByTime(KEYBOARD_BACK_WINDOW_MS + 50);
    expect(pressBack()).toBe(true);
    expect(consumer).toHaveBeenCalledTimes(1);
    expect(root).toHaveBeenCalledTimes(1);
    expect(kb.dismiss).not.toHaveBeenCalled();
  });

  it('with no keyboard ever shown the press goes straight to the consumer', () => {
    const kb = keyboard();
    const consumer = jest.fn(() => true);
    keep(BackRegistry.add(consumer));
    expect(BackRegistry.dispatch()).toBe(true);
    expect(consumer).toHaveBeenCalledTimes(1);
    expect(kb.dismiss).not.toHaveBeenCalled();
  });

  it('off Android a dispatch (the VoiceOver escape of a modal route) is never held for the keyboard', () => {
    const kb = keyboard();
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    const consumer = jest.fn(() => true);
    keep(BackRegistry.add(consumer));
    // The frame is live (a field's own subscription) and says the keyboard is up.
    keep(retainKeyboardFrame());
    kb.show();
    expect(BackRegistry.dispatch()).toBe(true);
    expect(consumer).toHaveBeenCalledTimes(1);
    expect(kb.dismiss).not.toHaveBeenCalled();
  });
});
