// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A plain vector view for Jest: the built-in icons are vector glyphs drawn by the platform's `AstryxVectorView`, so a
 * Jest run without it draws no icon and `Icon` warns once. `installPlainVectorViewForTesting()` gives the run a view
 * that draws nothing but keeps the icon's frame, accessibility, testID and the serialised `scene` on a `View` host — what
 * a test needs to find an icon and read what it drew. It is installed as a capability handle with a standing
 * registration answer (`setViewRegisteredDefaultForTesting`), both of which `mockPlatform(…).restore()` /
 * `resetPlatformForTesting()` leave in place; `setViewRegisteredForTesting(VECTOR_VIEW_NAME, false)` still takes it
 * away for a test about the absent view, and a `mockPlatform({native: {VectorView}})` double (the recording platform)
 * wins over it.
 *
 * Usage, once per Jest environment (a setup file): `installPlainVectorViewForTesting()`.
 */
import React from 'react';
import {View} from 'react-native';
import {registerCapabilityHandles} from '../nativeHandles';
import {setViewRegisteredDefaultForTesting} from '../platform';
import {VECTOR_VIEW_NAME} from '../vector/VectorView';

type PlainVectorViewProps = {
  scene?: string;
  onVectorError?: unknown;
  style?: unknown;
  testID?: string;
};

export const PlainVectorView = React.forwardRef<
  React.ComponentRef<typeof View>,
  PlainVectorViewProps
>(function PlainVectorViewImpl({onVectorError: _onVectorError, ...rest}, ref) {
  // `scene` (the serialised VectorScene) stays on the host, so a test can read what the icon drew.
  return <View ref={ref} {...(rest as object)} />;
});
PlainVectorView.displayName = 'PlainVectorView';

/** Installs `PlainVectorView` as the platform's vector view for this Jest environment (idempotent). */
export function installPlainVectorViewForTesting(): void {
  registerCapabilityHandles('testing:vector-view', {
    VectorView: PlainVectorView,
  });
  setViewRegisteredDefaultForTesting(VECTOR_VIEW_NAME, true);
}
