// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The first-release provider names, kept until 0.8.0. The root provider moved to the library (`AstryxAppRoot` wires the
 * platform's hosts by default; a host's own root (`@astryxdesign/react-native/host`, internal) does it for a
 * tree without `AstryxAppRoot`), so these render their children unchanged and say so once in development.
 */
import React from 'react';
import {warnOnce as warnOnceInDevelopment} from './warnings';

/** One warning for the pair (the first of the two that mounts says it), through the platform's warning seam. */
function warnOnce(name: string): void {
  warnOnceInDevelopment(
    'deprecated:native-provider',
    `[astryx] ${name} is deprecated: AstryxAppRoot wires the platform's native hosts itself. This component now renders its children unchanged.`,
  );
}

/** @deprecated Renders its children; use `AstryxAppRoot` or the library's `NativeHostsProvider`. Removed in 0.8.0. */
export function AstryxNativeProvider({
  children,
}: {
  children?: React.ReactNode;
  [key: string]: unknown;
}): React.JSX.Element {
  React.useEffect(() => warnOnce('AstryxNativeProvider'), []);
  return <>{children}</>;
}

/** @deprecated Renders its children; `AstryxAppRoot` needs no `nativeRoot` slot. Removed in 0.8.0. */
export function AstryxNativeRoot({
  children,
}: {
  children?: React.ReactNode;
  [key: string]: unknown;
}): React.JSX.Element {
  React.useEffect(() => warnOnce('AstryxNativeRoot'), []);
  return <>{children}</>;
}

/** @deprecated Returns a component that renders its children. Removed in 0.8.0. */
export function createAstryxNativeRoot(
  _options?: unknown,
): React.ComponentType<{children?: React.ReactNode}> {
  return AstryxNativeRoot;
}
