// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS and Android: the permissions TurboModule (ios/permissions; android/…/permissions), or null where the native side
// is not linked (a binary older than it). The one place its handle is read (spec rule R6).
import permissions from '../specs/NativeAstryxPermissions';
import type {Spec} from '../specs/NativeAstryxPermissions';

export const permissionsModule: Spec | null = permissions ?? null;
