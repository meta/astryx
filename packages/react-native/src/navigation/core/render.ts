// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `render: 'system' | 'drawn'`: a Navigator prop on both navigators. `system` = the platform's native bars
 * (needs the `navigation` capability); `drawn` = the library's components (`header` / `tabBar` render props). The
 * default comes from the theme's `defineChrome({render})` once the chrome lane lands it in the library; until
 * then it is `drawn` (Astryx draws by default; native only when asked).
 */
export type NavigatorRender = 'system' | 'drawn';

export const DEFAULT_RENDER: NavigatorRender = 'drawn';

export function resolveRender(
  render: NavigatorRender | undefined,
): NavigatorRender {
  return render ?? DEFAULT_RENDER;
}
