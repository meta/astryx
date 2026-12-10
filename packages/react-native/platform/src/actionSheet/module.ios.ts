// Copyright (c) Meta Platforms, Inc. and affiliates.

// iOS: the action sheet TurboModule (ios/actionSheet/AstryxActionSheet.mm), or null when the pod is not linked.
import module from '../specs/NativeAstryxActionSheet';
import type {Spec} from '../specs/NativeAstryxActionSheet';

export const actionSheetModule: Spec | null = module ?? null;
