// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the iOS menu host (ios/menu/AstryxSystemMenu.mm). A View that wraps an Astryx trigger and attaches a
 * UIKit `UIMenu` to it: as the trigger's primary action (`trigger: 'tap'`, a pull-down button through
 * `UIButton.showsMenuAsPrimaryAction`) or on a long press (`'longPress'`, a context menu with the system preview).
 * `menu` is the menu as JSON (src/menu/toNative.ts: actions, inline and nested menus, loading placeholders); choosing an
 * action sends `onMenuSelect` with its id; `onMenuOpenChange` reports the menu appearing and going away;
 * `presentMenu` opens it from JS (iOS 17.4+ `performPrimaryAction`), and `onMenuUnavailable` answers a `presentMenu` the
 * OS cannot honour.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS. Since: 2026-11-06. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export interface NativeProps extends ViewProps {
  menu: string;
  trigger?: CodegenTypes.WithDefault<'tap' | 'longPress', 'tap'>;
  menuDisabled?: CodegenTypes.WithDefault<boolean, false>;
  /** Revision 2 (iOS): the long-press menu shows the `astryxSystemMenuPreview` child as its preview card. */
  hasPreview?: CodegenTypes.WithDefault<boolean, false>;
  /** Revision 2 (iOS): the preview card's appearance; `system` follows the app. */
  colorScheme?: CodegenTypes.WithDefault<'system' | 'light' | 'dark', 'system'>;
  onMenuSelect?: CodegenTypes.DirectEventHandler<Readonly<{id: string}>>;
  onMenuOpenChange?: CodegenTypes.DirectEventHandler<
    Readonly<{isOpen: boolean}>
  >;
  onMenuUnavailable?: CodegenTypes.DirectEventHandler<
    Readonly<{reason: string}>
  >;
}

type ComponentType = HostComponent<NativeProps>;

interface NativeCommands {
  presentMenu: (viewRef: React.ElementRef<ComponentType>) => void;
  dismissMenu: (viewRef: React.ElementRef<ComponentType>) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['presentMenu', 'dismissMenu'],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxSystemMenu',
) as ComponentType;
