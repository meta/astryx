// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * platform/keyboard.ts: useKeyboardOverlap (the overlap a dock adds as bottom padding, from the shared keyboard frame
 * and the measured view's window frame), useKeyboardInset (the shared frame's docked height, the one implementation
 * behind the library's keyboard-lifted surfaces) and useKeyboardCurve (the next layout rides the keyboard's own curve).
 * Render-model facts: the measurements are mocked, as Jest lays nothing out.
 */
import React from 'react';
import {
  Dimensions,
  Keyboard,
  LayoutAnimation,
  Platform,
  View,
  type HostInstance,
  type KeyboardEvent,
} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {
  anchorsToBottom,
  dockedFrame,
  keyboardLayoutAnimation,
  KeyboardOverlapModeProvider,
  nativeSheetKeyboardOverlapMode,
  NO_KEYBOARD,
  resetKeyboardFrameForTesting,
  setKeyboardFrameForTesting,
  useKeyboardCurve,
  useKeyboardFrame,
  useKeyboardInset,
  useKeyboardOverlap,
  useKeyboardOverlapMode,
} from './keyboard';
import type {KeyboardOverlapMode} from './keyboard';

type Frame = [number, number, number, number];

function Probe({
  onValue,
  frameRef,
  isBottomAnchored,
  animate,
}: {
  onValue: (overlap: number) => void;
  frameRef: React.RefObject<HostInstance | null>;
  isBottomAnchored?: boolean;
  animate?: boolean;
}): React.JSX.Element {
  const {overlap} = useKeyboardOverlap(frameRef, {
    isBottomAnchored: isBottomAnchored === true,
    ...(animate === undefined ? null : {animate}),
  });
  onValue(overlap);
  return <View />;
}

describe('useKeyboardOverlap', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    jest.useRealTimers();
  });

  it('is the view bottom (window coordinates) minus the keyboard top, measured again once a sheet has moved with the keyboard', () => {
    // A form sheet: at its medium detent its bottom is the window's bottom (844); then it grows to large. Its bottom
    // stays, so the overlap is the keyboard height; a sheet that ended above the keyboard would need none.
    let frame: Frame = [0, 400, 390, 444];
    const node = {
      measureInWindow: (cb: (...args: Frame) => void) => cb(...frame),
    };
    const ref = {current: node as unknown as HostInstance};
    let overlap = -1;
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Probe frameRef={ref} onValue={value => (overlap = value)} />,
      );
    });
    expect(overlap).toBe(0);
    act(() =>
      setKeyboardFrameForTesting({top: 508, height: 336, duration: 250}),
    );
    expect(overlap).toBe(336);
    // The sheet moved while the keyboard animated (here: it now ends 40 dp higher); the settle pass measures again.
    frame = [0, 60, 390, 744];
    act(() => jest.advanceTimersByTime(300));
    expect(overlap).toBe(296);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(overlap).toBe(0);
    // A view that ends above the keyboard (a window that already resized) adds nothing.
    frame = [0, 0, 390, 500];
    act(() => setKeyboardFrameForTesting({top: 508, height: 336, duration: 0}));
    expect(overlap).toBe(0);
    act(() => tree!.unmount());
  });

  it("isBottomAnchored (a form sheet's root): the keyboard height, whatever the sheet-relative measurement says", () => {
    // Inside a native sheet React Native reports the root at y 0 (its own origin), so measuring would come out short.
    const node = {
      measureInWindow: (cb: (...args: Frame) => void) => cb(0, 0, 390, 782),
    };
    const ref = {current: node as unknown as HostInstance};
    let overlap = -1;
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Probe
          frameRef={ref}
          isBottomAnchored
          onValue={value => (overlap = value)}
        />,
      );
    });
    act(() => setKeyboardFrameForTesting({top: 508, height: 336, duration: 0}));
    expect(overlap).toBe(336);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(overlap).toBe(0);
    act(() => tree!.unmount());
  });

  it("isBottomAnchored: the overlap changes in the keyboard frame's own commit (the one the keyboard curve was configured for), not a later one", () => {
    // A listener configures the keyboard curve on the event; the frame's commit consumes it. An overlap set in an effect
    // after that commit would land in a second, un-animated commit: the composer under the rising keyboard, jumping at
    // the end. Here every render's value is recorded: the first render after the frame change already carries 336.
    const ref = {
      current: {
        measureInWindow: (cb: (...args: Frame) => void) => cb(0, 0, 390, 782),
      } as unknown as HostInstance,
    };
    const seen: number[] = [];
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Probe
          frameRef={ref}
          isBottomAnchored
          onValue={value => seen.push(value)}
        />,
      );
    });
    seen.length = 0;
    act(() =>
      setKeyboardFrameForTesting({top: 508, height: 336, duration: 250}),
    );
    expect(seen[0]).toBe(336);
    expect(seen.every(value => value === 336)).toBe(true);
    act(() => tree!.unmount());
  });

  it('measured (no window anchor): the padding commit after the measurement configures the keyboard curve itself, once per value (iOS)', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    const configure = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    // The view's bottom at 782 in window coordinates; a keyboard whose top is 508 covers 274 of it.
    const ref = {
      current: {
        measureInWindow: (cb: (...args: Frame) => void) => cb(0, 0, 390, 782),
      } as unknown as HostInstance,
    };
    let overlap = -1;
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      act(() => {
        tree = renderer.create(
          <Probe frameRef={ref} onValue={value => (overlap = value)} />,
        );
      });
      configure.mockClear();
      act(() =>
        setKeyboardFrameForTesting({top: 508, height: 336, duration: 250}),
      );
      expect(overlap).toBe(274);
      expect(configure).toHaveBeenCalledTimes(1);
      expect(configure.mock.calls[0]?.[0]).toMatchObject({
        duration: 250,
        update: {duration: 250, type: 'keyboard'},
      });
      // The settle re-measure finds the same value: no second configuration.
      act(() => {
        jest.advanceTimersByTime(400);
      });
      expect(configure).toHaveBeenCalledTimes(1);
      // The hide (its event carries the platform's duration) rides its curve too.
      act(() =>
        setKeyboardFrameForTesting({top: null, height: 0, duration: 250}),
      );
      expect(overlap).toBe(0);
      expect(configure).toHaveBeenCalledTimes(2);
      act(() => tree!.unmount());
      // `animate: false` (a covered screen's accessory, whose layout does not follow the overlap): the value still
      // changes, nothing is armed.
      configure.mockClear();
      act(() => {
        tree = renderer.create(
          <Probe
            frameRef={ref}
            animate={false}
            onValue={value => (overlap = value)}
          />,
        );
      });
      act(() =>
        setKeyboardFrameForTesting({top: 508, height: 336, duration: 250}),
      );
      expect(overlap).toBe(274);
      expect(configure).not.toHaveBeenCalled();
      act(() =>
        setKeyboardFrameForTesting({top: null, height: 0, duration: 250}),
      );
      expect(overlap).toBe(0);
      expect(configure).not.toHaveBeenCalled();
    } finally {
      act(() => tree?.unmount());
      act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
      configure.mockRestore();
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('isBottomAnchored holds only on iPhone: on iPad (a centred form sheet) and Android (a resized window) it measures', () => {
    expect([
      anchorsToBottom('ios', false),
      anchorsToBottom('ios', true),
      anchorsToBottom('android', false),
    ]).toEqual([true, false, false]);
    // An iPad form sheet: a centred card UIKit lifts clear of the keyboard; measured, it ends above the keyboard.
    const isPad = jest
      .spyOn(Platform as {isPad: boolean}, 'isPad', 'get')
      .mockReturnValue(true);
    try {
      const node = {
        measureInWindow: (cb: (...args: Frame) => void) => cb(0, 0, 540, 620),
      };
      const ref = {current: node as unknown as HostInstance};
      let overlap = -1;
      let tree: renderer.ReactTestRenderer | undefined;
      act(() => {
        tree = renderer.create(
          <Probe
            frameRef={ref}
            isBottomAnchored
            onValue={value => (overlap = value)}
          />,
        );
      });
      act(() =>
        setKeyboardFrameForTesting({top: 690, height: 400, duration: 0}),
      );
      expect(overlap).toBe(0);
      act(() => tree!.unmount());
    } finally {
      isPad.mockRestore();
    }
  });
});

describe('keyboard overlap modes', () => {
  afterEach(() => act(() => setKeyboardFrameForTesting(NO_KEYBOARD)));

  it('nativeSheetKeyboardOverlapMode: window-bottom for an iPhone sheet UIKit does not lift; none for a lifted hug sheet; measure (the dock reports what the keyboard still covers) for a tall iPad card', () => {
    expect(nativeSheetKeyboardOverlapMode(false, 'ios', false)).toBe(
      'window-bottom',
    );
    expect(nativeSheetKeyboardOverlapMode(true, 'ios', false)).toBe('none');
    expect(nativeSheetKeyboardOverlapMode(false, 'ios', true, true)).toBe(
      'measure',
    );
    // Without the native dock a measurement inside an iOS sheet is sheet-relative: the iPad card keeps none.
    expect(nativeSheetKeyboardOverlapMode(false, 'ios', true, false)).toBe(
      'none',
    );
    expect(nativeSheetKeyboardOverlapMode(true, 'ios', true, true)).toBe(
      'none',
    );
    expect(nativeSheetKeyboardOverlapMode(false, 'android', false)).toBe(
      'none',
    );
  });

  function ModeProbe({
    onValue,
    mode,
  }: {
    onValue: (overlap: number) => void;
    mode: KeyboardOverlapMode;
  }): React.JSX.Element {
    // A view whose sheet-relative measurement would say it ends well above the keyboard (the unreliable number).
    const ref = React.useRef({
      measureInWindow: (cb: (...args: Frame) => void) => cb(0, 0, 390, 400),
    } as unknown as HostInstance);
    const {overlap} = useKeyboardOverlap(ref, {mode});
    onValue(overlap);
    return <View />;
  }

  it('useKeyboardOverlap with a mode: window-bottom is the keyboard height, none is 0, measure reads the view', () => {
    const results: Record<string, number> = {};
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <>
          <ModeProbe
            mode="window-bottom"
            onValue={value => (results['window-bottom'] = value)}
          />
          <ModeProbe mode="none" onValue={value => (results.none = value)} />
          <ModeProbe
            mode="measure"
            onValue={value => (results.measure = value)}
          />
        </>,
      );
    });
    act(() => setKeyboardFrameForTesting({top: 508, height: 336, duration: 0}));
    expect(results['window-bottom']).toBe(336);
    expect(results.none).toBe(0);
    expect(results.measure).toBe(0);
    act(() => tree!.unmount());
  });

  it("{overlap}: the surface's computed overlap, clamped and rounded, only while a docked keyboard is shown; never a measurement", () => {
    const results: number[] = [];
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ModeProbe
          mode={{overlap: 312.4}}
          onValue={value => results.push(value)}
        />,
      );
    });
    expect(results[results.length - 1]).toBe(0); // keyboard hidden: a stale number never pads
    act(() => setKeyboardFrameForTesting({top: 508, height: 336, duration: 0}));
    expect(results[results.length - 1]).toBe(312);
    act(() =>
      tree!.update(
        <ModeProbe
          mode={{overlap: -20}}
          onValue={value => results.push(value)}
        />,
      ),
    );
    expect(results[results.length - 1]).toBe(0);
    act(() => tree!.unmount());
  });

  it('a surface provides the mode to the docks inside it', () => {
    let seen: KeyboardOverlapMode | undefined;
    function Reader(): null {
      seen = useKeyboardOverlapMode();
      return null;
    }
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Reader />);
    });
    expect(seen).toBe('measure');
    act(() =>
      tree!.update(
        <KeyboardOverlapModeProvider mode="none">
          <Reader />
        </KeyboardOverlapModeProvider>,
      ),
    );
    expect(seen).toBe('none');
    act(() => tree!.unmount());
  });
});

describe('useKeyboardInset', () => {
  afterEach(() => act(() => setKeyboardFrameForTesting(NO_KEYBOARD)));

  function InsetProbe({
    onValue,
    isEnabled,
  }: {
    onValue: (inset: number) => void;
    isEnabled?: boolean;
  }): React.JSX.Element {
    onValue(useKeyboardInset(isEnabled));
    return <View />;
  }

  it('is the docked keyboard height from the shared frame, 0 when hidden, 0 while disabled', () => {
    let inset = -1;
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<InsetProbe onValue={value => (inset = value)} />);
    });
    expect(inset).toBe(0);
    act(() =>
      setKeyboardFrameForTesting({top: 508, height: 336, duration: 250}),
    );
    expect(inset).toBe(336);
    act(() => setKeyboardFrameForTesting(NO_KEYBOARD));
    expect(inset).toBe(0);
    act(() => setKeyboardFrameForTesting({top: 508, height: 336, duration: 0}));
    expect(inset).toBe(336);
    act(() =>
      tree!.update(
        <InsetProbe isEnabled={false} onValue={value => (inset = value)} />,
      ),
    );
    expect(inset).toBe(0);
    // Disabled, the probe was the store's last subscriber, so the store forgot the frame (the next event republishes it).
    act(() =>
      tree!.update(<InsetProbe isEnabled onValue={value => (inset = value)} />),
    );
    act(() => setKeyboardFrameForTesting({top: 508, height: 336, duration: 0}));
    expect(inset).toBe(336);
    act(() => tree!.unmount());
  });

  it('counts only a docked keyboard: an iPad floating keyboard frame (ending above the window) is 0', () => {
    // dockedFrame is the shared rule; the inset reads its height.
    expect(
      dockedFrame(
        {
          endCoordinates: {screenX: 100, screenY: 300, width: 500, height: 260},
          duration: 250,
        },
        1024,
        'ios',
      ),
    ).toEqual({top: null, height: 0, duration: 250});
    expect(
      dockedFrame(
        {
          endCoordinates: {screenX: 0, screenY: 508, width: 390, height: 336},
          duration: 250,
        },
        844,
        'ios',
      ),
    ).toEqual({top: 508, height: 336, duration: 250});
  });

  it('Android edge-to-edge: the frame covers the window below the IME top, the navigation bar under the IME included', () => {
    // Pixel 7, API 36 (density 2.625): IME top 1580 px = 601.905 dp; React Native's height 288.381 dp is the IME inset
    // less the 24 dp gesture bar; the window (914.286 dp) is the whole screen under edge-to-edge.
    const gesture = dockedFrame(
      {
        endCoordinates: {
          screenX: 0,
          screenY: 601.905,
          width: 411.43,
          height: 288.381,
        },
        duration: 0,
      },
      914.286,
      'android',
    );
    expect(gesture.top).toBe(601.905);
    expect(gesture.height).toBeCloseTo(312.381, 2);
    // A surface anchored at the window's bottom and lifted by the frame's height ends at the IME's top.
    expect(914.286 - gesture.height).toBeCloseTo(601.905, 3);
    // 3-button navigation: a 48 dp bar under the IME.
    const buttons = dockedFrame(
      {
        endCoordinates: {
          screenX: 0,
          screenY: 601.905,
          width: 411.43,
          height: 264.381,
        },
        duration: 0,
      },
      914.286,
      'android',
    );
    expect(buttons.height).toBeCloseTo(312.381, 2);
  });

  it("Android without edge-to-edge: the window ends at the IME bottom, so React Native's height is kept unchanged", () => {
    // The window stops above the navigation bar: screenY + height = window height.
    expect(
      dockedFrame(
        {
          endCoordinates: {screenX: 0, screenY: 578, width: 411, height: 288},
          duration: 0,
        },
        866,
        'android',
      ),
    ).toEqual({top: 578, height: 288, duration: 0});
    // Never taller than the window, and no keyboard without a positive height.
    expect(
      dockedFrame(
        {
          endCoordinates: {screenX: 0, screenY: -20, width: 411, height: 300},
          duration: 0,
        },
        200,
        'android',
      ).height,
    ).toBe(200);
    expect(
      dockedFrame(
        {
          endCoordinates: {screenX: 0, screenY: 914, width: 411, height: 0},
          duration: 0,
        },
        914,
        'android',
      ),
    ).toEqual({top: null, height: 0, duration: 0});
  });
});

describe('useKeyboardCurve', () => {
  /** The keyboard notifications through a mocked `Keyboard.addListener`: every handler per event, fired in registration order. */
  function keyboardNotifications() {
    const listeners = new Map<string, Set<(event: unknown) => void>>();
    const addListener = jest
      .spyOn(Keyboard, 'addListener')
      .mockImplementation(((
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
    return {fire, listeners, restore: () => addListener.mockRestore()};
  }
  // A docked keyboard reaches the window's bottom (`dockedFrame`): the fixtures use Jest's window height.
  const WINDOW_HEIGHT = Dimensions.get('window').height;
  const SHOW = {
    duration: 250,
    easing: 'keyboard',
    endCoordinates: {
      screenX: 0,
      screenY: WINDOW_HEIGHT - 336,
      width: 390,
      height: 336,
    },
  };
  const HIDE = {
    duration: 250,
    easing: 'keyboard',
    endCoordinates: {
      screenX: 0,
      screenY: WINDOW_HEIGHT,
      width: 390,
      height: 336,
    },
  };

  it('on iOS a surface that follows the curve gets exactly one configuration per frame change, in either notification order (will-show first, or will-change-frame first), and none when disabled', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    resetKeyboardFrameForTesting();
    const {fire, restore} = keyboardNotifications();
    const configureNext = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    function Surface({isEnabled}: {isEnabled?: boolean}): null {
      useKeyboardFrame();
      useKeyboardCurve(isEnabled);
      return null;
    }
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      act(() => {
        tree = renderer.create(<Surface isEnabled />);
      });
      configureNext.mockClear();
      // The will-show-first order: one configuration, with the event's duration and easing, before the frame's commit.
      fire('keyboardWillShow', SHOW);
      expect(configureNext).toHaveBeenCalledTimes(1);
      expect(configureNext).toHaveBeenLastCalledWith({
        duration: 250,
        update: {duration: 250, type: LayoutAnimation.Types.keyboard},
      });
      fire('keyboardWillChangeFrame', SHOW);
      fire('keyboardDidShow', SHOW);
      expect(configureNext).toHaveBeenCalledTimes(1);
      // The hide: one.
      fire('keyboardWillHide', HIDE);
      fire('keyboardDidHide', HIDE);
      expect(configureNext).toHaveBeenCalledTimes(2);
      // The will-change-frame-first order (another iOS version): still exactly one per change.
      fire('keyboardWillChangeFrame', SHOW);
      expect(configureNext).toHaveBeenCalledTimes(3);
      fire('keyboardWillShow', SHOW);
      fire('keyboardDidChangeFrame', SHOW);
      fire('keyboardDidShow', SHOW);
      expect(configureNext).toHaveBeenCalledTimes(3);
      fire('keyboardWillChangeFrame', HIDE);
      fire('keyboardWillHide', HIDE);
      expect(configureNext).toHaveBeenCalledTimes(4);
      // Disabled: frame changes configure nothing.
      act(() => tree!.update(<Surface isEnabled={false} />));
      configureNext.mockClear();
      fire('keyboardWillShow', SHOW);
      fire('keyboardWillHide', HIDE);
      expect(configureNext).not.toHaveBeenCalled();
    } finally {
      act(() => tree?.unmount());
      restore();
      configureNext.mockRestore();
      resetKeyboardFrameForTesting();
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('the frame store arms the curve itself, right before a frame change it publishes, whichever notification carries it (will-change-frame before will-show on some iOS versions)', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    resetKeyboardFrameForTesting();
    // Every handler per event (the store and the hook both listen to will-show / will-hide), fired in registration order.
    const listeners = new Map<string, Set<(event: unknown) => void>>();
    const addListener = jest
      .spyOn(Keyboard, 'addListener')
      .mockImplementation(((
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
      [...(listeners.get(name) ?? [])].forEach(handler => handler(event));
    const configureNext = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    const seen: Array<number | null> = [];
    function Surface(): null {
      // A surface whose layout derives from the frame and asked for the curve (a window-anchored accessory).
      const frame = useKeyboardFrame();
      useKeyboardCurve();
      seen.push(frame.top);
      return null;
    }
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      act(() => {
        tree = renderer.create(<Surface />);
      });
      configureNext.mockClear();
      const event = SHOW;
      // will-change-frame arrives first, alone: the frame changes in this task, and the curve is armed before that commit.
      act(() => fire('keyboardWillChangeFrame', event));
      expect(seen[seen.length - 1]).toBe(WINDOW_HEIGHT - 336);
      expect(configureNext).toHaveBeenCalledTimes(1);
      expect(configureNext).toHaveBeenLastCalledWith({
        duration: 250,
        update: {duration: 250, type: LayoutAnimation.Types.keyboard},
      });
      // will-show follows with the same frame: no frame change, nothing armed (an armed animation with no commit of its
      // own would take the next unrelated commit).
      act(() => fire('keyboardWillShow', event));
      act(() => fire('keyboardDidShow', event));
      expect(configureNext).toHaveBeenCalledTimes(1);
      // A hide carried by will-hide: one more, for the frame change.
      act(() => fire('keyboardWillHide', HIDE));
      expect(seen[seen.length - 1]).toBeNull();
      expect(configureNext).toHaveBeenCalledTimes(2);
    } finally {
      act(() => tree?.unmount());
      addListener.mockRestore();
      configureNext.mockRestore();
      resetKeyboardFrameForTesting();
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('without a curve follower the store arms nothing on a frame change', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    resetKeyboardFrameForTesting();
    const listeners = new Map<string, (event: unknown) => void>();
    const addListener = jest
      .spyOn(Keyboard, 'addListener')
      .mockImplementation(((
        name: string,
        handler: (event: unknown) => void,
      ) => {
        listeners.set(name, handler);
        return {remove: () => listeners.delete(name)} as unknown as ReturnType<
          typeof Keyboard.addListener
        >;
      }) as unknown as typeof Keyboard.addListener);
    const configureNext = jest
      .spyOn(LayoutAnimation, 'configureNext')
      .mockImplementation(() => undefined);
    function Reader(): null {
      useKeyboardFrame();
      return null;
    }
    let tree: renderer.ReactTestRenderer | undefined;
    try {
      act(() => {
        tree = renderer.create(<Reader />);
      });
      act(() => listeners.get('keyboardWillChangeFrame')!(SHOW));
      expect(configureNext).not.toHaveBeenCalled();
      expect(listeners.has('keyboardWillChangeFrame')).toBe(true);
    } finally {
      act(() => tree?.unmount());
      addListener.mockRestore();
      configureNext.mockRestore();
      resetKeyboardFrameForTesting();
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it("keyboardLayoutAnimation: the event's easing when LayoutAnimation knows it, else the keyboard curve; a 10 ms floor; null without a duration", () => {
    expect(
      keyboardLayoutAnimation({duration: 250, easing: 'easeInEaseOut'}),
    ).toEqual({
      duration: 250,
      update: {duration: 250, type: LayoutAnimation.Types.easeInEaseOut},
    });
    expect(
      keyboardLayoutAnimation({
        duration: 250,
        easing: 'unknownCurve' as unknown as KeyboardEvent['easing'],
      }),
    ).toEqual({
      duration: 250,
      update: {duration: 250, type: LayoutAnimation.Types.keyboard},
    });
    expect(keyboardLayoutAnimation({duration: 3, easing: 'keyboard'})).toEqual({
      duration: 10,
      update: {duration: 10, type: LayoutAnimation.Types.keyboard},
    });
    expect(
      keyboardLayoutAnimation({duration: 0, easing: 'keyboard'}),
    ).toBeNull();
  });
});
