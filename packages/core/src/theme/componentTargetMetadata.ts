// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Component target metadata for web theme compilation.
 * @input A stable component theme target name.
 * @output The target's optional CSS interaction policy.
 * @position Internal to the web theme compiler.
 */

interface ComponentTargetMetadata {
  /** Match the component's hover paint only on a hover-capable primary input. */
  hover?: 'primary-hover';
}

export const componentTargetMetadata: ReadonlyMap<
  string,
  ComponentTargetMetadata
> = new Map([
  ['calendar-day', {hover: 'primary-hover'}],
  ['date-range-input-preset', {hover: 'primary-hover'}],
]);
