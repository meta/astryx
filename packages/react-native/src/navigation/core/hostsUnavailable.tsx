// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * What a navigator shows when its native host is missing inside a namespaced runtime (an embedder may serve no native
 * stack or tab bar host): a plain in-app message naming what is missing, and a development error, never a blank screen.
 * Outside a namespaced runtime a missing host is the app's configuration (the capability line), and the navigator throws
 * instead.
 */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useAstryx} from '../../theme/useAstryx';
import {textStyle} from '../../theme/typography';
import {hex} from '../chrome/color';
import {isNamespacedRuntime} from '../../../platform/src/hostPrelude';

export type UnavailableNavigator = 'stack' | 'tabs';

/** Whether this runtime is a namespaced runtime, where a missing host gets the message instead of a throw. */
export function showsUnavailableHost(): boolean {
  return isNamespacedRuntime();
}

/** The name of the embedder in the message. */
function hostName(): string {
  const names: string[] = [];
  return names[0] ?? 'this embedder';
}

/** The message, by navigator: "The Astryx router's stack isn't available in this embedder yet." */
export function unavailableHostMessage(
  navigator: UnavailableNavigator,
): string {
  const where = hostName();
  return navigator === 'stack'
    ? `The Astryx router's stack isn't available in ${where} yet.`
    : `The Astryx router's tab bar isn't available in ${where} yet.`;
}

const logged = new Set<UnavailableNavigator>();

/** The in-app message where the navigator would be (fills its place, centred, announced as an alert). */
export function HostUnavailable({
  navigator,
}: {
  navigator: UnavailableNavigator;
}): React.JSX.Element {
  const message = unavailableHostMessage(navigator);
  // The project's theme (its page fill and primary text, the body type scaled with the text size); useAstryx falls back
  // to the library's defaults for the system appearance without a provider.
  const a = useAstryx();
  const fill = hex(a.tokens.color.backgroundBody);
  const ink = hex(a.tokens.color.textPrimary);
  React.useEffect(() => {
    if (__DEV__ && !logged.has(navigator)) {
      logged.add(navigator);
      console.error(
        `Navigation: ${message} The project renders this message in its place.`,
      );
    }
  }, [navigator, message]);
  return (
    <View
      style={[styles.root, {backgroundColor: fill}]}
      accessibilityRole="alert"
      testID={`astryx-navigator-unavailable:${navigator}`}>
      <Text style={[textStyle(a, 'body'), styles.text, {color: ink}]}>
        {message}
      </Text>
    </View>
  );
}

/** Tests: the once-per-navigator development error may fire again. */
export function resetHostUnavailableLogForTesting(): void {
  logged.clear();
}

const styles = StyleSheet.create({
  root: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24},
  text: {textAlign: 'center'},
});
