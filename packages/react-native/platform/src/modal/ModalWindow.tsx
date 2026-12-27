// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ModalWindow: a full-screen transparent window for the library's drawn sheets, over the native `AstryxModalHost`
 * (ios/modal/AstryxModalHostView.mm): React Native's Modal host presenting from the top of the presentation stack, so two
 * windows can be siblings — each drawn sheet keeps its own window at its own place in the tree (its providers). Internal:
 * reached through `/host` by the library's sheet host, never an app import.
 * - `modalWindowView()` returns the component when this binary registers `AstryxModalHost` (iOS), or a test stand-in
 *   (`/testing`'s `mockPresentationHost({siblingWindows: true})`); null otherwise (Android, web, an older binary): the
 *   library then keeps one shared React Native Modal per tree.
 * - Like React Native's Modal on iOS, the window stays mounted until the native side reports it dismissed (`onDismiss`),
 *   so a closing window is not torn down mid-dismissal.
 * - Touches inside the window stay inside it (the host claims the responder, as React Native's Modal does).
 * Known gaps against React Native's Modal wrapper: the virtualized-list and scroll-view contexts are not reset inside
 * the window (a list inside a drawn sheet sits in its own scroll view already); no development inspector container.
 */
import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import type {HostComponent} from 'react-native';
import {AstryxPlatform} from '../platform';
import NativeModalHost from '../specs/AstryxModalHostNativeComponent';
import type {NativeProps as ModalHostNativeProps} from '../specs/AstryxModalHostNativeComponent';
import {presentationHostOverride} from '../overrides/presentationHost';

export const MODAL_HOST_NAME = 'AstryxModalHost';

export type ModalWindowProps = {
  visible: boolean;
  /** The system's back or VoiceOver escape asked the window's top content to close (also a blocked swipe on a page sheet). */
  onRequestClose: () => void;
  /** The native window is gone (after `visible` turned false). */
  onDismiss?: () => void;
  /**
   * The system took the window away while `visible` was still true (a window that could not be presented again after
   * one below it closed): the owner must close through its own path. A development warning says so.
   */
  onSystemDismiss?: () => void;
  /** `overFullScreen` (default; the drawn sheets' transparent window) or a system page sheet (hosts and checks). */
  presentationStyle?: 'overFullScreen' | 'pageSheet';
  testID?: string;
  children?: React.ReactNode;
};

/** Whether this binary registers the native modal host (iOS with the platform linked). */
export function isModalHostAvailable(): boolean {
  return Platform.OS === 'ios' && AstryxPlatform.isRegistered(MODAL_HOST_NAME);
}

/** An iOS binary with the platform linked (its presentation host) but without the modal host: an older binary. */
export function lacksModalHost(): boolean {
  return (
    Platform.OS === 'ios' &&
    AstryxPlatform.isRegistered('AstryxPresentationHost') &&
    !AstryxPlatform.isRegistered(MODAL_HOST_NAME)
  );
}

const Host = NativeModalHost as unknown as HostComponent<ModalHostNativeProps>;
const claim = () => true;

/**
 * After the system took the window away (`gone`): `open` while the owner still shows it — the Host stays mounted with
 * `visible={false}` so React Native cannot present it again on its own; `closed` once the owner's `visible` went false —
 * nothing renders (its content unmounts); the next `visible` true starts over.
 */
type Gone = 'no' | 'open' | 'closed';

export function NativeModalWindow({
  visible,
  onRequestClose,
  onDismiss,
  onSystemDismiss,
  presentationStyle = 'overFullScreen',
  testID,
  children,
}: ModalWindowProps): React.JSX.Element | null {
  // Mounted while visible, and after `visible` turns false until the native window reports it is gone.
  const [rendered, setRendered] = React.useState(visible);
  const [gone, setGone] = React.useState<Gone>('no');
  const visibleRef = React.useRef(visible);
  visibleRef.current = visible;
  // Dismissals the owning component asked for (visible true → false while the window was up) whose gone report has not come yet:
  // such a report, arriving after a quick reopen, is that dismissal's, not the system taking the reopened window away.
  const asked = React.useRef(0);
  const goneNow = React.useRef(gone);
  goneNow.current = gone;
  const wasVisible = React.useRef(visible);
  React.useLayoutEffect(() => {
    if (wasVisible.current && !visible && goneNow.current === 'no') {
      asked.current += 1;
    }
    wasVisible.current = visible;
  }, [visible]);
  if (gone === 'open' && !visible) {
    setGone('closed');
  }
  if (gone === 'closed' && visible) {
    setGone('no');
  }
  if (visible && !rendered) {
    setRendered(true);
  }
  if (!visible && (gone !== 'no' || !rendered)) {
    return null;
  }
  return (
    <Host
      visible={visible && gone === 'no'}
      transparent={presentationStyle === 'overFullScreen'}
      animationType="none"
      presentationStyle={presentationStyle}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onRequestClose}
      onDismiss={() => {
        if (asked.current > 0) {
          asked.current -= 1;
          if (!visibleRef.current) {
            setRendered(false);
          }
        } else if (visibleRef.current) {
          // Gone while still meant to be shown: the owner closes it (else it would stay "open" with nothing on screen).
          if (__DEV__) {
            console.warn(
              'ModalWindow: the system dismissed a window that was still visible; closing it through its owner.',
            );
          }
          setGone('open');
          onSystemDismiss?.();
        } else {
          setRendered(false);
        }
        onDismiss?.();
      }}
      onStartShouldSetResponder={claim}
      testID={testID}
      style={styles.host}>
      <View style={styles.fill} collapsable={false} pointerEvents="box-none">
        {children}
      </View>
    </Host>
  );
}

/** The window component: the native host where registered, a test stand-in while set, else null (one shared Modal). */
export function modalWindowView(): React.ComponentType<ModalWindowProps> | null {
  if (presentationHostOverride.modalWindow !== undefined) {
    return presentationHostOverride.modalWindow;
  }
  return isModalHostAvailable() ? NativeModalWindow : null;
}

const styles = StyleSheet.create({
  host: {position: 'absolute'},
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'transparent',
  },
});
