// Copyright (c) Meta Platforms, Inc. and affiliates.

// The selectableText host components' shape (hosts.ts and its .ios/.android variants: one type for all three, so a platform file never imports itself through the platform suffix).
import type {HostComponent} from 'react-native';
import type {
  Commands as SpecCommands,
  NativeProps as SelectableTextHostProps,
} from '../specs/AstryxSelectableTextNativeComponent';

export interface SelectableTextHosts {
  readonly SelectableText: HostComponent<SelectableTextHostProps> | null;
  readonly Commands: typeof SpecCommands | null;
}
