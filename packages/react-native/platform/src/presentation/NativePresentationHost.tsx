// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NativePresentationHost: the library's presentation host on iOS. It renders the native `AstryxPresentationHost`
 * (ios/presentation/AstryxPresentationHostView.mm), which presents its children in a UIKit container, and maps the
 * library's PresentationHostProps onto the native props and events. Kind `sheet` is built natively, and from the
 * view's revision 2 `pageSheet`, `formSheet`, `fullScreen` and `overFullScreen` (sent as kind `sheet` with its
 * `presentationStyle`, which a revision-1 binary ignores); `supports(kind)` answers for those, and only where the
 * component is registered (not Android, web, Jest or an app without the pod); the library then draws its own surface.
 * Simulator evidence only (see the README).
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import type {
  DismissReason,
  PresentationHost,
  PresentationHostProps,
  PresentationKind,
  SheetOptions,
} from './types';
import {useNativeAppearance} from '../appearance';
import {AstryxPlatform} from '../platform';
import {AstryxPlatformInfo} from '../platformInfo/platformInfo';
import {fail} from '../result';
import NativePresentationHostView from '../specs/AstryxPresentationHostNativeComponent';
import {presentationHostOverride} from '../overrides/presentationHost';
import {reportUnknownProps} from '../warnings';

export const NATIVE_PRESENTATION_COMPONENT_NAME = 'AstryxPresentationHost';
/** The kinds the native view builds at revision 1; the reserved ones (codegen enum) present nothing. */
export const NATIVE_PRESENTATION_KINDS: ReadonlySet<PresentationKind> =
  new Set<PresentationKind>(['sheet']);
/** The kinds the native view builds from revision 2 (`presentationStyle`). */
export const NATIVE_PRESENTATION_STYLE_KINDS: ReadonlySet<PresentationKind> =
  new Set<PresentationKind>([
    'pageSheet',
    'formSheet',
    'fullScreen',
    'overFullScreen',
  ]);
/** The native view's revision that presents NATIVE_PRESENTATION_STYLE_KINDS. */
export const PRESENTATION_STYLE_REVISION = 2;

type WireStyle =
  'sheet' | 'pageSheet' | 'formSheet' | 'fullScreen' | 'overFullScreen';

/** The native `presentationStyle` for a built kind. */
function wireStyle(kind: PresentationKind): WireStyle {
  switch (kind) {
    case 'pageSheet':
    case 'formSheet':
    case 'fullScreen':
    case 'overFullScreen':
      return kind;
    default:
      return 'sheet';
  }
}

/** Whether this binary's native view builds `kind` (the revision comes from AstryxPlatformInfo's constants). */
export function isPresentationKindBuilt(kind: PresentationKind): boolean {
  if (NATIVE_PRESENTATION_KINDS.has(kind)) {
    return true;
  }
  return (
    NATIVE_PRESENTATION_STYLE_KINDS.has(kind) &&
    AstryxPlatformInfo.hasComponentRevision(
      NATIVE_PRESENTATION_COMPONENT_NAME,
      PRESENTATION_STYLE_REVISION,
    )
  );
}

/** Whether the native presentation host is registered (iOS with the pod linked). Read once. @platform ios */
export function isPresentationHostAvailable(): boolean {
  return (
    Platform.OS === 'ios' &&
    AstryxPlatform.isRegistered(NATIVE_PRESENTATION_COMPONENT_NAME)
  );
}

const REASONS: ReadonlySet<string> = new Set<DismissReason>([
  'swipe',
  'scrim',
  'escape',
  'back',
  'system',
]);

export function NativePresentationHost(
  props: PresentationHostProps,
): React.JSX.Element | null {
  if (__DEV__) {
    reportUnknownProps('PresentationHostView', props);
  }
  const {
    kind,
    isPresented,
    isModal,
    canDismiss,
    sheet,
    animation,
    statusBarHidden,
    statusBarStyle,
    colorScheme,
    estimatedSize,
    testID,
    onPresented,
    onDismissAttempt,
    onUserDismiss,
    onDismissed,
    onStopChange,
    onError,
    children,
  } = props;
  // Before the kind checks, so an unknown sheet option reports for any kind.
  if (__DEV__) {
    reportUnknownProps('PresentationHostView sheet', sheet);
  }
  // A kind this binary does not build is reported once and presents nothing (principle 11: never a silent no-op).
  const isSupported = isPresentationKindBuilt(kind);
  const reportError = React.useRef(onError);
  reportError.current = onError;
  React.useEffect(() => {
    if (isSupported) {
      return;
    }
    const failure = fail<never>(
      'unsupported',
      NATIVE_PRESENTATION_STYLE_KINDS.has(kind)
        ? `The native presentation host presents \`${kind}\` from revision ${PRESENTATION_STYLE_REVISION}; this binary's is ${AstryxPlatformInfo.componentRevision(NATIVE_PRESENTATION_COMPONENT_NAME) ?? 'unknown'}`
        : `The native presentation host does not present \`${kind}\` in this build; it is reserved`,
    );
    if (reportError.current !== undefined) {
      reportError.current(failure);
    } else if (__DEV__) {
      console.warn(
        `PresentationHostView: ${failure.message} (pass onError, or ask supports(kind) first)`,
      );
    }
  }, [isSupported, kind]);
  // Names and a mode across the bridge (README, "Appearance across the bridge"); `colorScheme` stays for older binaries.
  // An omitted `colorScheme` is the provider's scheme, else `system`: '' on the wire, `unspecified` in the enum prop.
  const appearance = useNativeAppearance(colorScheme);
  if (!isSupported) {
    return null;
  }
  return (
    <NativePresentationHostView
      style={styles.host}
      {...(testID !== undefined ? {testID} : null)}
      // Every built kind is a `sheet` on the wire; the style says which (a revision-1 binary ignores it).
      kind="sheet"
      presentationStyle={wireStyle(kind)}
      animation={animation ?? 'default'}
      statusBarHidden={statusBarHidden === true}
      statusBarStyle={statusBarStyle ?? 'auto'}
      isPresented={isPresented}
      isModal={isModal}
      canDismiss={canDismiss}
      colorScheme={
        appearance.colorScheme === 'light' || appearance.colorScheme === 'dark'
          ? appearance.colorScheme
          : 'unspecified'
      }
      appearance={appearance}
      estimatedWidth={estimatedSize.width}
      estimatedHeight={estimatedSize.height}
      {...(sheet !== undefined && kind === 'sheet'
        ? {
            sheetTallest: sheet.tallest,
            sheetHeights: sheet.heights ?? [],
            sheetFitHeight: sheet.fitHeight ?? 0,
            sheetSelectedIndex: sheet.selectedIndex ?? 0,
            sheetGrabber: sheetFlag(sheet, 'hasGrabber') ?? true,
            sheetScrollExpands: sheetFlag(sheet, 'expandsOnScroll') ?? true,
            sheetCornerRadius: sheet.cornerRadius ?? -1,
            sheetCovered: sheetFlag(sheet, 'isCovered') ?? false,
            sheetRetained: sheetFlag(sheet, 'isRetained') ?? false,
          }
        : null)}
      // One object per event (principle 9); an unknown native dismiss reason reads as `system`.
      onPresent={() => onPresented?.({})}
      onDismissAttempt={event =>
        onDismissAttempt?.({
          reason: event.nativeEvent.reason === 'escape' ? 'escape' : 'swipe',
        })
      }
      onUserDismiss={event =>
        onUserDismiss({
          reason: REASONS.has(event.nativeEvent.reason)
            ? (event.nativeEvent.reason as DismissReason)
            : 'system',
        })
      }
      onDismissed={() => onDismissed({})}
      onDetentChange={event =>
        onStopChange?.({index: event.nativeEvent.index})
      }>
      {children}
    </NativePresentationHostView>
  );
}

/** The host in the page: absolutely placed (its shadow node sizes it to the presented view) and never a touch target. */
const styles = StyleSheet.create({host: {position: 'absolute'}});

/** The native host, or the test seam's stand-in while one is set (`/testing`'s `mockPresentationHost`). */
function PresentationHostEntry(
  props: PresentationHostProps,
): React.JSX.Element | null {
  const StandIn = presentationHostOverride.component;
  return StandIn ? (
    <StandIn {...props} />
  ) : (
    <NativePresentationHost {...props} />
  );
}

export const nativePresentationHost: PresentationHost = {
  /** Whether the native host is linked here (iOS with the pod); `supports(kind)` says what it presents. */
  isAvailable: () =>
    presentationHostOverride.component ? true : isPresentationHostAvailable(),
  supports: kind =>
    presentationHostOverride.kinds
      ? presentationHostOverride.kinds.has(kind)
      : isPresentationKindBuilt(kind) && isPresentationHostAvailable(),
  component: PresentationHostEntry,
};

/** A sheet option's flag as given. */
function sheetFlag(
  sheet: SheetOptions,
  name: 'hasGrabber' | 'expandsOnScroll' | 'isCovered' | 'isRetained',
): boolean | undefined {
  let value = sheet[name];
  return value;
}
