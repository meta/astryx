// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `mockPresentationHost()`: a JavaScript stand-in for the native presentation host (UIKit's sheet), for Jest suites of
 * apps and of the library. With it, everything that presents natively on iOS — a modal stack route, the library's
 * BottomSheet with `presentation` native or auto — presents through the stand-in instead of the drawn fallback: its
 * content renders in place, inside its presenter's React tree (as the native host keeps it), not in a shared drawn
 * modal. Like UIKit, it reports `onPresented` once presented and `onDismissed` once `isPresented` turns false. The
 * returned controller reads what is presented and fires the user's dismissal (wrap calls in `act`). `restore()` puts
 * the binary's host back. Not native rendering, gesture or device evidence.
 * - `kinds` (default: every kind the current native host builds — `sheet`, `pageSheet`, `formSheet`, `fullScreen`,
 *   `overFullScreen`): the kinds it presents. For any other kind `supports(kind)` is false, so the caller falls back as
 *   it does where the native host does not build that kind: a stack's modal route presents as the detent `sheet` (when
 *   `sheet` is in the set), a BottomSheet draws itself. A stack's routes ask `modal` → `pageSheet`, `fullScreenModal` →
 *   `fullScreen`, `transparentModal` → `overFullScreen`, `formSheet` → `sheet`.
 * - `siblingWindows` (default false): also stand in for the native modal host, so each DRAWN sheet (the fallback) draws
 *   its own window at its own place in the tree (a View with testID `astryx-modal-window`), as on a binary with
 *   `AstryxModalHost`; without it the drawn sheets of a tree share one window, as on an older binary.
 * - Separate from `mockNavigationHosts()` and composable with it (a modal route needs both).
 *   `resetPlatformForTesting()` (and `mockPlatform(…).restore()`) puts the navigation hosts back but leaves this
 *   stand-in until its own `restore()`; the two run in any order.
 */
import React, {useEffect, useLayoutEffect, useRef} from 'react';
import {View} from 'react-native';
import type {
  DismissReason,
  PresentationHostProps,
  PresentationKind,
} from '../presentation/types';
import {
  setModalWindowForTesting,
  setPresentationHostForTesting,
} from '../overrides/presentationHost';
import type {ModalWindowProps} from '../modal/ModalWindow';

export type PresentationHostMock = {
  /** The props of every mounted host that is presented, in mount order (the topmost last). */
  presented(): PresentationHostProps[];
  /** The user dismissed the presentation (`index` into `presented()`, default the topmost): `onUserDismiss`. */
  userDismiss(index?: number, reason?: DismissReason): void;
  /** A blocked dismissal (`canDismiss` false): `onDismissAttempt`, resisted swipe (default) or refused VoiceOver escape. */
  dismissAttempt(index?: number, reason?: 'swipe' | 'escape'): void;
  /** The user moved a sheet to another stop: `onStopChange`. */
  stopChange(stop: number, index?: number): void;
  /**
   * With `siblingWindows`: the system took a visible sibling window away (`index` into the visible windows in mount
   * order, default the topmost): its `onSystemDismiss` then `onDismiss`, as the native modal host reports a window it could
   * not present again.
   */
  systemDismissWindow(index?: number): void;
  /** With `siblingWindows`: the props of the visible stand-in windows, in MOUNT order (natively a later-presented window sits on top). */
  windows(): ModalWindowProps[];
  restore(): void;
};

/** Visible stand-in windows, in mount order (one registry per mock). */
type WindowRegistry = Map<number, ModalWindowProps>;

/** The sibling-window stand-in: its content in place while visible (no window semantics beyond that). */
function standInModalWindow(
  windows: WindowRegistry,
): React.ComponentType<ModalWindowProps> {
  let nextWindow = 1;
  return function StandInModalWindow(
    props: ModalWindowProps,
  ): React.JSX.Element | null {
    const id = useRef(0);
    if (id.current === 0) {
      id.current = nextWindow++;
    }
    useLayoutEffect(() => {
      const mine = id.current;
      if (props.visible) {
        windows.set(mine, props);
      } else {
        windows.delete(mine);
      }
      return () => {
        windows.delete(mine);
      };
    });
    // Gone, as the native host reports it after its dismissal (here: at once): `onDismiss` once per visible → hidden.
    const wasVisible = useRef(props.visible);
    const onDismiss = useRef(props.onDismiss);
    onDismiss.current = props.onDismiss;
    useEffect(() => {
      if (wasVisible.current && !props.visible) {
        onDismiss.current?.();
      }
      wasVisible.current = props.visible;
    }, [props.visible]);
    return props.visible ? (
      <View testID={props.testID ?? 'astryx-modal-window'}>
        {props.children}
      </View>
    ) : null;
  };
}

/** The kinds the current native host builds (revision 2): the stand-in's default. */
const BUILT_KINDS: readonly PresentationKind[] = [
  'sheet',
  'pageSheet',
  'formSheet',
  'fullScreen',
  'overFullScreen',
];

export function mockPresentationHost(
  options: {kinds?: readonly PresentationKind[]; siblingWindows?: boolean} = {},
): PresentationHostMock {
  const kinds = new Set<PresentationKind>(options.kinds ?? BUILT_KINDS);
  const hosts = new Map<number, PresentationHostProps>();
  let nextId = 1;

  function StandInPresentationHost(
    props: PresentationHostProps,
  ): React.JSX.Element {
    const id = useRef(0);
    if (id.current === 0) {
      id.current = nextId++;
    }
    const {isPresented, onPresented, onDismissed, kind, testID, children} =
      props;
    useLayoutEffect(() => {
      hosts.set(id.current, props);
    });
    useEffect(() => {
      const mine = id.current;
      return () => {
        hosts.delete(mine);
      };
    }, []);
    // Presented / gone, as the native host reports them after UIKit's transition (here: at once).
    const presentedRef = useRef(onPresented);
    presentedRef.current = onPresented;
    const dismissedRef = useRef(onDismissed);
    dismissedRef.current = onDismissed;
    const wasPresented = useRef(false);
    useEffect(() => {
      if (isPresented) {
        wasPresented.current = true;
        presentedRef.current?.({});
      } else if (wasPresented.current) {
        wasPresented.current = false;
        dismissedRef.current({});
      }
    }, [isPresented]);
    return (
      <View testID={testID ?? `astryx-presentation-host:${kind}`}>
        {children}
      </View>
    );
  }

  setPresentationHostForTesting({component: StandInPresentationHost, kinds});
  const windows: WindowRegistry = new Map();
  setModalWindowForTesting(
    options.siblingWindows ? standInModalWindow(windows) : null,
  );
  const presented = () =>
    [...hosts.values()].filter(props => props.isPresented);
  const at = (index?: number) => {
    const list = presented();
    return list[index ?? list.length - 1];
  };
  return {
    presented,
    userDismiss: (index, reason = 'swipe') =>
      at(index)?.onUserDismiss({reason}),
    dismissAttempt: (index, reason = 'swipe') =>
      at(index)?.onDismissAttempt?.({reason}),
    stopChange: (stop, index) => at(index)?.onStopChange?.({index: stop}),
    systemDismissWindow: index => {
      const list = [...windows.values()];
      const target = list[index ?? list.length - 1];
      target?.onSystemDismiss?.();
      target?.onDismiss?.();
    },
    windows: () => [...windows.values()],
    restore: () => {
      setPresentationHostForTesting(undefined);
      setModalWindowForTesting(undefined);
    },
  };
}
