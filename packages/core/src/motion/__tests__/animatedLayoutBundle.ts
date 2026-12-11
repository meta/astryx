// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file animatedLayoutBundle.ts
 * @input The animated-layout module the browser proofs drive
 * @output Re-exports it as one entry point
 * @position The esbuild entry `animatedLayout.interaction.browser.spec.ts`
 *   bundles into its page (global `AnimatedLayout`)
 */

export {
  applyLayoutChangeTransition,
  createAnimatedLayout,
  holdLayoutEdge,
  holdLayoutExit,
  holdLayoutSwap,
  layoutStartFor,
  layoutStartReaderFor,
  paintedSurface,
  playLayoutChange,
  playLayoutEdge,
  playLayoutSwap,
  releaseLayoutExit,
  reportLayoutChange,
  reportLayoutEdge,
} from '../animatedLayout';
