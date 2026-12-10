// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for a header slot of a stack screen (ios/navigation/AstryxHeaderSlotView.mm), the navigation design §3.3/§3.6:
 * a React subtree the navigation bar hosts — `title` as the item's title view, `left`/`right` as a bar button's custom
 * view (`headerTitle`, `headerLeft`, `headerRight` given as React). It is a child of `AstryxStackScreen`; every other
 * child is the screen's content. The router lays it out absolutely positioned with no size of its own, so its size is
 * its content's (fit-content); the bar shows its content at that size (revision 2; a revision-1 binary keeps it hidden).
 * The shadow node is hand-written (so `interfaceOnly`): its state is where the bar shows the content, reported as its
 * content origin offset, so `measure` and press regions of its descendants are the bar's.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  slot?: CodegenTypes.WithDefault<'title' | 'left' | 'right', 'title'>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>('AstryxHeaderSlot', {
  interfaceOnly: true,
}) as HostComponent<NativeProps>;
