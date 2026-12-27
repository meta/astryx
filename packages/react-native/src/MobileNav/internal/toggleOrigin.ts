// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/MobileNav/internal/toggleOrigin.ts
 * @input Where the latest MobileNavToggle press landed (window x) and the window width
 * @output `sideFromLastToggle(isRTL)`: the logical side MobileNav's `side="auto"` opens from — the window half the toggle
 *   was pressed in — or null when no toggle press is known
 * @position Core's `auto` "picks a side based on the trigger position". MobileNavToggle and MobileNav share no provider
 *   (they meet only through B05's AppShellContext, which carries no position), so the latest press is module state in
 *   the JS context, as B09 keeps its sheet stack. Private to B18; never exported.
 */
let last: {x: number; windowWidth: number} | null = null;

export function recordTogglePress(x: number, windowWidth: number): void {
  last = Number.isFinite(x) && windowWidth > 0 ? {x, windowWidth} : null;
}

export function sideFromLastToggle(isRTL: boolean): 'start' | 'end' | null {
  if (!last) {
    return null;
  }
  const isRightHalf = last.x > last.windowWidth / 2;
  return isRightHalf !== isRTL ? 'end' : 'start';
}

/** Tests only: forget the latest press. */
export function resetToggleOrigin(): void {
  last = null;
}
