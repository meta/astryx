// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CoverRowView (internal; the screen's list cell renderer draws each row in one, src/navigation/chrome/stickyCover.tsx):
 * a View that, while `coverBottom` is 0 or more (an edge in its own coordinates, in dp), gives assistive technology only
 * its parts below that edge (none when the edge is at or below its bottom). On Android it is the native `AstryxCoverRowView`
 * (specs/AstryxCoverRowViewNativeComponent.ts); on iOS and on a binary without it, a plain View that ignores the edge.
 * Which of the two it renders is fixed per binary, so a change of `coverBottom` never remounts the row.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import type {HostComponent, ViewProps} from 'react-native';
import {AstryxPlatform} from '../platform';
import NativeCoverRow from '../specs/AstryxCoverRowViewNativeComponent';
import type {NativeProps as CoverRowNativeProps} from '../specs/AstryxCoverRowViewNativeComponent';

export const COVER_ROW_VIEW_NAME = 'AstryxCoverRowView';

/** Whether this binary registers the native row (Android with the platform linked). */
export function isCoverRowViewAvailable(): boolean {
  return (
    Platform.OS === 'android' &&
    AstryxPlatform.isRegistered(COVER_ROW_VIEW_NAME)
  );
}

const Native = NativeCoverRow as unknown as HostComponent<CoverRowNativeProps>;

export type CoverRowViewProps = ViewProps & {
  /** The covering edge in the row's coordinates (dp); −1: nothing covered; −2: nothing covered, at once. */
  coverBottom: number;
  children?: React.ReactNode;
};

export function CoverRowView({
  coverBottom,
  children,
  ...rest
}: CoverRowViewProps): React.JSX.Element {
  if (!isCoverRowViewAvailable()) {
    return <View {...rest}>{children}</View>;
  }
  return (
    <Native {...rest} coverBottom={coverBottom}>
      {children}
    </Native>
  );
}
