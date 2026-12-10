// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `SafeAreaProvider`, its contexts and hooks (react-native-safe-area-context's names and behaviour, so an app
 * moves over by changing the import). The provider renders the native `AstryxSafeAreaProvider`, which measures its
 * own safe area and frame; the subtree reads them with `useSafeAreaInsets()` / `useSafeAreaFrame()`.
 *
 * First numbers (no first-frame jump): `initialMetrics` when given, else the enclosing provider's, else the window's now
 * from the module's synchronous constants (`AstryxSafeArea.windowMetrics()`, kept live natively; the right values for a
 * provider that fills the window, also when it mounts after a rotation). With none of them (`initialMetrics={null}`, or no window yet) the children wait for the first native
 * measurement, as react-native-safe-area-context does. Where the native provider is absent (web, Jest, an older
 * binary) no measurement will come: the subtree gets the first numbers, or zeros (`usePlatformStatus()`'s `safeArea`
 * row says which).
 */
import React from 'react';
import {Dimensions, Platform, StyleSheet, View} from 'react-native';
import type {NativeSyntheticEvent} from 'react-native';
import {AstryxPlatform} from '../platform';
import type {SafeAreaInsetsChangeEvent} from '../specs/AstryxSafeAreaProviderNativeComponent';
// The view's spec is imported here, beside its probe (isSafeAreaProviderAvailable): the project host check keeps it optional.
import SafeAreaProviderHost from '../specs/AstryxSafeAreaProviderNativeComponent';
import {AstryxSafeArea} from './safeArea';
import type {EdgeInsets, Metrics, Rect, SafeAreaProviderProps} from './types';

export const SAFE_AREA_PROVIDER_NAME = 'AstryxSafeAreaProvider';

/** The nearest provider's insets (null outside every provider). */
export const SafeAreaInsetsContext = React.createContext<EdgeInsets | null>(
  null,
);
SafeAreaInsetsContext.displayName = 'SafeAreaInsetsContext';

/** The nearest provider's frame in its window (null outside every provider). */
export const SafeAreaFrameContext = React.createContext<Rect | null>(null);
SafeAreaFrameContext.displayName = 'SafeAreaFrameContext';

const ZERO_INSETS: EdgeInsets = {top: 0, right: 0, bottom: 0, left: 0};
const NO_PROVIDER =
  'No safe area value available. Make sure you are rendering `<SafeAreaProvider>` at the top of your app.';

/** Whether this binary registers the native provider (iOS and Android with the platform linked). */
export function isSafeAreaProviderAvailable(): boolean {
  return (
    (Platform.OS === 'ios' || Platform.OS === 'android') &&
    AstryxPlatform.isRegistered(SAFE_AREA_PROVIDER_NAME)
  );
}

const sameInsets = (a: EdgeInsets | null, b: EdgeInsets): boolean =>
  a !== null &&
  a.top === b.top &&
  a.right === b.right &&
  a.bottom === b.bottom &&
  a.left === b.left;
const sameFrame = (a: Rect, b: Rect): boolean =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

function windowFrame(): Rect {
  const {width, height} = Dimensions.get('window');
  return {x: 0, y: 0, width, height};
}

/** The first insets and frame (see the file comment): explicit, inherited, the window's, or none yet. */
function firstMetrics(
  props: {
    readonly initialMetrics: Metrics | null | undefined;
    readonly initialSafeAreaInsets: EdgeInsets | null | undefined;
  },
  parentInsets: EdgeInsets | null,
  parentFrame: Rect | null,
): {insets: EdgeInsets | null; frame: Rect} {
  if (props.initialMetrics !== undefined)
    return {
      insets: props.initialMetrics?.insets ?? null,
      frame: props.initialMetrics?.frame ?? parentFrame ?? windowFrame(),
    };
  if (props.initialSafeAreaInsets != null)
    return {
      insets: props.initialSafeAreaInsets,
      frame: parentFrame ?? windowFrame(),
    };
  if (parentInsets !== null)
    return {insets: parentInsets, frame: parentFrame ?? windowFrame()};
  const window: Metrics | null = AstryxSafeArea.windowMetrics();
  return {
    insets: window?.insets ?? null,
    frame: window?.frame ?? parentFrame ?? windowFrame(),
  };
}

export function SafeAreaProvider(
  props: SafeAreaProviderProps,
): React.JSX.Element {
  const {
    children,
    initialMetrics,
    initialSafeAreaInsets,
    onMetricsChange,
    style,
    ...rest
  } = props;
  const parentInsets = React.useContext(SafeAreaInsetsContext);
  const parentFrame = React.useContext(SafeAreaFrameContext);
  const [first] = React.useState(() =>
    firstMetrics(
      {initialMetrics, initialSafeAreaInsets},
      parentInsets,
      parentFrame,
    ),
  );
  const [insets, setInsets] = React.useState<EdgeInsets | null>(first.insets);
  const [frame, setFrame] = React.useState<Rect>(first.frame);
  const Host = SafeAreaProviderHost;
  const isNative = isSafeAreaProviderAvailable();

  const onMetricsChangeRef = React.useRef(onMetricsChange);
  onMetricsChangeRef.current = onMetricsChange;
  const onInsetsChange = React.useCallback(
    (event: NativeSyntheticEvent<SafeAreaInsetsChangeEvent>) => {
      const next = event.nativeEvent;
      const nextInsets: EdgeInsets = {
        top: next.insets.top,
        right: next.insets.right,
        bottom: next.insets.bottom,
        left: next.insets.left,
      };
      const nextFrame: Rect = {
        x: next.frame.x,
        y: next.frame.y,
        width: next.frame.width,
        height: next.frame.height,
      };
      setInsets(current =>
        sameInsets(current, nextInsets) ? current : nextInsets,
      );
      setFrame(current =>
        sameFrame(current, nextFrame) ? current : nextFrame,
      );
      onMetricsChangeRef.current?.({insets: nextInsets, frame: nextFrame});
    },
    [],
  );

  // Without the native view no measurement comes: never hold the children back.
  const value = insets ?? (isNative ? null : ZERO_INSETS);
  const content =
    value === null ? null : (
      <SafeAreaFrameContext.Provider value={frame}>
        <SafeAreaInsetsContext.Provider value={value}>
          {children}
        </SafeAreaInsetsContext.Provider>
      </SafeAreaFrameContext.Provider>
    );
  if (!isNative) {
    return (
      <View {...rest} style={[styles.fill, style]}>
        {content}
      </View>
    );
  }
  return (
    <Host
      {...rest}
      style={[styles.fill, style]}
      onInsetsChange={onInsetsChange}>
      {content}
    </Host>
  );
}

/** The nearest provider's safe-area insets. Throws outside every `SafeAreaProvider` (as react-native-safe-area-context). */
export function useSafeAreaInsets(): EdgeInsets {
  const insets = React.useContext(SafeAreaInsetsContext);
  if (insets === null) throw new Error(NO_PROVIDER);
  return insets;
}

/** The nearest provider's frame in its window. Throws outside every `SafeAreaProvider`. */
export function useSafeAreaFrame(): Rect {
  const frame = React.useContext(SafeAreaFrameContext);
  if (frame === null) throw new Error(NO_PROVIDER);
  return frame;
}

const styles = StyleSheet.create({fill: {flex: 1}});
