// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `NativeVectorView`: the platform's own path view (iOS CoreGraphics: ios/vector/AstryxVectorView.mm; Android
 * Canvas: android/…/vector/AstryxVectorView.kt) drawing one `VectorScene` (types.ts), serialised once per scene object.
 * The scene's `version` must be one this binary reads: `AstryxVectorInfo.version()` (vectorInfo.ts) is the highest.
 *
 *   if (isNativeVectorViewAvailable()) <NativeVectorView scene={scene} accessibilityLabel="Sales by month" style={{height: 120}} />
 *
 * - It takes no touches by default and is hidden from screen readers unless given `accessibilityLabel` (then it is one
 *   image); every ViewProps accessibility prop given wins over those defaults.
 * - `onError` delivers one object (`AstryxFailure`): `unreadable`, `unsupported-version` or `too-deep` when the native
 *   side cannot read a scene (once per scene), `error` for a token this JavaScript does not know, and `no-native-view`
 *   once per mount where the view is absent (the absent-view contract, src/result.ts).
 * - Absent (the web, Jest, an older binary): it renders `fallback`; by default a plain View with the same style,
 *   accessibility props and ref, so the layout holds (a leaf view that takes space, unlike the leaf views that draw
 *   nothing).
 * - The ref is the native view's (measure, layout), or the default fallback View's where the view is absent.
 * - `isLargeContentImage` (iOS, view revision 2): the scene is also the Large Content Viewer image of the nearest
 *   ancestor that shows the viewer (`accessibilityShowsLargeContentViewer`), as a template image the HUD tints; it
 *   follows the scene and is cleared when the view goes. A revision-1 binary and Android ignore it.
 */
import React from 'react';
import {View} from 'react-native';
import type {NativeSyntheticEvent, ViewProps} from 'react-native';
import {useReportNoNativeView, type AbsentViewProps} from '../absentView';
import {handles} from '../nativeHandles';
import {AstryxPlatform} from '../platform';
import {fail} from '../result';
import type {VectorErrorEvent} from '../specs/AstryxVectorViewNativeComponent';
import type {VectorScene} from './types';

export const VECTOR_VIEW_NAME = 'AstryxVectorView';

/** Why the native side did not draw a scene (beyond the common `error` and the absent view's `no-native-view`). */
type VectorReadReason = 'unreadable' | 'unsupported-version' | 'too-deep';

export interface NativeVectorViewProps
  extends Omit<ViewProps, 'children'>, AbsentViewProps<VectorReadReason> {
  /** The scene to draw (types.ts); serialised once per scene object. */
  readonly scene: VectorScene;
  /**
   * iOS: this scene is the Large Content Viewer image of the nearest ancestor showing the viewer
   * (`accessibilityShowsLargeContentViewer`), drawn as a template image the system HUD tints and scales; it follows the
   * scene. Android (no Large Content Viewer) and a revision-1 binary ignore it. Default false.
   */
  readonly isLargeContentImage?: boolean;
}

const READ_REASONS: ReadonlySet<string> = new Set<VectorReadReason>([
  'unreadable',
  'unsupported-version',
  'too-deep',
]);

/** Whether this binary registers the vector view (iOS and Android with the platform's core natives). */
export function isNativeVectorViewAvailable(): boolean {
  return (
    handles().VectorView !== null &&
    AstryxPlatform.isRegistered(VECTOR_VIEW_NAME)
  );
}

type HostRef = React.ComponentRef<typeof View>;

export const NativeVectorView = React.forwardRef<
  HostRef,
  NativeVectorViewProps
>(function NativeVectorViewImpl(
  {
    scene,
    fallback,
    onError,
    pointerEvents = 'none',
    isLargeContentImage = false,
    ...rest
  },
  ref,
) {
  const Host = handles().VectorView;
  const isAbsent = Host === null || !isNativeVectorViewAvailable();
  useReportNoNativeView(isAbsent, onError, 'vector view');
  const json = React.useMemo(() => JSON.stringify(scene), [scene]);
  const isLabelled =
    rest.accessibilityLabel !== undefined && rest.accessibilityLabel !== '';
  const a11y = {
    accessible: isLabelled,
    accessibilityRole: isLabelled ? ('image' as const) : undefined,
    accessibilityElementsHidden: !isLabelled,
    importantForAccessibility: isLabelled
      ? ('auto' as const)
      : ('no-hide-descendants' as const),
  };
  if (isAbsent || Host === null) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    return <View ref={ref} {...a11y} {...rest} pointerEvents={pointerEvents} />;
  }
  return (
    <Host
      ref={ref as never}
      {...a11y}
      {...rest}
      pointerEvents={pointerEvents}
      scene={json}
      {...(isLargeContentImage ? {isLargeContentImage: true} : null)}
      onVectorError={(event: NativeSyntheticEvent<VectorErrorEvent>) => {
        const {reason, message} = event.nativeEvent;
        onError?.(
          READ_REASONS.has(reason)
            ? fail<VectorReadReason>(reason as VectorReadReason, message)
            : fail<VectorReadReason>(
                'error',
                message || `vector view: ${reason}`,
              ),
        );
      }}
    />
  );
});
NativeVectorView.displayName = 'AstryxVectorView';
