// Copyright (c) Meta Platforms, Inc. and affiliates.

// Android: the launch module (android/…/AstryxLaunchModule.kt: the launch hold's firstContent and the synchronous launch
// URL), or null where it is not linked (a binary built before it). The one place its handle is read (spec rule R6).
import launch from '../specs/NativeAstryxLaunch';
import type {Spec as LaunchSpec} from '../specs/NativeAstryxLaunch';

export const launchModule: LaunchSpec | null = launch ?? null;
