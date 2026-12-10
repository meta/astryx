// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: no launch module. The launch screen stays until the first frame there (no page-fill gap to hold), and the router
// reads the initial URL asynchronously as before. The module exists on Android only.
import type {Spec as LaunchSpec} from '../specs/NativeAstryxLaunch';

export const launchModule: LaunchSpec | null = null;
