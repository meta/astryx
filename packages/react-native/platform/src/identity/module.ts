// Copyright (c) Meta Platforms, Inc. and affiliates.

// The client identity TurboModule handle, resolved per platform by file suffix (spec imports live only in `.ios.ts` /
// `.android.ts`, as native.ts explains). Everywhere else (web, Jest) there is none: every call resolves `no-module`.
import type {Spec} from '../specs/NativeAstryxClientIdentity';

export const identityModule: Spec | null = null;
