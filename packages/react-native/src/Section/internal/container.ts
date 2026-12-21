// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Section/internal/container.ts
 * @position Re-export kept for B05's imports: ContainerInsetContext moved to src/internal/containerInset.ts at the
 *   wave-3 merge, so Dialog, Drawer and BottomSheet (B09) can provide it.
 */
export {
  ContainerInsetContext,
  useContainerInset,
  type ContainerInsetStep,
} from '../../internal/containerInset';
