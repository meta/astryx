// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Base target for the non-visual providers (Theme, MediaTheme, SyntaxTheme, InternationalizationProvider).
 *
 * The props are B01's `RNBaseProps` (src/contract/base.ts) and the mapping is B01's `baseTargetProps`
 * (src/internal/base.ts): `id` → `testID` + `nativeID`; `isHidden` → `display: 'none'` + hidden from
 * accessibility. What a provider adds: it renders no view of its own, so the base-target View exists only when
 * `id` or `isHidden` is given (even `isHidden={false}`, so a later toggle does not remount children), and while
 * shown it is `display: 'contents'`, taking no part in layout (New Architecture).
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {baseTargetProps} from '../../internal/base';

export function ProviderBoundary({
  id,
  isHidden,
  children,
}: RNBaseProps & {children: React.ReactNode}): React.JSX.Element {
  if (id === undefined && isHidden === undefined) {
    return <>{children}</>;
  }
  const base = baseTargetProps({
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  });
  return (
    <View
      {...base}
      style={[layout.shown, base.style]}
      accessibilityElementsHidden={base.accessibilityElementsHidden ?? false}
      importantForAccessibility={base.importantForAccessibility ?? 'auto'}>
      {children}
    </View>
  );
}

const layout = StyleSheet.create({shown: {display: 'contents'}});
