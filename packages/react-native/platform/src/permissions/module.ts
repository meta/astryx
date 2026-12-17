// Copyright (c) Meta Platforms, Inc. and affiliates.

// The permissions TurboModule handle, resolved per platform by file suffix (spec imports live only in `.ios.ts` /
// `.android.ts`, as native.ts explains). Everywhere else (web, Jest) there is none: every call resolves `no-module`.
import type {Spec} from '../specs/NativeAstryxPermissions';

export const permissionsModule: Spec | null = null;
