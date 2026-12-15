// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The root back gate's JavaScript side (Android): the library's BackRegistry publishes whether JavaScript can consume a
 * back press at the root, and the shell activity (AstryxReactActivity revision 2) enables its back callback only then,
 * so with nothing to consume the system plays its back-to-home animation (Android 16 predictive back). No module (iOS,
 * web, Jest, a Preview project's runtime, a binary before the module): nothing happens, and the activity, when there is
 * one, keeps sending every press to React Native. Internal: the library's registry is the one caller.
 */
import {backModule} from './module';
import type {Spec as BackSpec} from '../specs/NativeAstryxBack';

let override: BackSpec | null | undefined;
let published: boolean | undefined;

function current(): BackSpec | null {
  return override !== undefined ? override : backModule;
}

/** Tells the activity whether JavaScript can consume back at the root now (repeats of the same value send nothing). */
export function publishRootBackEnabled(enabled: boolean): void {
  const module = current();
  if (!module || published === enabled) {
    return;
  }
  published = enabled;
  module.setRootBackEnabled?.({enabled});
}

/** Tests: a module double (or null for none); `undefined` puts the binary's back. Forgets what was published. */
export function setRootBackModuleForTesting(
  module: BackSpec | null | undefined,
): void {
  override = module;
  published = undefined;
}
