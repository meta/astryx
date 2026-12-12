// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TabBar/internal/foot.ts
 * @input The bottom safe-area inset and the bar inset (`space.s4`)
 * @output How far the iOS bar sits above its parent's bottom edge with `placement="screen"`: 14 pt into the home
 *   indicator's safe area (the system tab bar's foot: 20 pt up with a 34 pt inset), or the bar inset without one
 * @position TabBar's placement (library addition, nav chrome)
 */
export function floatingTabBarFoot(
  safeBottom: number,
  barInset: number,
): number {
  return safeBottom > 0
    ? Math.max(barInset / 2, safeBottom - (barInset - 2))
    : barInset;
}
